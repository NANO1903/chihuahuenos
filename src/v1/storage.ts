import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import {
  DeleteObjectCommand,
  GetBucketVersioningCommand,
  GetObjectCommand,
  GetPublicAccessBlockCommand,
  HeadObjectCommand,
  ListObjectVersionsCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import type { EntityManager } from "typeorm";
import { Core, fail, found, one, rows, sha } from "./core";

export type Upload = { buffer: Buffer; size: number };
const MAX = 5 * 1024 * 1024;
export const multipartLimits = {
  fileSize: MAX,
  files: 1,
  fieldSize: 1024,
  fields: 3,
};
const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "application/pdf": "pdf",
};
export function inspect(file: Upload | undefined, picture = false) {
  if (!file || !file.buffer.length) fail(400, "VALIDATION_ERROR");
  const bytes = file.buffer;
  if (bytes.length > MAX) fail(413, "FILE_TOO_LARGE");
  let mime: string | undefined;
  if (
    bytes.length >= 45 &&
    bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) &&
    bytes.readUInt32BE(8) === 13 &&
    bytes.toString("ascii", 12, 16) === "IHDR" &&
    bytes.readUInt32BE(16) > 0 &&
    bytes.readUInt32BE(20) > 0 &&
    bytes.toString("ascii", bytes.length - 8, bytes.length - 4) === "IEND"
  )
    mime = "image/png";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff &&
    bytes.at(-2) === 0xff &&
    bytes.at(-1) === 0xd9 &&
    Buffer.from(bytes.subarray(3, -2)).includes(Buffer.from([0xff, 0xda]))
  )
    mime = "image/jpeg";
  if (
    !picture &&
    /^%PDF-\d\.\d[\r\n]/.test(bytes.toString("ascii", 0, 9)) &&
    /%%EOF\s*$/.test(bytes.subarray(-1024).toString("ascii"))
  )
    mime = "application/pdf";
  if (!mime) fail(415, "UNSUPPORTED_FILE_CONTENT");
  return { bytes, mime, checksum: sha(bytes) };
}
export type Inspected = ReturnType<typeof inspect>;

@Injectable()
export class Storage implements OnModuleInit, OnModuleDestroy {
  private readonly bucket = process.env.AWS_S3_BUCKET;
  private readonly prefix = (
    process.env.AWS_S3_PREFIX ?? "chihuahuenos/v1"
  ).replace(/^\/+|\/+$/g, "");
  private client?: S3Client;
  private get s3() {
    return (this.client ??= new S3Client({
      region: process.env.AWS_REGION,
      maxAttempts: 2,
    }));
  }
  private timer?: NodeJS.Timeout;
  private cleanup?: Promise<void>;

