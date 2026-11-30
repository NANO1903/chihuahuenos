import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "submissions" })
export class SubmissionEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("uuid")
  applicant_id!: string;

  @Column("uuid")
  file_id!: string;

  @Column("text", { default: "uploading" })
  status!: string;

  @Column("timestamptz", { nullable: true })
  submitted_at!: Date | null;

  @Column("timestamptz", { nullable: true })
  reviewed_at!: Date | null;

  @Column("uuid", { nullable: true })
  reviewer_id!: string | null;

  @Column("uuid", { nullable: true })
  decision_claim_id!: string | null;

  @Column("text", { nullable: true })
  reason!: string | null;

  @Column("timestamptz", {
    default: () => "clock_timestamp() + interval '1 day'",
  })
  attempt_expires_at!: Date;
}
