import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "purchases" })
export class PurchaseEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("uuid")
  cart_id!: string;

  @Column("uuid")
  buyer_id!: string;

  @Column("uuid")
  trip_id!: string;

  @Column("timestamptz")
  purchased_at!: Date;
}
