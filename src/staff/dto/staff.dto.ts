import { IsIn } from "class-validator";
import {
  EmailField,
  OptionalField,
  PageQueryDto,
  PasswordField,
  PositiveInteger,
  TextField,
  UuidField,
} from "../../config/request.dto";

export const ROLE_VALUES = ["Employee", "Admin"] as const;
export const STAFF_VALUES = [
  "pending_activation",
  "active",
  "removed",
] as const;

export class StaffListDto extends PageQueryDto {
  @OptionalField()
  @TextField()
  search?: string;

  @OptionalField()
  @IsIn(ROLE_VALUES)
  role?: (typeof ROLE_VALUES)[number];

  @OptionalField()
  @IsIn(STAFF_VALUES)
  status?: (typeof STAFF_VALUES)[number];
}

export class CreateStaffDto {
  @TextField()
  fullName!: string;

  @EmailField()
  email!: string;

  @IsIn(ROLE_VALUES)
  role!: (typeof ROLE_VALUES)[number];
}

export class ActivateStaffDto {
  @PasswordField()
  temporaryPassword!: string;
}

export class StaffClaimDto {
  @UuidField()
  claimId!: string;

  @PositiveInteger()
  revision!: number;
}

export class UpdateStaffDto extends StaffClaimDto {
  @OptionalField()
  @TextField()
  fullName?: string;

  @OptionalField()
  @EmailField()
  contactEmail?: string;
}

export class ChangeStaffRoleDto extends StaffClaimDto {
  @IsIn(ROLE_VALUES)
  role!: (typeof ROLE_VALUES)[number];
}
