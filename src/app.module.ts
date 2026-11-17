import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthModule } from "./auth/auth.module";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { validateEnvironment } from "./config/environment";
import { HealthModule } from "./health/health.module";
import { RoutesModule } from "./routes/routes.module";
import { TripsModule } from "./trips/trips.module";
import { SeatreservationModule } from "./seatreservation/seatreservation.module";
import { TicketsModule } from "./tickets/tickets.module";
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: "postgres" as const,
        host: config.getOrThrow<string>("DB_HOST"),
        port: config.getOrThrow<number>("DB_PORT"),
        username: config.getOrThrow<string>("DB_USERNAME"),
        password: config.getOrThrow<string>("DB_PASSWORD"),
        database: config.getOrThrow<string>("DB_NAME"),
        autoLoadEntities: true,
        synchronize: config.getOrThrow<boolean>("DB_SYNCHRONIZE"),
      }),
    }),
    AuthModule,
    HealthModule,
    RoutesModule,
    TripsModule,
    SeatreservationModule,
    TicketsModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
