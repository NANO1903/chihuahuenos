import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "accounts" })
export class AccountEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("text", { nullable: true })
  email!: string | null;

  @Column("text", { nullable: true })
  full_name!: string | null;

  @Column("text", { nullable: true })
  password_hash!: string | null;

  @Column("text", { nullable: true })
  home_address!: string | null;

  @Column("text", { nullable: true })
  phone_number!: string | null;

  @Column("uuid", { nullable: true })
  picture_id!: string | null;

  @Column("timestamptz", { nullable: true })
  deleted_at!: Date | null;

  @Column("timestamptz", { nullable: true })
  temporary_until!: Date | null;
}
