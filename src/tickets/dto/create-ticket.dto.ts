import { IsDate, IsNumber, IsString, IsUUID } from "class-validator";
import { User } from "src/auth/entities/User.entity";
import { Trip } from "src/trips/entities/trip.entity";

export class CreateTicketDto {
    @IsUUID()
    @IsString()
    user: User | string;

    @IsUUID()
    @IsString()
    trip: Trip | string;

    @IsString()
    seatNumber: string;

    @IsNumber()
    pricePaid: number;

    @IsString()
    purchaseTime: Date;
}
