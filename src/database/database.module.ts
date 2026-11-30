import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Core } from "../v1/core";
import { AuditEntity, CommandRecordEntity } from "./entities";

@Module({
  imports: [TypeOrmModule.forFeature([AuditEntity, CommandRecordEntity])],
  providers: [Core],
  exports: [Core],
})
export class DatabaseModule {}
