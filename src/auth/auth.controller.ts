import { Controller, Post, Body, Patch, Param, Delete, Res, ParseUUIDPipe, BadRequestException, Query, BadGatewayException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { LoginUserDto } from './dto/login-user.dto';
import { TOKEN_NAME } from './constants/jwt.constants';
import { Cookies } from './decorators/cookies.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) { }

  @Post('register/:id')
  registerEmployee(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() updateUserDto: UpdateUserDto, @Query("role") role: string) {
    if (role === "employee") return this.authService.registerEmployee(id, updateUserDto);
    else throw new BadGatewayException("Para registrar un cliente debe usar el endpoint: /register");
  }

  @Post('register')
  registerUser(@Body() createUserDto: CreateUserDto, @Query("role") role: string) {
    if (role === "employee") throw new BadGatewayException("Para registrar un empleado debe usar el endpoint: /register/:id");
    return this.authService.registerUser(createUserDto);
  }

  @Post('login')
  async login(@Body() loginUserDto: LoginUserDto, @Res({ passthrough: true }) response, @Cookies() cookies: any) {
    const token = await this.authService.loginUser(loginUserDto);
    let expireDate = new Date();
    expireDate.setDate(expireDate.getDay() + 7);
    response.cookie(TOKEN_NAME, token, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      expires: expireDate,
      maxAge: 1000 * 60 * 60 * 24 * 7,
    });
    return token;
  }

  @Patch('/:id')
  updateUser(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
    return this.authService.updateUser(id, updateUserDto);
  }
}
