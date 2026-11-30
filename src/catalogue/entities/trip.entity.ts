import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "trips" })
export class TripEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("uuid")
  route_id!: string;

  @Column("timestamptz")
  departure_at!: Date;

  @Column("timestamptz")
  arrival_at!: Date;

  @Column("text")
  departure_zone!: string;

  @Column("text")
  arrival_zone!: string;

  @Column("integer")
  capacity!: number;

  @Column("numeric", { precision: 12, scale: 2 })
  base_price!: string;

  @Column("text", { default: "draft" })
  sales_status!: string;

  @Column("integer", { default: 1 })
  revision!: number;

  @Column("timestamptz", { nullable: true })
  first_reserved_at!: Date | null;
}
