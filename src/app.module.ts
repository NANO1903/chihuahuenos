import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { AwsModule } from './aws/aws.module';
import { RoutesModule } from './routes/routes.module';
import { TripsModule } from './trips/trips.module';
import { SeatreservationModule } from './seatreservation/seatreservation.module';
import { TicketsModule } from './tickets/tickets.module';
@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.host,
      port: process.env.port ? parseInt(process.env.port) : 5432,
      username: 'postgres',
      password: "chihuahuenosPF2025",
      database: process.env.name,
      entities: [],
      autoLoadEntities: true,
      synchronize: true,
    }),
    AuthModule,
    AwsModule,
    RoutesModule,
    TripsModule,
    SeatreservationModule,
    TicketsModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule { }