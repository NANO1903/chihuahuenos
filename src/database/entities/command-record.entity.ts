import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity({ schema: "v1", name: "commands" })
export class CommandRecordEntity {
  @PrimaryColumn("text")
  namespace!: string;

  @PrimaryColumn("text")
  operation!: string;

  @PrimaryColumn("text")
  key!: string;

  @Column("text")
  fingerprint!: string;

  @Column("uuid")
  result_id!: string;
}
