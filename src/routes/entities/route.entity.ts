import { Trip } from "src/trips/entities/trip.entity";
import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class Route {
    @PrimaryGeneratedColumn("uuid")
    routeId: string;

    @Column({ type: "text" })
    originState: string;

    @Column({ type: "text" })
    destinationState: string;

    @Column("boolean")
    active: boolean;

    @OneToMany(() => Trip, (trip) => trip.route)
    trips: Trip[] | string[];
}
