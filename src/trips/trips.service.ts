import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateTripDto } from './dto/create-trip.dto';
import { UpdateTripDto } from './dto/update-trip.dto';
import { Trip } from './entities/trip.entity';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';

@Injectable()
export class TripsService {
  @InjectRepository(Trip)
  private tripRepository: Repository<Trip>

  create(createTripDto: CreateTripDto) {
    return this.tripRepository.save(createTripDto);
  }

  findAll() {
    return this.tripRepository.find({
      relations: {
        route: true,
        tickets: true,
      }
    });
  }

  findOne(id: string) {
    return this.tripRepository.findOne({
      where: {
        tripId: id,
      },
      relations: {
        route: true,
        tickets: true,
      }
    });
  }

  async update(id: string, updateTripDto: UpdateTripDto) {
    const tripToUpdate = await this.tripRepository.preload({
      tripId: id,
      ...updateTripDto
    });

    if (!tripToUpdate) throw new NotFoundException(`Viaje con id: ${id} no encontrado`);
    this.tripRepository.save(tripToUpdate);

    return tripToUpdate;
  }

  async remove(id: string) {
    const trip = await this.findOne(id);
    if (!trip) throw new NotFoundException(`Viaje con id: ${id} no encontrado`);

    this.tripRepository.delete({
      tripId: id
    });

    return { message: `Viaje con id: ${id} ha sido eliminado` };
  }
}
