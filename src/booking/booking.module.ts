import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AccountsModule } from "../accounts/accounts.module";
import { CatalogueModule } from "../catalogue/catalogue.module";
import { DatabaseModule } from "../database/database.module";
import {
  CartEntity,
  HoldEntity,
  PurchaseEntity,
  PurchasedSeatEntity,
  TicketEntity,
} from "../database/entities";
import { BookingController } from "./booking.controller";
import { BookingService } from "./booking.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CartEntity,
      HoldEntity,
      PurchaseEntity,
      PurchasedSeatEntity,
      TicketEntity,
    ]),
    DatabaseModule,
    AccountsModule,
    CatalogueModule,
  ],
  providers: [BookingService],
  controllers: [BookingController],
  exports: [BookingService],
})
export class BookingModule {}
