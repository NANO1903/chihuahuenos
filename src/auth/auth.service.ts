import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from "bcrypt"
import { JwtService } from '@nestjs/jwt';
import { LoginUserDto } from './dto/login-user.dto';
import { User } from './entities/User.entity';
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private jwtService: JwtService
  ) { }

  async registerEmployee(id: string, updateUserDto: UpdateUserDto) {
    if (updateUserDto.userPassword)
      updateUserDto.userPassword = bcrypt.hashSync(updateUserDto.userPassword, 5);

    const userToUpdate = await this.userRepository.preload({
      userId: id,
      ...updateUserDto
    });

    if (!userToUpdate) throw new NotFoundException();

    userToUpdate.userRoles.push("Employee");

    // return userToUpdate;
    return this.userRepository.save(userToUpdate);
  }

  async registerUser(createUserDto: CreateUserDto) {
    createUserDto.userRoles = ["Client"];
    createUserDto.userPassword = bcrypt.hashSync(createUserDto.userPassword, 5);
    const user = await this.userRepository.save(createUserDto);

    if (!user) throw new NotFoundException();

    return user;
  }

  async loginUser(loginUserDto: LoginUserDto) {
    const user = await this.userRepository.findOne({
      where: {
        userEmail: loginUserDto.userEmail
      }
    });

    if (!user) throw new UnauthorizedException('You are not authorized to perform this operation');

    const match = await bcrypt.compare(loginUserDto.userPassword, user.userPassword);
    if (!match) throw new UnauthorizedException("No estás autorizado para esta operación");
    const payload = {
      userEmail: user.userEmail,
      userPassword: user.userPassword,
      userRoles: user.userRoles,
    }
    const token = this.jwtService.sign(payload);
    return token;
  }

  async updateUser(id: string, updateUserDto: UpdateUserDto) {
    if (updateUserDto.userPassword) updateUserDto.userPassword = bcrypt.hashSync(updateUserDto.userPassword, 5);
    const newUserData = await this.userRepository.preload({
      userId: id,
      ...updateUserDto
    });

    if (!newUserData) throw new NotFoundException();

    this.userRepository.save(newUserData);
    return newUserData;
  }
}
