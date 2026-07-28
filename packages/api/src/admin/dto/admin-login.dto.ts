import { IsString, MinLength } from 'class-validator';

export class AdminLoginDto {
  @IsString()
  login: string;

  @IsString()
  @MinLength(1)
  password: string;
}
