import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AccountsModule } from "../accounts/accounts.module";
import { DatabaseModule } from "../database/database.module";
import { StaffClaimEntity, StaffEntity } from "../database/entities";
import { StaffController } from "./staff.controller";
import { StaffService } from "./staff.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([StaffEntity, StaffClaimEntity]),
    DatabaseModule,
    AccountsModule,
  ],
  providers: [StaffService],
  controllers: [StaffController],
  exports: [StaffService],
})
export class StaffModule {}
