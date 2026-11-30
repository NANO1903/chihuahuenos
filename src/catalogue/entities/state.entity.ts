import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "v1", name: "states" })
export class StateEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column("text")
  name!: string;

  // The migration owns the generated expression and its uniqueness constraint.
  @Column({ type: "text", insert: false, update: false })
  normalized!: string;
}
