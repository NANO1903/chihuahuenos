import { V1Request, type RequestContext } from "../config/request-context";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { PageQueryDto } from "../config/request.dto";
import { CatalogueService } from "./catalogue.service";
import {
  CreateRouteDto,
  RouteListDto,
  StaffTripListDto,
  StateDto,
  TripDto,
  TripListDto,
  TripRevisionDto,
  UpdateTripDto,
} from "./dto/catalogue.dto";
@Controller("v1")
export class CatalogueController {
  constructor(private readonly service: CatalogueService) {}

  @Get("states")
  async states(@Query() q: PageQueryDto) {
    return this.service.states(q);
  }

  @Get("routes")
  async routes(@Query() q: RouteListDto) {
    return this.service.routes(q);
  }

  @Get("routes/:id")
  async routeDetail(@Param("id") id: string) {
    return this.service.routeDetail(id);
  }

  @Post("states")
  createState(@V1Request() req: RequestContext, @Body() body: StateDto) {
    return this.service.createState(req, body);
  }

  @Patch("states/:id")
  editState(
    @V1Request() req: RequestContext,
    @Param("id") raw: string,
    @Body() body: StateDto,
  ) {
    return this.service.editState(req, raw, body);
  }

  @Post("routes")
  async createRoute(
    @V1Request() req: RequestContext,
    @Body() body: CreateRouteDto,
  ) {
    return this.service.createRoute(req, body);
  }

  @Get("trips")
  publicTrips(@Query() q: TripListDto) {
    return this.service.publicTrips(q);
  }

  @Get("admin/trips")
  staffTrips(@V1Request() req: RequestContext, @Query() q: StaffTripListDto) {
    return this.service.staffTrips(req, q);
  }

  @Get("trips/:id")
  async publicTrip(@Param("id") id: string) {
    return this.service.publicTrip(id);
  }

  @Get("trips/:id/seats")
  async publicSeats(@Param("id") raw: string) {
    return this.service.publicSeats(raw);
  }

  @Get("admin/trips/:id")
  async staffTrip(@V1Request() req: RequestContext, @Param("id") raw: string) {
    return this.service.staffTrip(req, raw);
  }

  @Post("trips")
  async createTrip(@V1Request() req: RequestContext, @Body() body: TripDto) {
    return this.service.createTrip(req, body);
  }

  @Patch("trips/:id")
  async editTrip(
    @V1Request() req: RequestContext,
    @Param("id") raw: string,
    @Body() body: UpdateTripDto,
  ) {
    return this.service.editTrip(req, raw, body);
  }

  @Post("trips/:id/:action")
  @HttpCode(200)
  async sale(
    @V1Request() req: RequestContext,
    @Param("id") raw: string,
    @Param("action") action: string,
    @Body() body: TripRevisionDto,
  ) {
    return this.service.sale(req, raw, action, body);
  }
}
