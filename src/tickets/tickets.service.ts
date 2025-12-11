import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Ticket } from './entities/ticket.entity';
import { Repository } from 'typeorm';

@Injectable()
export class TicketsService {
  @InjectRepository(Ticket)
  private ticketRepository: Repository<Ticket>

  create(createTicketDto: CreateTicketDto) {
    return this.ticketRepository.save(createTicketDto);
  }

  findAll() {
    return this.ticketRepository.find({
      relations: {
        user: true,
        trip: true,
      }
    });
  }

  findOne(id: string) {
    return this.ticketRepository.findOne({
      where: {
        ticketId: id
      },
      relations: {
        user: true,
        trip: true,
      }
    });
  }

  async update(id: string, updateTicketDto: UpdateTicketDto) {
    const ticketToUpdate = await this.ticketRepository.preload({
      ticketId: id,
      ...updateTicketDto
    });

    if (!ticketToUpdate) throw new NotFoundException(`Ticket con id: ${id} no encontrado`);
    this.ticketRepository.save(ticketToUpdate);

    return ticketToUpdate;
  }

  async remove(id: string) {
    const ticket = await this.findOne(id);
    if (!ticket) throw new NotFoundException(`Ticket con id: ${id} no encontrado`);

    this.ticketRepository.delete({
      ticketId: id,
    })

    return { message: `Ticket con id: ${id} ha sido eliminado` };
  }
}
