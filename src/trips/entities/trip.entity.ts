import { Route } from "src/routes/entities/route.entity";
import { Ticket } from "src/tickets/entities/ticket.entity";
import { Column, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class Trip {
    @PrimaryGeneratedColumn("uuid")
    tripId: string;

    @ManyToOne(() => Route, (route) => route.trips)
    @JoinColumn({
        name: "routeId",
    })
    route: Route | string;

    @OneToMany(() => Ticket, (ticket) => ticket.trip)
    tickets: Ticket[] | string[];

    @Column({ type: "text" })
    departureTime: Date;

    @Column({ type: "text" })
    arrivalTime: Date;

    @Column({ type: "text" })
    busCapacity: number;

    @Column({ type: "text" })
    basePrice: number;

    @Column({ type: "boolean" })
    active: boolean;
}
