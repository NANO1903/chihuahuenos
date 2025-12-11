import { User } from "src/auth/entities/User.entity";
import { Trip } from "src/trips/entities/trip.entity";
import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class Ticket {
    @PrimaryGeneratedColumn("uuid")
    ticketId: string;

    @ManyToOne(() => User, (user) => user.ticket)
    @JoinColumn({
        name: "userId",
    })
    user: User | string;

    @ManyToOne(() => Trip, (trip) => trip.tickets)
    @JoinColumn({
        name: "tripId"
    })
    trip: Trip | string;

    @Column({ type: "text" })
    seatNumber: string;

    @Column({ type: "text" })
    pricePaid: number;

    @Column({ type: "text" })
    purchaseTime: Date;
}
