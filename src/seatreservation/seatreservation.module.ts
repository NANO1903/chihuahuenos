import { Module } from '@nestjs/common';
import { SeatReservationService } from './seatreservation.service';
import { SeatReservationController } from './seatreservation.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { EXPIRES_IN, JWT_KEY } from 'src/auth/constants/jwt.constants';
import { SeatReservation } from './entities/seatreservation.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([SeatReservation]),
    JwtModule.register({
      secret: JWT_KEY,
      signOptions: {
        expiresIn: EXPIRES_IN,
      },
      global: true,
    })
  ],
  controllers: [SeatReservationController],
  providers: [SeatReservationService],
})
export class SeatreservationModule {}
