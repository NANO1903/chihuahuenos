import { IsBoolean, IsDate, IsNumber, IsString, IsUUID } from "class-validator";
import { Route } from "src/routes/entities/route.entity";

export class CreateTripDto {
    @IsUUID()
    @IsString()
    route: Route | string;

    @IsString()
    departureTime: Date;

    @IsString()
    arrivalTime: Date;

    @IsNumber()
    busCapacity: number;

    @IsNumber()
    basePrice: number;

    @IsBoolean()
    active: boolean;
}
