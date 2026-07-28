import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { AdminJwtAuthGuard } from './auth/admin-jwt-auth.guard';
import { AdminService } from './admin.service';
import { AiReviewService } from './ai-review/ai-review.service';
import { ListStoresQueryDto } from './dto/list-stores-query.dto';
import { VerificationDecisionDto } from './dto/verification-decision.dto';
import { SendStoreEmailDto } from './dto/send-store-email.dto';

// @Public() tira essas rotas do JwtAuthGuard global (que exige sessão de loja) — a proteção
// real vem do @UseGuards(AdminJwtAuthGuard) na classe, que exige o token de admin emitido em
// POST /admin/auth/login.
@Public()
@UseGuards(AdminJwtAuthGuard)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly aiReview: AiReviewService,
  ) {}

  @Get('dashboard')
  getDashboard() {
    return this.admin.getDashboardStats();
  }

  @Get('stores')
  listStores(@Query() query: ListStoresQueryDto) {
    return this.admin.listStores(query);
  }

  @Get('stores/:id')
  getStore(@Param('id') id: string) {
    return this.admin.getStoreDetail(id);
  }

  @Patch('stores/:id/verification')
  decideVerification(@Param('id') id: string, @Body() dto: VerificationDecisionDto) {
    return this.admin.decideVerification(id, dto);
  }

  // Análise consultiva por IA — nunca aprova/rejeita sozinha, só sinaliza o que falta ou
  // não bate para o admin decidir em PATCH .../verification.
  @Post('stores/:id/ai-review')
  runAiReview(@Param('id') id: string) {
    return this.aiReview.reviewStore(id);
  }

  // Email manual pro lojista — o admin escreve/edita o texto no painel antes de enviar
  // (aprovado / rejeitado / documentação faltando / mensagem livre).
  @Post('stores/:id/email')
  sendEmail(@Param('id') id: string, @Body() dto: SendStoreEmailDto) {
    return this.admin.sendStoreEmail(id, dto);
  }
}
