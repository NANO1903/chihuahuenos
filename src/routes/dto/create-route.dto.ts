import { IsBoolean, IsOptional, IsString, MaxLength } from "class-validator";
import { Trip } from "src/trips/entities/trip.entity";

export class CreateRouteDto {
    @IsString()
    @MaxLength(40)
    originState: string;

    @IsString()
    @MaxLength(40)
    destinationState: string;

    @IsBoolean()
    active: boolean;

    @IsOptional()
    trips: Trip[] | string[];
}
