import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetBucketVersioningCommand,
  GetObjectCommand,
  GetPublicAccessBlockCommand,
  ListObjectVersionsCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

const Bucket = process.env.AWS_S3_BUCKET;
const region = process.env.AWS_REGION;
assert.ok(Bucket && region, "Configure the dedicated S3 bucket and region");
const client = new S3Client({ region, maxAttempts: 2 });
const keyPrefix = (process.env.AWS_S3_PREFIX ?? "chihuahuenos/v1").replace(
  /^\/+|\/+$/g,
  "",
);
const Key = keyPrefix + "/smoke/" + randomUUID();
const send = (command) =>
  client.send(command, { abortSignal: AbortSignal.timeout(15000) });
try {
  const checks = await Promise.all([
    send(new GetPublicAccessBlockCommand({ Bucket })),
    send(new GetBucketVersioningCommand({ Bucket })),
  ]);
  const block = checks[0].PublicAccessBlockConfiguration;
  assert.ok(
    block?.BlockPublicAcls &&
      block.IgnorePublicAcls &&
      block.BlockPublicPolicy &&
      block.RestrictPublicBuckets,
  );
  assert.equal(checks[1].Status, "Enabled");
  const Body = Buffer.from("%PDF-1.4\nSynthetic storage verification\n%%EOF\n");
  const digest = createHash("sha256").update(Body).digest();
  try {
    const { VersionId } = await send(
      new PutObjectCommand({
        Bucket,
        Key,
        Body,
        ContentType: "application/pdf",
        ServerSideEncryption: "AES256",
        IfNoneMatch: "*",
        ChecksumSHA256: digest.toString("base64"),
      }),
    );
    assert.ok(VersionId && VersionId !== "null");
    const response = await send(
      new GetObjectCommand({ Bucket, Key, VersionId }),
    );
    const bytes = Buffer.from(await response.Body.transformToByteArray());
    assert.deepEqual(bytes, Body);
  } finally {
    const versions = async () => {
      const result = await send(
        new ListObjectVersionsCommand({ Bucket, Prefix: Key }),
      );
      return [
        ...(result.Versions ?? []),
        ...(result.DeleteMarkers ?? []),
      ].filter((item) => item.Key === Key);
    };
    for (const { VersionId } of await versions())
      await send(new DeleteObjectCommand({ Bucket, Key, VersionId }));
    assert.equal((await versions()).length, 0);
  }
  console.log("Private upload, retrieval, and version deletion passed.");
} catch (error) {
  console.error(
    "Private storage check failed:",
    error.name,
    error.$metadata?.httpStatusCode ?? "",
  );
  process.exitCode = 1;
} finally {
  client.destroy();
}
