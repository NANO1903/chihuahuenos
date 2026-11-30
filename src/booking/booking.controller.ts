import { V1Request, type RequestContext } from "../config/request-context";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import { EmptyBodyDto, PageQueryDto } from "../config/request.dto";
import { BookingService } from "./booking.service";
import {
  CheckoutDto,
  HoldSeatDto,
  IssueTicketsDto,
  PurchaseListDto,
  SetPassengerCountDto,
  TripHistoryDto,
} from "./dto/booking.dto";
@Controller("v1/me")
export class BookingController {
  constructor(private readonly service: BookingService) {}
  private send(res: Response, result: { replayed: boolean; body: unknown }) {
    res.status(result.replayed ? 200 : 201);
    if (result.replayed) res.setHeader("Idempotent-Replayed", "true");
    return result.body;
  }
  @Get("cart")
  cart(@V1Request() req: RequestContext, @Query() q: PageQueryDto) {
    return this.service.cart(req, q);
  }

  @Put("cart/trips/:trip")
  async count(
    @V1Request() req: RequestContext,
    @Res({ passthrough: true }) res: Response,
    @Param("trip") raw: string,
    @Body() body: SetPassengerCountDto,
  ) {
    const result = await this.service.count(req, raw, body);
    res.status(result.replayed ? 200 : 201);
    return result.body;
  }

  @Post("cart/:cart/holds")
  async hold(
    @V1Request() req: RequestContext,
    @Res({ passthrough: true }) res: Response,
    @Param("cart") raw: string,
    @Body() body: HoldSeatDto,
  ) {
    return this.send(res, await this.service.hold(req, raw, body));
  }

  @Post("cart/:cart/holds/:hold/release")
  @HttpCode(200)
  async release(
    @V1Request() req: RequestContext,
    @Param("cart") raw: string,
    @Param("hold") rawHold: string,
    @Body() body: EmptyBodyDto,
  ) {
    return this.service.release(req, raw, rawHold, body);
  }

  @Post("cart/:cart/checkout")
  async checkout(
    @V1Request() req: RequestContext,
    @Res({ passthrough: true }) res: Response,
    @Param("cart") raw: string,
    @Body() body: CheckoutDto,
  ) {
    return this.send(res, await this.service.checkout(req, raw, body));
  }

  @Get("purchases")
  purchases(@V1Request() req: RequestContext, @Query() q: PurchaseListDto) {
    return this.service.purchases(req, q);
  }

  @Get("purchases/:id")
  purchase(@V1Request() req: RequestContext, @Param("id") raw: string) {
    return this.service.purchase(req, raw);
  }

  @Get("trips")
  trips(@V1Request() req: RequestContext, @Query() q: TripHistoryDto) {
    return this.service.trips(req, q);
  }

  @Get("tickets/:id")
  ticket(@V1Request() req: RequestContext, @Param("id") raw: string) {
    return this.service.ticket(req, raw);
  }

  @Post("purchases/:purchase/issue-tickets")
  async issue(
    @V1Request() req: RequestContext,
    @Res({ passthrough: true }) res: Response,
    @Param("purchase") raw: string,
    @Body() body: IssueTicketsDto,
  ) {
    return this.send(res, await this.service.issue(req, raw, body));
  }

  @Post("purchases/:purchase/seats/:seat/cancel")
  @HttpCode(200)
  async cancel(
    @V1Request() req: RequestContext,
    @Param("purchase") raw: string,
    @Param("seat") rawSeat: string,
    @Body() body: EmptyBodyDto,
  ) {
    return this.service.cancel(req, raw, rawSeat, body);
  }
}
