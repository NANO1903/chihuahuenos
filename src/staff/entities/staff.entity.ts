import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "staff" })
export class StaffEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("uuid")
  account_id!: string;

  @Column("text")
  full_name!: string;

  @Column("text")
  contact_email!: string;

  @Column("text")
  role!: string;

  @Column("text", { default: "pending_activation" })
  status!: string;

  @Column("integer", { default: 1 })
  revision!: number;
}
