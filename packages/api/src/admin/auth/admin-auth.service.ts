import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AdminLoginDto } from '../dto/admin-login.dto';

const ADMIN_JWT_EXPIRES_IN = process.env.ADMIN_JWT_EXPIRES_IN ?? '12h';

// Admin único (Pedro), sem tabela no banco — credenciais vêm de variáveis de ambiente.
// Login: ADMIN_LOGIN (default "PedroADM"). Senha: comparada contra o hash bcrypt em
// ADMIN_PASSWORD_HASH (nunca a senha em texto puro — desde a Fase 1.3, uma senha forte
// gerada aleatoriamente, não mais o PIN de 4 dígitos original).
@Injectable()
export class AdminAuthService {
  constructor(private readonly jwt: JwtService) {}

  async login(dto: AdminLoginDto): Promise<{ accessToken: string }> {
    const expectedLogin = process.env.ADMIN_LOGIN ?? 'PedroADM';
    const passwordHash = process.env.ADMIN_PASSWORD_HASH;
    const jwtSecret = process.env.ADMIN_JWT_SECRET;

    if (!passwordHash || !jwtSecret) {
      throw new UnauthorizedException(
        'Painel administrativo não configurado (ADMIN_PASSWORD_HASH ou ADMIN_JWT_SECRET ausente).',
      );
    }
    if (dto.login !== expectedLogin) {
      throw new UnauthorizedException('Login ou senha inválidos.');
    }

    const matches = await bcrypt.compare(dto.password, passwordHash);
    if (!matches) throw new UnauthorizedException('Login ou senha inválidos.');

    // Fase 1.5: nunca cair silenciosamente num secret default conhecido — se ADMIN_JWT_SECRET
    // não estiver configurado, é melhor recusar o login do que assinar um token forjável.
    const accessToken = this.jwt.sign(
      { sub: expectedLogin, role: 'ADMIN' },
      { secret: jwtSecret, expiresIn: ADMIN_JWT_EXPIRES_IN },
    );
    return { accessToken };
  }
}
