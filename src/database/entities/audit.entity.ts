import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "audit" })
export class AuditEntity {
  @PrimaryGeneratedColumn("identity", { type: "bigint" })
  id!: string;

  @Column("uuid")
  actor_id!: string;

  @Column("uuid")
  resource_id!: string;

  @Column("text")
  action!: string;

  @Column("timestamptz", { default: () => "clock_timestamp()" })
  created_at!: Date;
}
