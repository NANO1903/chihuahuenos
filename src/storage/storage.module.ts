import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { DatabaseModule } from "../database/database.module";
import { StoredFileEntity } from "../database/entities";
import { StorageService } from "./storage.service";

@Module({
  imports: [TypeOrmModule.forFeature([StoredFileEntity]), DatabaseModule],
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
