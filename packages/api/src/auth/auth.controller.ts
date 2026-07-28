import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { RegisterStoreDto } from './dto/register-store.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { Public } from '../common/decorators/public.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // Fase 1.1: limite mais rígido que o padrão global — evita cadastro em massa/spam.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Public()
  @Post('register')
  register(@Body() dto: RegisterStoreDto) {
    return this.authService.registerStore(dto);
  }

  // Fase 1.1: alvo clássico de força bruta — 5 tentativas/min por IP.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // Refresh é chamado com frequência por clientes legítimos (renovação silenciosa de sessão);
  // limite mais alto que login/register, mas ainda abaixo do padrão global.
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(@Req() req: Request, @Body() dto: RefreshTokenDto) {
    const user = req.user as { userId: string };
    await this.authService.logout(user.userId, dto.refreshToken);
  }
}
