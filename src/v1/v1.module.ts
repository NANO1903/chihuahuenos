import { Module } from "@nestjs/common";
import { Accounts, AccountController, StaffController } from "./accounts";
import { Booking, BookingController } from "./booking";
import { Catalogue, CatalogueController } from "./catalogue";
import { Core, V1Errors } from "./core";
import { Identity, IdentityController } from "./identity";
import { Storage } from "./storage";

@Module({
  controllers: [
    AccountController,
    StaffController,
    BookingController,
    CatalogueController,
    IdentityController,
  ],
  providers: [Core, V1Errors, Accounts, Catalogue, Booking, Identity, Storage],
})
export class V1Module {}
