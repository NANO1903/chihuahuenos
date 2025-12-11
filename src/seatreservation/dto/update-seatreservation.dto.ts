import { PartialType } from '@nestjs/swagger';
import { CreateSeatreservationDto } from './create-seatreservation.dto';

export class UpdateSeatreservationDto extends PartialType(CreateSeatreservationDto) {}
