import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { validateEnvironment } from "./config/environment";
import { HealthModule } from "./health/health.module";
import {
  BackendV11796000000000,
  BookingIntegrity1796000000100,
} from "./v1/schema";
import { V1Module } from "./v1/v1.module";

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
        synchronize: false,
        migrationsTableName: "chihuahuenos_v1_migrations",
        migrations: [BackendV11796000000000, BookingIntegrity1796000000100],
        extra: { max: 20, options: "-c timezone=UTC" },
      }),
    }),
    HealthModule,
    V1Module,
  ],
})
export class AppModule {}
