import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity({ schema: "v1", name: "review_claims" })
export class ReviewClaimEntity {
  @PrimaryColumn("uuid")
  applicant_id!: string;

  @Column("uuid", { default: () => "gen_random_uuid()" })
  id!: string;

  @Column("uuid")
  submission_id!: string;

  @Column("uuid")
  reviewer_id!: string;
}
