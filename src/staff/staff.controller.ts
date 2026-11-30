import { V1Request, type RequestContext } from "../config/request-context";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { EmptyBodyDto } from "../config/request.dto";
import {
  ActivateStaffDto,
  ChangeStaffRoleDto,
  CreateStaffDto,
  StaffClaimDto,
  StaffListDto,
  UpdateStaffDto,
} from "./dto/staff.dto";
import { StaffService } from "./staff.service";

@Controller("v1/admin/staff")
export class StaffController {
  constructor(private readonly service: StaffService) {}
  @Get()
  async list(@V1Request() req: RequestContext, @Query() q: StaffListDto) {
    return this.service.list(req, q);
  }

  @Get(":id")
  async detail(@V1Request() req: RequestContext, @Param("id") id: string) {
    return this.service.detail(req, id);
  }

  @Post()
  async create(@V1Request() req: RequestContext, @Body() body: CreateStaffDto) {
    return this.service.create(req, body);
  }

  @Post(":id/activate")
  @HttpCode(200)
  async activate(
    @V1Request() req: RequestContext,
    @Param("id") raw: string,
    @Body() body: ActivateStaffDto,
  ) {
    return this.service.activate(req, raw, body);
  }

  @Post(":id/edit-claim")
  async claim(
    @V1Request() req: RequestContext,
    @Param("id") raw: string,
    @Body() body: EmptyBodyDto,
  ) {
    return this.service.claim(req, raw, body);
  }

  @Delete(":id/edit-claim/:claim")
  @HttpCode(204)
  async release(
    @V1Request() req: RequestContext,
    @Param("id") raw: string,
    @Param("claim") claim: string,
  ) {
    return this.service.release(req, raw, claim);
  }

  @Patch(":id")
  async edit(
    @V1Request() req: RequestContext,
    @Param("id") id: string,
    @Body() body: UpdateStaffDto,
  ) {
    return this.service.edit(req, id, body);
  }

  @Post(":id/role")
  @HttpCode(200)
  async role(
    @V1Request() req: RequestContext,
    @Param("id") id: string,
    @Body() body: ChangeStaffRoleDto,
  ) {
    return this.service.role(req, id, body);
  }

  @Post(":id/remove")
  @HttpCode(200)
  async remove(
    @V1Request() req: RequestContext,
    @Param("id") id: string,
    @Body() body: StaffClaimDto,
  ) {
    return this.service.remove(req, id, body);
  }
}
