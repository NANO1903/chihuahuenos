import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateSeatreservationDto } from './dto/create-seatreservation.dto';
import { UpdateSeatreservationDto } from './dto/update-seatreservation.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { SeatReservation } from './entities/seatreservation.entity';
import { Repository } from 'typeorm';

@Injectable()
export class SeatReservationService {
  @InjectRepository(SeatReservation)
  private seatReservationRespository: Repository<SeatReservation>

  create(createSeatreservationDto: CreateSeatreservationDto) {
    return this.seatReservationRespository.save(createSeatreservationDto);
  }

  findAll() {
    return this.seatReservationRespository.find({
      relations: {
        trip: true,
        user: true,
      }
    });
  }

  findOne(id: string) {
    return this.seatReservationRespository.findOne({
      where: {
        seatReservationId: id,
      },
      relations: {
        trip: true,
        user: true,
      }
    });
  }

  async update(id: string, updateSeatreservationDto: UpdateSeatreservationDto) {
    const seatReservationToUpdate = await this.seatReservationRespository.preload({
      seatReservationId: id,
      ...updateSeatreservationDto
    });

    if (!seatReservationToUpdate) throw new NotFoundException(`Reservación de Asiento con id: ${id} no encontrada`);
    this.seatReservationRespository.save(seatReservationToUpdate);

    return seatReservationToUpdate;
  }

  async remove(id: string) {
    const seatReservation = await this.findOne(id);
    if (!seatReservation) throw new NotFoundException(`Reservación de Asiento con id: ${id} no encontrada`);

    this.seatReservationRespository.delete({
      seatReservationId: id,
    })
    return { message: `Reservación de Asiento con id: ${id} ha sido eliminada` };
  }
}
