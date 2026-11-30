import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "routes" })
export class RouteEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("uuid")
  origin_id!: string;

  @Column("uuid")
  destination_id!: string;
}
