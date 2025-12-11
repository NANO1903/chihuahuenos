import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { RoutesService } from './routes.service';
import { CreateRouteDto } from './dto/create-route.dto';
import { UpdateRouteDto } from './dto/update-route.dto';
import { Auth } from 'src/auth/decorators/auth.decorator';
import { ROLES } from 'src/auth/constants/roles.constants';

@Controller('routes')
export class RoutesController {
  constructor(private readonly routesService: RoutesService) { }

  @Auth(ROLES.EMPLOYEE)
  @Post()
  create(@Body() createRouteDto: CreateRouteDto) {
    console.log(createRouteDto);

    return this.routesService.create(createRouteDto);
  }

  @Auth(ROLES.EMPLOYEE, ROLES.CLIENT)
  @Get()
  findAll() {
    return this.routesService.findAll();
  }

  @Auth(ROLES.EMPLOYEE, ROLES.CLIENT)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.routesService.findOne(id);
  }

  @Auth(ROLES.EMPLOYEE)
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateRouteDto: UpdateRouteDto) {
    return this.routesService.update(id, updateRouteDto);
  }

  @Auth(ROLES.EMPLOYEE)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.routesService.remove(id);
  }
}
