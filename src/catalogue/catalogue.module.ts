import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AccountsModule } from "../accounts/accounts.module";
import { DatabaseModule } from "../database/database.module";
import {
  RouteEntity,
  SeatEntity,
  StateEntity,
  TripEntity,
} from "../database/entities";
import { CatalogueController } from "./catalogue.controller";
import { CatalogueService } from "./catalogue.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StateEntity,
      RouteEntity,
      TripEntity,
      SeatEntity,
    ]),
    DatabaseModule,
    AccountsModule,
  ],
  providers: [CatalogueService],
  controllers: [CatalogueController],
  exports: [CatalogueService],
})
export class CatalogueModule {}
