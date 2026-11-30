import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "seats" })
export class SeatEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("uuid")
  trip_id!: string;

  @Column("integer")
  seat_number!: number;

  @Column("uuid", { nullable: true })
  hold_id!: string | null;

  @Column("uuid", { nullable: true })
  purchased_seat_id!: string | null;
}
