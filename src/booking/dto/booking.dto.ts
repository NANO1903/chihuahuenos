import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  Matches,
  ValidateNested,
} from "class-validator";
import {
  OptionalField,
  PageQueryDto,
  PositiveInteger,
  TextField,
  UUID_FORMAT,
  UuidField,
} from "../../config/request.dto";

export const PURCHASE_VALUES = [
  "passenger_details_required",
  "tickets_issued",
  "cancelled",
  "departed_unissued",
] as const;
export const SCOPE_VALUES = ["upcoming", "history"] as const;

export class SetPassengerCountDto {
  @PositiveInteger()
  passengerCount!: number;

  @OptionalField()
  @UuidField()
  cartId?: string;

  @OptionalField()
  @PositiveInteger()
  revision?: number;
}

export class HoldSeatDto {
  @UuidField()
  seatId!: string;
}

export class CheckoutDto {
  @PositiveInteger()
  revision!: number;

  @IsArray()
  @ArrayMaxSize(1000)
  @Transform(({ value }) =>
    Array.isArray(value)
      ? value.map((id) => (typeof id === "string" ? id.toLowerCase() : id))
      : value,
  )
  @Matches(UUID_FORMAT, { each: true })
  @ArrayUnique()
  holdIds!: string[];
}

export class PassengerDto {
  @UuidField()
  purchasedSeatId!: string;

  @TextField()
  fullName!: string;
}

export class IssueTicketsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => PassengerDto)
  passengers!: PassengerDto[];
}

export class PurchaseListDto extends PageQueryDto {
  @OptionalField()
  @IsIn(PURCHASE_VALUES)
  status?: (typeof PURCHASE_VALUES)[number];
}

export class TripHistoryDto extends PageQueryDto {
  @IsIn(SCOPE_VALUES)
  scope!: (typeof SCOPE_VALUES)[number];
}
