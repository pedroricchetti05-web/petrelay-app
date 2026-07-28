import { Injectable } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface CreateNotificationInput {
  storeId: string;
  type: NotificationType;
  title: string;
  body: string;
}

// Serviço interno — usado por outros módulos (orders, chat) para emitir notificações.
// Não tem endpoint de criação livre: notificações sempre nascem de um evento de domínio real.
@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  create(input: CreateNotificationInput) {
    return this.prisma.notification.create({ data: input });
  }

  findMine(storeId: string) {
    return this.prisma.notification.findMany({
      where: { storeId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async markRead(storeId: string, id: string) {
    // updateMany + where storeId: garante que uma loja não marca notificação de outra como lida.
    await this.prisma.notification.updateMany({
      where: { id, storeId },
      data: { isRead: true },
    });
  }

  async markAllRead(storeId: string) {
    await this.prisma.notification.updateMany({
      where: { storeId, isRead: false },
      data: { isRead: true },
    });
  }
}
