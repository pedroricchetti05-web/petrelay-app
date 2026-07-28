import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { requireEnv } from '../../common/utils/require-env';

export interface AdminJwtPayload {
  sub: string; // login do admin (ex.: "PedroADM")
  role: 'ADMIN';
}

// Estratégia separada da autenticação de lojas (JwtStrategy). Usa segredo próprio
// (ADMIN_JWT_SECRET) e não consulta a tabela User/Store — o admin não é uma linha no banco,
// é uma credencial fixa via variáveis de ambiente (único admin: Pedro). Ver AdminAuthService.
@Injectable()
export class AdminJwtStrategy extends PassportStrategy(Strategy, 'admin-jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: requireEnv('ADMIN_JWT_SECRET'),
    });
  }

  async validate(payload: AdminJwtPayload): Promise<AdminJwtPayload> {
    return payload;
  }
}
