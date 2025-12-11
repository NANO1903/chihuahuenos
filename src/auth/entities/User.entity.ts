import { Ticket } from "src/tickets/entities/ticket.entity";
import { Column, Entity, JoinColumn, OneToMany, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class User {
    @PrimaryGeneratedColumn("uuid")
    userId: string;

    @Column({ type: "text" })
    userName: string;

    @Column({ type: "text", unique: true })
    userEmail: string;

    @Column("text")
    userPassword: string;

    @Column("simple-array", {
        default: "Client"
    })
    userRoles: string[];

    @OneToMany(() => Ticket, (ticket) => ticket.user)
    @JoinColumn({
        name: "ticketId",
    })
    ticket: Ticket[] | string[];
}