import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "carts" })
export class CartEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("uuid")
  buyer_id!: string;

  @Column("uuid")
  trip_id!: string;

  @Column("integer")
  passenger_count!: number;

  @Column("integer", { default: 1 })
  revision!: number;

  @Column("boolean", { default: false })
  checked_out!: boolean;
}
