import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { requireEnv } from '../../common/utils/require-env';

export interface JwtRefreshPayload {
  sub: string; // userId
  tokenId: string; // id do registro RefreshToken (para invalidar/rotacionar)
}

// Estratégia separada da de access token: usa secret diferente e lê o token
// só do corpo da requisição de refresh (nunca do header Authorization).
@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromBodyField('refreshToken'),
      ignoreExpiration: false,
      secretOrKey: requireEnv('JWT_REFRESH_SECRET'),
      passReqToCallback: true,
    });
  }

  validate(req: Request, payload: JwtRefreshPayload) {
    const refreshToken = req.body?.refreshToken;
    return { ...payload, refreshToken };
  }
}
