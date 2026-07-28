import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';

// Todo endpoint autenticado atua "em nome da loja" do usuário logado — nunca confiamos
// em um storeId enviado pelo cliente no body; ele sempre vem do token.
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
