import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "purchased_seats" })
export class PurchasedSeatEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("uuid")
  purchase_id!: string;

  @Column("uuid")
  trip_id!: string;

  @Column("uuid")
  seat_id!: string;

  @Column("uuid")
  hold_id!: string;

  @Column("numeric", { precision: 12, scale: 2 })
  unit_price!: string;

  @Column("timestamptz", { nullable: true })
  cancelled_at!: Date | null;
}
