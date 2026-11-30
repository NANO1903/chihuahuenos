import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { DatabaseModule } from "../database/database.module";
import { AccountEntity, SessionEntity } from "../database/entities";
import { AccountController } from "./accounts.controller";
import { AccountsService } from "./accounts.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([AccountEntity, SessionEntity]),
    DatabaseModule,
  ],
  providers: [AccountsService],
  controllers: [AccountController],
  exports: [AccountsService],
})
export class AccountsModule {}
