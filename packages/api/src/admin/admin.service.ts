import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { ListStoresQueryDto } from './dto/list-stores-query.dto';
import { VerificationDecisionDto } from './dto/verification-decision.dto';
import { SendStoreEmailDto } from './dto/send-store-email.dto';

// Preço único de assinatura — sem tiers, sem cobrança automatizada no MVP (decisão do produto:
// "mais fácil e mais justo com todos"). Toda loja verificada paga o mesmo valor.
export const SUBSCRIPTION_PRICE = 59.9;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  // Score de reputação: mede o quanto a loja realmente usa a plataforma, pra dar prioridade
  // de destaque/atendimento a quem mais movimenta o marketplace — não é sobre quanto paga
  // (todo mundo paga o mesmo), e sim sobre negociações concluídas + avaliações recebidas.
  // Peso maior pro volume de negociações (o que o Pedro pediu explicitamente), avaliação
  // entra como um bônus menor de desempate.
  static computeScore(completedOrders: number, avgRating: number | null): number {
    const ratingBonus = avgRating ? Math.round(avgRating * 4) : 0; // até +20 (rating 5.0)
    return completedOrders * 10 + ratingBonus;
  }

  // Visão geral do painel: quantas lojas aguardam revisão, volume de negociações por
  // tipo/status. Tudo lido direto do banco (sem cache/agregação pré-computada — o volume
  // do MVP não justifica isso ainda).
  async getDashboardStats() {
    const [storesByStatus, totalStores, ordersByType, ordersByStatus, totalOrders, totalProducts, pendingStoresList] =
      await Promise.all([
        this.prisma.store.groupBy({ by: ['verificationStatus'], _count: true }),
        this.prisma.store.count(),
        this.prisma.order.groupBy({ by: ['type'], _count: true }),
        this.prisma.order.groupBy({ by: ['status'], _count: true }),
        this.prisma.order.count(),
        this.prisma.product.count(),
        this.prisma.store.findMany({
          where: { verificationStatus: 'PENDING' },
          select: { id: true, tradeName: true, cnpj: true, city: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
          take: 10,
        }),
      ]);

    const toCountMap = (rows: { _count: number }[], key: string) =>
      Object.fromEntries(rows.map((r: any) => [r[key], r._count]));

    return {
      totalStores,
      totalOrders,
      totalProducts,
      subscriptionPrice: SUBSCRIPTION_PRICE,
      verifiedStores: (storesByStatus.find((r: any) => r.verificationStatus === 'VERIFIED') as any)?._count ?? 0,
      storesByStatus: toCountMap(storesByStatus, 'verificationStatus'),
      ordersByType: toCountMap(ordersByType, 'type'),
      ordersByStatus: toCountMap(ordersByStatus, 'status'),
      pendingStores: pendingStoresList,
    };
  }

  async listStores(query: ListStoresQueryDto) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? Math.min(query.limit, 100) : 20;
    const sortBy = query.sortBy ?? 'recent';

    const where: any = {};
    if (query.status) where.verificationStatus = query.status;
    if (query.q) {
      where.OR = [
        { tradeName: { contains: query.q, mode: 'insensitive' } },
        { name: { contains: query.q, mode: 'insensitive' } },
        { cnpj: { contains: query.q } },
      ];
    }

    const baseSelect = {
      id: true,
      cnpj: true,
      name: true,
      tradeName: true,
      email: true,
      city: true,
      state: true,
      verificationStatus: true,
      createdAt: true,
      _count: {
        select: {
          products: true,
          users: true,
          ordersAsOwner: { where: { status: 'COMPLETED' as const } },
          ordersAsRequester: { where: { status: 'COMPLETED' as const } },
        },
      },
    };

    // Ordenar por score exige combinar duas relações (não dá pra fazer isso no ORDER BY do
    // banco de forma simples) — busca um lote maior, calcula em memória e pagina depois.
    // Suficiente na escala do MVP; se a base de lojas crescer muito, isso deve virar uma
    // coluna materializada ou uma view.
    if (sortBy === 'score') {
      const candidates = await this.prisma.store.findMany({
        where,
        select: baseSelect,
        orderBy: { createdAt: 'desc' },
        take: 500,
      });
      const withScore = candidates
        .map((s: any) => ({
          ...s,
          completedOrders: s._count.ordersAsOwner + s._count.ordersAsRequester,
          score: AdminService.computeScore(s._count.ordersAsOwner + s._count.ordersAsRequester, null),
        }))
        .sort((a: any, b: any) => b.score - a.score);

      const total = withScore.length;
      const items = withScore.slice((page - 1) * limit, (page - 1) * limit + limit);
      return { items, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
    }

    const [rawItems, total] = await Promise.all([
      this.prisma.store.findMany({
        where,
        select: baseSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.store.count({ where }),
    ]);

    const items = rawItems.map((s: any) => ({
      ...s,
      completedOrders: s._count.ordersAsOwner + s._count.ordersAsRequester,
    }));

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
  }

  // Detalhe completo: dados de cadastro, documentos enviados, métricas de uso (pra decisão
  // de aprovação e pra visão "quantidade de trocas e tudo mais" pedida pelo Pedro).
  async getStoreDetail(storeId: string) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      include: {
        documents: true,
        users: { select: { id: true, name: true, email: true, role: true, phone: true, createdAt: true } },
      },
    });
    if (!store) throw new NotFoundException('Loja não encontrada.');

    const [ordersAsOwnerByStatus, ordersAsRequesterByStatus, productCount, reviewCount, avgRating] =
      await Promise.all([
        this.prisma.order.groupBy({ by: ['status', 'type'], _count: true, where: { ownerStoreId: storeId } }),
        this.prisma.order.groupBy({ by: ['status', 'type'], _count: true, where: { requesterStoreId: storeId } }),
        this.prisma.product.count({ where: { storeId } }),
        this.prisma.review.count({ where: { targetStoreId: storeId } }),
        this.prisma.review.aggregate({ where: { targetStoreId: storeId }, _avg: { rating: true } }),
      ]);

    const countCompleted = (rows: any[]) =>
      rows.filter((r) => r.status === 'COMPLETED').reduce((sum, r) => sum + r._count, 0);
    const completedOrders = countCompleted(ordersAsOwnerByStatus) + countCompleted(ordersAsRequesterByStatus);
    const ratingAvg = avgRating._avg.rating;
    const score = AdminService.computeScore(completedOrders, ratingAvg);

    return {
      store,
      metrics: {
        productCount,
        reviewCount,
        ratingAvg,
        completedOrders,
        score,
        subscriptionPrice: SUBSCRIPTION_PRICE,
        ordersAsOwner: ordersAsOwnerByStatus,
        ordersAsRequester: ordersAsRequesterByStatus,
      },
    };
  }

  async decideVerification(storeId: string, dto: VerificationDecisionDto) {
    const store = await this.prisma.store.findUnique({ where: { id: storeId } });
    if (!store) throw new NotFoundException('Loja não encontrada.');

    return this.prisma.store.update({
      where: { id: storeId },
      data: { verificationStatus: dto.decision, verificationNote: dto.note },
    });
  }

  // Envio manual de email pro lojista (aprovado / rejeitado / documentação faltando ou
  // qualquer outra mensagem livre) — o admin escreve/edita o texto antes de disparar, isso
  // aqui só entrega. Nunca dispara sozinho em decideVerification: são ações independentes.
  async sendStoreEmail(storeId: string, dto: SendStoreEmailDto) {
    const store = await this.prisma.store.findUnique({ where: { id: storeId } });
    if (!store) throw new NotFoundException('Loja não encontrada.');

    await this.email.send({ to: store.email, subject: dto.subject, message: dto.message });
    return { sent: true };
  }
}
