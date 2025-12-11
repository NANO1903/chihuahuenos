import { Module } from '@nestjs/common';
import { RoutesService } from './routes.service';
import { RoutesController } from './routes.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Route } from './entities/route.entity';
import { JwtModule } from '@nestjs/jwt';
import { EXPIRES_IN, JWT_KEY } from 'src/auth/constants/jwt.constants';

@Module({
  imports: [
    TypeOrmModule.forFeature([Route]),
    JwtModule.register({
      secret: JWT_KEY,
      signOptions: {
        expiresIn: EXPIRES_IN,
      },
      global: true,
    })
  ],
  controllers: [RoutesController],
  providers: [RoutesService],
})
export class RoutesModule { }
