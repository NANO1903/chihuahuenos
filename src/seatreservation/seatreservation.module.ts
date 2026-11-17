import { Module } from "@nestjs/common";
import { SeatReservationService } from "./seatreservation.service";
import { SeatReservationController } from "./seatreservation.controller";
import { TypeOrmModule } from "@nestjs/typeorm";
import { SeatReservation } from "./entities/seatreservation.entity";

@Module({
  imports: [TypeOrmModule.forFeature([SeatReservation])],
  controllers: [SeatReservationController],
  providers: [SeatReservationService],
})
export class SeatreservationModule {}
