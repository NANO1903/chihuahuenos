import { IsIn, Matches } from "class-validator";
import {
  OptionalField,
  PageQueryDto,
  PositiveInteger,
  TextField,
  UuidField,
} from "../../config/request.dto";

export const SALES_VALUES = ["draft", "open", "closed"] as const;
const OFFSET_DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

export class StateDto {
  @TextField(100)
  name!: string;
}

export class CreateRouteDto {
  @UuidField()
  originStateId!: string;

  @UuidField()
  destinationStateId!: string;
}

export class RouteListDto extends PageQueryDto {
  @OptionalField()
  @UuidField()
  originStateId?: string;

  @OptionalField()
  @UuidField()
  destinationStateId?: string;
}

export class TripListDto extends PageQueryDto {
  @OptionalField()
  @UuidField()
  routeId?: string;

  @OptionalField()
  @Matches(OFFSET_DATE_TIME)
  departureFrom?: string;

  @OptionalField()
  @Matches(OFFSET_DATE_TIME)
  departureTo?: string;
}

export class StaffTripListDto extends TripListDto {
  @OptionalField()
  @IsIn(SALES_VALUES)
  salesStatus?: (typeof SALES_VALUES)[number];
}

export class TripDto {
  @UuidField()
  routeId!: string;

  @Matches(OFFSET_DATE_TIME)
  departureAt!: string;

  @Matches(OFFSET_DATE_TIME)
  arrivalAt!: string;

  @TextField(100)
  departureTimeZone!: string;

  @TextField(100)
  arrivalTimeZone!: string;

  @PositiveInteger(1000)
  capacity!: number;

  @Matches(/^(0|[1-9]\d{0,9})\.\d{2}$/)
  basePrice!: string;
}

export class UpdateTripDto {
  @PositiveInteger()
  revision!: number;

  @OptionalField()
  @UuidField()
  routeId?: string;

  @OptionalField()
  @Matches(OFFSET_DATE_TIME)
  departureAt?: string;

  @OptionalField()
  @Matches(OFFSET_DATE_TIME)
  arrivalAt?: string;

  @OptionalField()
  @TextField(100)
  departureTimeZone?: string;

  @OptionalField()
  @TextField(100)
  arrivalTimeZone?: string;

  @OptionalField()
  @PositiveInteger(1000)
  capacity?: number;

  @OptionalField()
  @Matches(/^(0|[1-9]\d{0,9})\.\d{2}$/)
  basePrice?: string;
}

export class TripRevisionDto {
  @PositiveInteger()
  revision!: number;
}
