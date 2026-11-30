import { applyDecorators } from "@nestjs/common";
import { Transform } from "class-transformer";
import {
  Allow,
  IsInt,
  IsString,
  Matches,
  Max,
  Min,
  ValidateBy,
  ValidateIf,
} from "class-validator";

export const OptionalField = () =>
  ValidateIf((_object, value) => value !== undefined);
export const UUID_FORMAT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const UuidField = () =>
  applyDecorators(
    Transform(({ value }) =>
      typeof value === "string" ? value.toLowerCase() : value,
    ),
    Matches(UUID_FORMAT),
  );

export const TextField = (maximum = 200) =>
  applyDecorators(
    Transform(({ value }) =>
      typeof value === "string" ? value.trim() : value,
    ),
    IsString(),
    ValidateBy({
      name: "v1Text",
      validator: {
        validate: (value) =>
          typeof value === "string" &&
          !!value.length &&
          value.length <= maximum &&
          !value.includes("\u0000"),
      },
    }),
  );

export const EmailField = () =>
  applyDecorators(
    Transform(({ value }) =>
      typeof value === "string" ? value.toLowerCase() : value,
    ),
    TextField(254),
    Matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
  );

export const PasswordField = () =>
  ValidateBy({
    name: "v1Password",
    validator: {
      validate: (value) =>
        typeof value === "string" &&
        value.length >= 12 &&
        Buffer.byteLength(value) <= 72 &&
        !value.includes("\u0000"),
    },
  });

export const PositiveInteger = (maximum = 2147483647) =>
  applyDecorators(IsInt(), Min(1), Max(maximum));

export class EmptyBodyDto {}

export class PageQueryDto {
  @OptionalField()
  @Allow()
  cursor?: unknown;

  @OptionalField()
  @Transform(({ value }) =>
    typeof value === "string" && /^\d{1,3}$/.test(value) ? Number(value) : NaN,
  )
  @PositiveInteger(100)
  limit?: number;
}
