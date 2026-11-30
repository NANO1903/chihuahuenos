import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "files" })
export class StoredFileEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("uuid")
  account_id!: string;

  @Column("text")
  object_key!: string;

  @Column("text")
  mime!: string;

  @Column("integer")
  byte_count!: number;

  @Column("text")
  checksum!: string;

  @Column("text", { nullable: true })
  version!: string | null;

  @Column("timestamptz", { nullable: true })
  stored_at!: Date | null;

  @Column("timestamptz", { nullable: true })
  delete_after!: Date | null;

  @Column("timestamptz", { nullable: true })
  deleted_at!: Date | null;

  @Column("timestamptz", { nullable: true })
  cleanup_attempted_at!: Date | null;
}
