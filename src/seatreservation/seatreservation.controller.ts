import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { SeatReservationService } from './seatreservation.service';
import { CreateSeatreservationDto } from './dto/create-seatreservation.dto';
import { UpdateSeatreservationDto } from './dto/update-seatreservation.dto';
import { Auth } from 'src/auth/decorators/auth.decorator';
import { ROLES } from 'src/auth/constants/roles.constants';

@Controller('seatreservation')
export class SeatReservationController {
  constructor(private readonly seatreservationService: SeatReservationService) { }

  @Auth(ROLES.EMPLOYEE, ROLES.CLIENT)
  @Post()
  create(@Body() createSeatreservationDto: CreateSeatreservationDto) {
    return this.seatreservationService.create(createSeatreservationDto);
  }

  @Auth(ROLES.EMPLOYEE, ROLES.CLIENT)
  @Get()
  findAll() {
    return this.seatreservationService.findAll();
  }

  @Auth(ROLES.EMPLOYEE, ROLES.CLIENT)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.seatreservationService.findOne(id);
  }

  @Auth(ROLES.EMPLOYEE, ROLES.CLIENT)
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateSeatreservationDto: UpdateSeatreservationDto) {
    return this.seatreservationService.update(id, updateSeatreservationDto);
  }

  @Auth(ROLES.EMPLOYEE, ROLES.CLIENT)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.seatreservationService.remove(id);
  }
}
