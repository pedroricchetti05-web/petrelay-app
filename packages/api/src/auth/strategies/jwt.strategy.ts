import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { requireEnv } from '../../common/utils/require-env';

export interface JwtAccessPayload {
  sub: string; // userId
  storeId: string;
  role: string;
}

export interface AuthenticatedUser {
  userId: string;
  storeId: string;
  role: string;
}

// Valida o access token em toda requisição autenticada.
// Também confere que o usuário e a loja ainda existem (ex.: loja banida/removida
// não deve continuar autenticada só porque o token ainda não expirou).
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: requireEnv('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: JwtAccessPayload): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw new UnauthorizedException('Sessão inválida.');

    return { userId: user.id, storeId: user.storeId, role: user.role };
  }
}
