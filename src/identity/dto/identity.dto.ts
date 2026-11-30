import { IsIn } from "class-validator";
import {
  EmailField,
  OptionalField,
  PageQueryDto,
  PasswordField,
  TextField,
  UuidField,
} from "../../config/request.dto";

export const REVIEW_VALUES = [
  "pending",
  "in_revision",
  "approved",
  "rejected",
] as const;
export const DECISION_VALUES = ["approved", "rejected"] as const;

export class RegistrationDto {
  @TextField()
  fullName!: string;

  @EmailField()
  email!: string;

  @PasswordField()
  password!: string;
}

export class ReviewListDto extends PageQueryDto {
  @OptionalField()
  @IsIn(REVIEW_VALUES)
  status?: (typeof REVIEW_VALUES)[number];
}

export class ReviewIdentityDto {
  @UuidField()
  claimId!: string;

  @IsIn(DECISION_VALUES)
  decision!: (typeof DECISION_VALUES)[number];

  @OptionalField()
  @TextField(1000)
  reason?: string;
}
