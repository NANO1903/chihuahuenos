import { IsBoolean, IsString, IsUUID } from "class-validator";
import { User } from "src/auth/entities/User.entity";
import { Trip } from "src/trips/entities/trip.entity";

export class CreateSeatreservationDto {
    @IsUUID()
    @IsString()
    trip: Trip | string;

    @IsUUID()
    @IsString()
    user: User | string;

    @IsString()
    seatNumber: string;

    @IsBoolean()
    status: boolean;

    @IsString()
    createdAt: Date;

    @IsString()
    expiresAt: Date;
}
