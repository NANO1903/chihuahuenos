import { Allow } from "class-validator";
import {
  EmailField,
  OptionalField,
  PasswordField,
  TextField,
} from "../../config/request.dto";

export class LoginDto {
  @EmailField()
  email!: string;

  @Allow()
  password!: unknown;
}

export class ChangePasswordDto {
  @PasswordField()
  password!: string;
}

export class UpdateProfileDto {
  @OptionalField()
  @TextField()
  fullName?: string;

  @OptionalField()
  @TextField(500)
  homeAddress?: string;

  @OptionalField()
  @TextField(40)
  phoneNumber?: string;
}
