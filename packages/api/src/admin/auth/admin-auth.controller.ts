import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { AdminAuthService } from './admin-auth.service';
import { AdminLoginDto } from '../dto/admin-login.dto';

// @Public() escapa do JwtAuthGuard global (voltado pra sessão de loja) — este endpoint
// não exige token nenhum, é o próprio login do admin.
@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly adminAuth: AdminAuthService) {}

  // Fase 1.1: login único do admin é um alvo de força bruta de alto valor — limite
  // bem mais rígido que qualquer outra rota (5 tentativas a cada 5 minutos por IP).
  @Throttle({ default: { limit: 5, ttl: 300_000 } })
  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() dto: AdminLoginDto) {
    return this.adminAuth.login(dto);
  }
}
