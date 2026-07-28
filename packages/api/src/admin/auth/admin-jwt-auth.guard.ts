import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// Protege as rotas /admin/*. Os controllers de admin são marcados com @Public() para
// escapar do JwtAuthGuard global (que valida sessão de loja) e usam este guard próprio.
@Injectable()
export class AdminJwtAuthGuard extends AuthGuard('admin-jwt') {}
