import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "tickets" })
export class TicketEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("uuid")
  item_id!: string;

  @Column("text")
  passenger_name!: string;

  @Column("timestamptz")
  issued_at!: Date;

  @Column("timestamptz", { nullable: true })
  cancelled_at!: Date | null;
}
