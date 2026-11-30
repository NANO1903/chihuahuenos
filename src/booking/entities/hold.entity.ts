import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "holds" })
export class HoldEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("uuid")
  cart_id!: string;

  @Column("uuid")
  trip_id!: string;

  @Column("uuid")
  seat_id!: string;

  @Column("numeric", { precision: 12, scale: 2 })
  unit_price!: string;

  @Column("text", { default: "held" })
  status!: string;

  @Column("timestamptz")
  created_at!: Date;

  @Column("timestamptz")
  expires_at!: Date;

  @Column("timestamptz", { nullable: true })
  ended_at!: Date | null;
}
