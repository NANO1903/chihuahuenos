import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateRouteDto } from './dto/create-route.dto';
import { UpdateRouteDto } from './dto/update-route.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Route } from './entities/route.entity';
import { Repository } from 'typeorm';

@Injectable()
export class RoutesService {
  @InjectRepository(Route)
  private routeRepository: Repository<Route>

  create(createRouteDto: CreateRouteDto) {
    return this.routeRepository.save(createRouteDto);
  }

  findAll() {
    return this.routeRepository.find({
      relations: {
        trips: true,
      }
    });
  }

  findOne(id: string) {
    const route = this.routeRepository.findOne({
      where: {
        routeId: id,
      },
      relations: {
        trips: true,
      }
    });

    if (!route) throw new NotFoundException();
    return route;
  }

  async update(id: string, updateRouteDto: UpdateRouteDto) {
    const routeToUpdate = await this.routeRepository.preload({
      routeId: id,
      ...updateRouteDto
    });

    if (!routeToUpdate) throw new NotFoundException(`Ruta con id: ${id} no encontrada`);
    this.routeRepository.save(routeToUpdate);

    return routeToUpdate;
  }

  async remove(id: string) {
    const route = await this.findOne(id);
    if (!route) throw new NotFoundException(`Ruta con id: ${id} no encontrada`);

    this.routeRepository.delete({
      routeId: id
    });

    return { message: `Ruta con id: ${id} ha sido eliminada` };
  }
}
