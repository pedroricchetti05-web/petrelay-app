import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  // Toda negociação (Order) tem exatamente uma conversa — criada automaticamente
  // pelo OrdersService no momento em que o pedido é aberto (nunca por escolha manual do usuário).
  async createForOrder(orderId: string, storeAId: string, storeBId: string) {
    return this.prisma.conversation.create({
      data: { orderId, storeAId, storeBId },
    });
  }

  // Chat direto entre duas lojas sem negociação formal (ex.: "perguntar no chat" a partir
  // do perfil da loja) — reaproveita a mesma conversa se já existir uma sem order vinculado.
  async findOrCreateDirect(storeAId: string, storeBId: string) {
    if (storeAId === storeBId) throw new ForbiddenException('Não é possível conversar com a própria loja.');

    const [a, b] = [storeAId, storeBId].sort();
    const existing = await this.prisma.conversation.findFirst({
      where: { storeAId: a, storeBId: b, orderId: null },
    });
    if (existing) return existing;

    return this.prisma.conversation.create({ data: { storeAId: a, storeBId: b } });
  }

  async findMine(storeId: string) {
    return this.prisma.conversation.findMany({
      where: { OR: [{ storeAId: storeId }, { storeBId: storeId }] },
      include: {
        storeA: { select: { id: true, tradeName: true } },
        storeB: { select: { id: true, tradeName: true } },
        order: { select: { id: true, type: true, status: true, productId: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findMessages(storeId: string, conversationId: string) {
    const conversation = await this.assertParticipant(storeId, conversationId);
    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });
    return { conversation, messages };
  }

  async sendMessage(storeId: string, userId: string, conversationId: string, content: string) {
    const conversation = await this.assertParticipant(storeId, conversationId);

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: { conversationId, senderStoreId: storeId, senderUserId: userId, content },
      });
      await tx.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
      return created;
    });

    const counterpartStoreId = conversation.storeAId === storeId ? conversation.storeBId : conversation.storeAId;
    await this.notifications.create({
      storeId: counterpartStoreId,
      type: 'NEW_MESSAGE',
      title: 'Nova mensagem',
      body: content.length > 80 ? `${content.slice(0, 80)}…` : content,
    });

    return message;
  }

  private async assertParticipant(storeId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conversation) throw new NotFoundException('Conversa não encontrada.');
    if (conversation.storeAId !== storeId && conversation.storeBId !== storeId) {
      throw new ForbiddenException('Você não participa desta conversa.');
    }
    return conversation;
  }
}
