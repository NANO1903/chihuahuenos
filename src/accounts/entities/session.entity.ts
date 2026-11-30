import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity({ schema: "v1", name: "sessions" })
export class SessionEntity {
  @PrimaryColumn("text")
  token_digest!: string;

  @Column("uuid")
  account_id!: string;

  @Column("timestamptz")
  expires_at!: Date;

  @Column("timestamptz", { nullable: true })
  revoked_at!: Date | null;
}
