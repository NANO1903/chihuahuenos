import { User } from "src/auth/entities/User.entity";
import { Trip } from "src/trips/entities/trip.entity";
import { Column, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class SeatReservation {
    @PrimaryGeneratedColumn("uuid")
    seatReservationId: string

    @OneToOne(() => Trip, {
        eager: true,
    })
    @JoinColumn({
        name: "tripId",
    })
    trip: Trip | string;

    @OneToOne(() => User, {
        eager: true,
    })
    @JoinColumn({
        name: "userId",
    })
    user: User | string;

    @Column({ type: "text" })
    seatNumber: string;

    @Column({ type: "boolean" })
    status: boolean;

    @Column({ type: "text" })
    createdAt: Date;

    @Column({ type: "text" })
    expiresAt: Date;
}
