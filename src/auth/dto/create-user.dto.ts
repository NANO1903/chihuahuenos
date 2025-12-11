import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class CreateUserDto {
    @IsString()
    userName: string;

    @IsEmail()
    userEmail: string;

    @IsString()
    @MinLength(8)
    userPassword: string;

    @IsOptional()
    @IsIn(["Admin", "Employee", "Client"])
    userRoles: string[];
}
