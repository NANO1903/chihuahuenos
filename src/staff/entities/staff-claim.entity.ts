import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity({ schema: "v1", name: "staff_claims" })
export class StaffClaimEntity {
  @PrimaryColumn("uuid")
  staff_id!: string;

  @Column("uuid", { default: () => "gen_random_uuid()" })
  id!: string;

  @Column("uuid")
  editor_id!: string;

  @Column("integer")
  revision!: number;
}
