import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AccountsModule } from "./accounts/accounts.module";
import { BookingModule } from "./booking/booking.module";
import { CatalogueModule } from "./catalogue/catalogue.module";
import { validateEnvironment } from "./config/environment";
import { DatabaseModule } from "./database/database.module";
import { HealthModule } from "./health/health.module";
import { IdentityModule } from "./identity/identity.module";
import { StaffModule } from "./staff/staff.module";
import { StorageModule } from "./storage/storage.module";
import { V1Errors } from "./v1/core";
import {
  BackendV11796000000000,
  BookingIntegrity1796000000100,
} from "./v1/schema";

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
        autoLoadEntities: true,
        uuidExtension: "pgcrypto",
        installExtensions: false,
        migrationsTableName: "chihuahuenos_v1_migrations",
        migrations: [BackendV11796000000000, BookingIntegrity1796000000100],
        extra: { max: 20, options: "-c timezone=UTC" },
      }),
    }),
    HealthModule,
    DatabaseModule,
    StorageModule,
    AccountsModule,
    StaffModule,
    CatalogueModule,
    BookingModule,
    IdentityModule,
  ],
  providers: [V1Errors],
})
export class AppModule {}
