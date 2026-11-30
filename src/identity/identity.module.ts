import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AccountsModule } from "../accounts/accounts.module";
import { DatabaseModule } from "../database/database.module";
import { ReviewClaimEntity, SubmissionEntity } from "../database/entities";
import { StorageModule } from "../storage/storage.module";
import { IdentityController } from "./identity.controller";
import { IdentityService } from "./identity.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([SubmissionEntity, ReviewClaimEntity]),
    DatabaseModule,
    AccountsModule,
    StorageModule,
  ],
  providers: [IdentityService],
  controllers: [IdentityController],
  exports: [IdentityService],
})
export class IdentityModule {}
