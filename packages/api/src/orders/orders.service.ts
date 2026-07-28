import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Order, OrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ChatService } from '../chat/chat.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { QueryOrdersDto } from './dto/query-orders.dto';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chat: ChatService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(requesterStoreId: string, dto: CreateOrderDto) {
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) throw new NotFoundException('Produto não encontrado.');
    if (product.storeId === requesterStoreId) {
      throw new BadRequestException('Você não pode solicitar um produto da sua própria loja.');
    }
    if (product.status !== 'AVAILABLE') {
      throw new BadRequestException('Este produto não está mais disponível.');
    }

    this.assertProductAcceptsType(product, dto.type);

    let offeredProduct: Awaited<ReturnType<typeof this.prisma.product.findUnique>> = null;
    if (dto.type === 'TRADE') {
      if (!dto.offeredProductId) throw new BadRequestException('Informe o produto oferecido na troca.');
      offeredProduct = await this.prisma.product.findUnique({ where: { id: dto.offeredProductId } });
      if (!offeredProduct || offeredProduct.storeId !== requesterStoreId) {
        throw new BadRequestException('O produto oferecido precisa pertencer à sua loja.');
      }
      if (offeredProduct.status !== 'AVAILABLE') {
        throw new BadRequestException('O produto que você quer oferecer não está disponível.');
      }
    }

    if (dto.type === 'LOAN') {
      const days = dto.loanDays ?? product.maxLoanDays ?? 30;
      if (days > (product.maxLoanDays ?? 30)) {
        throw new BadRequestException(`Este produto aceita empréstimo de até ${product.maxLoanDays ?? 30} dias.`);
      }
    }

    const order = await this.prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          type: dto.type,
          productId: dto.productId,
          requesterStoreId,
          ownerStoreId: product.storeId,
          pickupDate: dto.type === 'LOAN' ? dto.pickupDate ?? new Date() : undefined,
          loanDays: dto.type === 'LOAN' ? dto.loanDays ?? product.maxLoanDays ?? 30 : undefined,
          referenceValue: dto.type === 'LOAN' ? product.costValue : undefined,
          offeredProductId: dto.type === 'TRADE' ? dto.offeredProductId : undefined,
          agreedPrice: dto.type === 'SALE' ? dto.agreedPrice ?? product.salePrice ?? undefined : undefined,
        },
      });
      return created;
    });

    // Toda negociação já nasce com uma conversa — evita o lojista ter que "abrir chat" à parte.
    await this.chat.createForOrder(order.id, requesterStoreId, product.storeId);

    await this.notifications.create({
      storeId: product.storeId,
      type: 'NEW_ORDER',
      title: 'Novo pedido recebido',
      body: `Uma loja tem interesse em "${product.name}" (${this.typeLabel(dto.type)}).`,
    });

    return this.findOne(requesterStoreId, order.id);
  }

  async findMine(storeId: string, query: QueryOrdersDto) {
    const roleFilter =
      query.as === 'requester'
        ? { requesterStoreId: storeId }
        : query.as === 'owner'
          ? { ownerStoreId: storeId }
          : { OR: [{ requesterStoreId: storeId }, { ownerStoreId: storeId }] };

    return this.prisma.order.findMany({
      where: {
        ...roleFilter,
        ...(query.type ? { type: query.type } : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      include: this.includeRelations(),
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(storeId: string, id: string) {
    const order = await this.prisma.order.findUnique({ where: { id }, include: this.includeRelations() });
    if (!order) throw new NotFoundException('Pedido não encontrado.');
    this.assertParty(order, storeId);
    return order;
  }

  async accept(storeId: string, id: string) {
    const order = await this.getOwnedOrder(storeId, id);
    this.assertStatus(order, 'PENDING');

    // Aceitar reserva o produto e recusa automaticamente outros pedidos concorrentes
    // ainda pendentes para o mesmo produto — evita comprometer o mesmo item duas vezes.
    const [updated] = await this.prisma.$transaction([
      this.prisma.order.update({ where: { id }, data: { status: 'ACCEPTED' } }),
      this.prisma.product.update({ where: { id: order.productId }, data: { status: 'RESERVED' } }),
      this.prisma.order.updateMany({
        where: { productId: order.productId, status: 'PENDING', id: { not: id } },
        data: { status: 'REJECTED' },
      }),
    ]);

    await this.notifications.create({
      storeId: order.requesterStoreId,
      type: 'ORDER_ACCEPTED',
      title: 'Pedido aceito',
      body: 'Sua solicitação foi aceita pela loja.',
    });

    return updated;
  }

  async reject(storeId: string, id: string) {
    const order = await this.getOwnedOrder(storeId, id);
    this.assertStatus(order, 'PENDING');

    const updated = await this.prisma.order.update({ where: { id }, data: { status: 'REJECTED' } });

    await this.notifications.create({
      storeId: order.requesterStoreId,
      type: 'ORDER_REJECTED',
      title: 'Pedido recusado',
      body: 'Sua solicitação foi recusada pela loja.',
    });

    return updated;
  }

  async cancel(storeId: string, id: string) {
    const order = await this.findOne(storeId, id);
    if (order.requesterStoreId !== storeId) {
      throw new ForbiddenException('Só quem solicitou pode cancelar o pedido.');
    }
    if (order.status === 'COMPLETED' || order.status === 'CANCELLED' || order.status === 'REJECTED') {
      throw new BadRequestException('Este pedido não pode mais ser cancelado.');
    }

    const wasReserving = order.status === 'ACCEPTED' || order.status === 'IN_PROGRESS';
    const [updated] = await this.prisma.$transaction([
      this.prisma.order.update({ where: { id }, data: { status: 'CANCELLED' } }),
      ...(wasReserving
        ? [this.prisma.product.update({ where: { id: order.productId }, data: { status: 'AVAILABLE' } })]
        : []),
    ]);

    return updated;
  }

  // Confirma que o item físico saiu da loja de origem — só relevante para EMPRÉSTIMO,
  // que precisa registrar quando a contagem dos 30 dias efetivamente começa.
  async pickup(storeId: string, id: string) {
    const order = await this.findOne(storeId, id);
    if (order.type !== 'LOAN') throw new BadRequestException('Só empréstimos têm etapa de retirada.');
    this.assertStatus(order, 'ACCEPTED');

    const pickupDate = new Date();
    const returnDueDate = new Date(pickupDate.getTime() + (order.loanDays ?? 30) * 24 * 60 * 60 * 1000);

    return this.prisma.order.update({
      where: { id },
      data: { status: 'IN_PROGRESS', pickupDate, returnDueDate },
    });
  }

  async returnLoan(storeId: string, id: string) {
    const order = await this.findOne(storeId, id);
    if (order.type !== 'LOAN') throw new BadRequestException('Só empréstimos têm devolução.');
    this.assertStatus(order, 'IN_PROGRESS');

    const [updated] = await this.prisma.$transaction([
      this.prisma.order.update({ where: { id }, data: { status: 'COMPLETED', returnedAt: new Date() } }),
      this.prisma.product.update({ where: { id: order.productId }, data: { status: 'AVAILABLE' } }),
    ]);

    return updated;
  }

  // Finaliza VENDA ou TROCA depois que a entrega/troca física foi confirmada por qualquer uma das partes.
  async complete(storeId: string, id: string) {
    const order = await this.findOne(storeId, id);
    if (order.type === 'LOAN') throw new BadRequestException('Empréstimos são finalizados via devolução.');
    this.assertStatus(order, 'ACCEPTED');

    const productUpdates = [
      this.prisma.product.update({ where: { id: order.productId }, data: { status: 'INACTIVE' } }),
    ];
    if (order.type === 'TRADE' && order.offeredProductId) {
      productUpdates.push(
        this.prisma.product.update({ where: { id: order.offeredProductId }, data: { status: 'INACTIVE' } }),
      );
    }

    const [updated] = await this.prisma.$transaction([
      this.prisma.order.update({ where: { id }, data: { status: 'COMPLETED' } }),
      ...productUpdates,
    ]);

    return updated;
  }

  private includeRelations() {
    return {
      product: { include: { photos: true } },
      offeredProduct: { include: { photos: true } },
      requesterStore: { select: { id: true, tradeName: true } },
      // facadePhotoUrl entra aqui pra quem for retirar um empréstimo conseguir ver a foto
      // do local antes de ir até a loja (pedido explícito do produto).
      ownerStore: { select: { id: true, tradeName: true, facadePhotoUrl: true } },
      conversation: { select: { id: true } },
    };
  }

  private async getOwnedOrder(storeId: string, id: string): Promise<Order> {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Pedido não encontrado.');
    if (order.ownerStoreId !== storeId) {
      throw new ForbiddenException('Só a loja dona do produto pode responder a este pedido.');
    }
    return order;
  }

  private assertParty(order: { requesterStoreId: string; ownerStoreId: string }, storeId: string) {
    if (order.requesterStoreId !== storeId && order.ownerStoreId !== storeId) {
      throw new ForbiddenException('Você não participa deste pedido.');
    }
  }

  private assertStatus<T extends { status: OrderStatus }>(order: T, expected: OrderStatus) {
    if (order.status !== expected) {
      throw new BadRequestException(`Ação inválida para um pedido com status ${order.status}.`);
    }
  }

  private assertProductAcceptsType(
    product: { acceptsSale: boolean; acceptsLoan: boolean; acceptsTrade: boolean },
    type: 'SALE' | 'LOAN' | 'TRADE',
  ) {
    const map = { SALE: product.acceptsSale, LOAN: product.acceptsLoan, TRADE: product.acceptsTrade };
    if (!map[type]) throw new BadRequestException(`Este produto não aceita ${this.typeLabel(type).toLowerCase()}.`);
  }

  private typeLabel(type: 'SALE' | 'LOAN' | 'TRADE') {
    return { SALE: 'Venda', LOAN: 'Empréstimo', TRADE: 'Troca' }[type];
  }
}