  constructor(private readonly core: Core) {}
  onModuleInit() {
    this.timer = setInterval(() => {
      if (!this.cleanup)
        this.cleanup = this.sweep()
          .catch(() => undefined)
          .finally(() => {
            this.cleanup = undefined;
          });
    }, 30_000);
    this.timer.unref();
  }
  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.cleanup;
    this.client?.destroy();
  }

  objectKey(id: string) {
    return `${this.prefix}/${id}`;
  }
  private target() {
    if (!this.bucket || !process.env.AWS_REGION || !this.prefix)
      fail(503, "STORAGE_UNAVAILABLE");
    return this.bucket;
  }
  private async privateBucket() {
    const Bucket = this.target();
    const [block, version] = await Promise.all([
      this.s3.send(new GetPublicAccessBlockCommand({ Bucket }), {
        abortSignal: AbortSignal.timeout(8000),
      }),
      this.s3.send(new GetBucketVersioningCommand({ Bucket }), {
        abortSignal: AbortSignal.timeout(8000),
      }),
    ]);
    const settings = block.PublicAccessBlockConfiguration;
    if (
      !settings?.BlockPublicAcls ||
      !settings.IgnorePublicAcls ||
      !settings.BlockPublicPolicy ||
      !settings.RestrictPublicBuckets ||
      version.Status !== "Enabled"
    ) {
      fail(503, "STORAGE_UNAVAILABLE");
    }
    return Bucket;
  }

  async withFile<T>(id: string, callback: (db: EntityManager) => Promise<T>) {
    const runner = this.core.db.createQueryRunner();
    const resource = "private-file:" + id;
    try {
      await runner.connect();
      await runner.query("SELECT pg_advisory_lock(hashtextextended($1,0))", [
        resource,
      ]);
      return await callback(runner.manager);
    } finally {
      try {
        await runner.query(
          "SELECT pg_advisory_unlock(hashtextextended($1,0))",
          [resource],
        );
      } finally {
        await runner.release();
      }
    }
  }

  async put(file: any, input: Inspected) {
    try {
      const Bucket = await this.privateBucket(),
        Key = file.object_key;
      try {
        const result = await this.s3.send(
          new PutObjectCommand({
            Bucket,
            Key,
            Body: input.bytes,
            ContentType: input.mime,
            IfNoneMatch: "*",
            ServerSideEncryption: "AES256",
            ChecksumSHA256: Buffer.from(input.checksum, "hex").toString(
              "base64",
            ),
            Metadata: { sha256: input.checksum },
          }),
          { abortSignal: AbortSignal.timeout(15000) },
        );
        if (result.VersionId && result.VersionId !== "null")
          return result.VersionId;
      } catch {
        // A previous attempt may have committed before its acknowledgement arrived.
      }
      const old = await this.s3.send(new HeadObjectCommand({ Bucket, Key }), {
        abortSignal: AbortSignal.timeout(8000),
      });
      if (
        old.Metadata?.sha256 !== input.checksum ||
        old.ContentLength !== input.bytes.length ||
        !old.VersionId ||
        old.VersionId === "null"
      )
        fail(503, "STORAGE_UNAVAILABLE");
      return old.VersionId;
    } catch {
      return fail(503, "STORAGE_UNAVAILABLE");
    }
  }

  async download(file: any) {
    try {
      const Bucket = await this.privateBucket();
      const object = await this.s3.send(
        new GetObjectCommand({
          Bucket,
          Key: file.object_key,
          VersionId: file.version,
        }),
        { abortSignal: AbortSignal.timeout(10000) },
      );
      if (object.ContentLength !== file.byte_count || !object.Body)
        fail(503, "STORAGE_UNAVAILABLE");
      const buffer = Buffer.from(await object.Body.transformToByteArray());
      if (sha(buffer) !== file.checksum) fail(503, "STORAGE_UNAVAILABLE");
      return { buffer, mime: file.mime as string, extension: EXT[file.mime] };
    } catch {
      return fail(503, "STORAGE_UNAVAILABLE");
    }
  }

  async sweep() {
    const db = this.core.db.manager;
    await this.core.db.transaction(async (tx) => {
      const expired = await rows(
        tx,
        `UPDATE v1.submissions SET status='failed'
        WHERE status='uploading' AND attempt_expires_at<=clock_timestamp() RETURNING file_id`,
      );
      if (expired.length)
        await rows(
          tx,
          "UPDATE v1.files SET delete_after=clock_timestamp() WHERE id=ANY($1::uuid[])",
          [expired.map((row) => row.file_id)],
        );
    });
    const due = await rows(
      db,
      `SELECT id FROM v1.files WHERE deleted_at IS NULL AND delete_after<=clock_timestamp()
      ORDER BY coalesce(cleanup_attempted_at,'-infinity'),delete_after LIMIT 20`,
    );
    for (const candidate of due) {
      await this.withFile(candidate.id, async (db) => {
        const file = await one(
          db,
          "SELECT * FROM v1.files WHERE id=$1 AND deleted_at IS NULL AND delete_after<=clock_timestamp()",
          [candidate.id],
        );
        if (!file) return;
        await rows(
          db,
          "UPDATE v1.files SET cleanup_attempted_at=clock_timestamp() WHERE id=$1",
          [file.id],
        );
        try {
          const Bucket = await this.privateBucket(),
            Key = file.object_key;
          let keyMarker: string | undefined, versionMarker: string | undefined;
          const versions: string[] = [];
          do {
            const page = await this.s3.send(
              new ListObjectVersionsCommand({
                Bucket,
                Prefix: Key,
                KeyMarker: keyMarker,
                VersionIdMarker: versionMarker,
              }),
              { abortSignal: AbortSignal.timeout(8000) },
            );
            for (const entry of [
              ...(page.Versions ?? []),
              ...(page.DeleteMarkers ?? []),
            ]) {
              if (entry.Key === Key && entry.VersionId)
                versions.push(entry.VersionId);
            }
            keyMarker = page.IsTruncated ? page.NextKeyMarker : undefined;
            versionMarker = page.IsTruncated
              ? page.NextVersionIdMarker
              : undefined;
          } while (keyMarker);
          for (const VersionId of versions)
            await this.s3.send(
              new DeleteObjectCommand({ Bucket, Key, VersionId }),
              { abortSignal: AbortSignal.timeout(8000) },
            );
          await rows(
            db,
            "UPDATE v1.files SET deleted_at=clock_timestamp(),version=NULL WHERE id=$1",
            [file.id],
          );
        } catch {
          // The due record remains queued and is retried after other files receive an attempt.
        }
      });
    }
  }
}
