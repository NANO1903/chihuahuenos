import type { ArgumentMetadata, Type } from "@nestjs/common";
import { UpdateProfileDto } from "../accounts/dto/accounts.dto";
import {
  CheckoutDto,
  IssueTicketsDto,
  SetPassengerCountDto,
} from "../booking/dto/booking.dto";
import { V1ValidationPipe } from "./http";
import { EmptyBodyDto, PageQueryDto } from "./request.dto";

describe("v1 DTO validation", () => {
  const pipe = new V1ValidationPipe();
  const id = "40000000-ABCD-4000-8000-000000000000";
  const validate = (
    metatype: Type,
    value: unknown,
    type: ArgumentMetadata["type"] = "body",
  ) => pipe.transform(value, { type, metatype });

  it("rejects unknown properties at the top level and on a passenger", async () => {
    await expect(
      validate(CheckoutDto, { revision: 1, holdIds: [id], buyerId: id }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      validate(IssueTicketsDto, {
        passengers: [{ purchasedSeatId: id, fullName: "Ada", seatId: id }],
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("normalizes passenger names and IDs and rejects duplicate normalized hold IDs", async () => {
    const dto = await validate(IssueTicketsDto, {
      passengers: [{ purchasedSeatId: id, fullName: "  Ada  " }],
    });
    expect(dto.passengers[0]).toMatchObject({
      purchasedSeatId: id.toLowerCase(),
      fullName: "Ada",
    });
    await expect(
      validate(CheckoutDto, { revision: 1, holdIds: [id, id.toLowerCase()] }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("allows omitted fields and rejects explicit null", async () => {
    await expect(
      validate(UpdateProfileDto, { fullName: "Ada" }),
    ).resolves.toMatchObject({ fullName: "Ada" });
    await expect(
      validate(UpdateProfileDto, { fullName: "Ada", phoneNumber: null }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("accepts numeric query strings without converting JSON body strings", async () => {
    await expect(
      validate(PageQueryDto, { limit: "02" }, "query"),
    ).resolves.toMatchObject({ limit: 2 });
    await expect(
      validate(PageQueryDto, { limit: "2e1" }, "query"),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      validate(SetPassengerCountDto, { passengerCount: "2" }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      validate(SetPassengerCountDto, { passengerCount: 2 }),
    ).resolves.toMatchObject({ passengerCount: 2 });
  });

  it("treats a missing empty-body request as an object and rejects arrays", async () => {
    await expect(validate(EmptyBodyDto, undefined)).resolves.toBeInstanceOf(
      EmptyBodyDto,
    );
    await expect(validate(EmptyBodyDto, [])).rejects.toMatchObject({
      status: 400,
    });
  });
});
