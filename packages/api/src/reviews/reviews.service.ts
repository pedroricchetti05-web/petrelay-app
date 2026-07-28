import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  // Avaliação só é possível depois que a negociação termina (COMPLETED) — evita
  // reviews de pedidos que nunca aconteceram de fato, e é sempre uma por pedido.
  async createForOrder(storeId: string, orderId: string, dto: CreateReviewDto) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { review: true } });
    if (!order) throw new NotFoundException('Pedido não encontrado.');
    if (order.requesterStoreId !== storeId && order.ownerStoreId !== storeId) {
      throw new ForbiddenException('Você não participa deste pedido.');
    }
    if (order.status !== 'COMPLETED') {
      throw new BadRequestException('Só é possível avaliar pedidos concluídos.');
    }
    if (order.review) throw new BadRequestException('Este pedido já foi avaliado.');

    const targetStoreId = order.requesterStoreId === storeId ? order.ownerStoreId : order.requesterStoreId;

    return this.prisma.review.create({
      data: {
        orderId,
        authorStoreId: storeId,
        targetStoreId,
        rating: dto.rating,
        comment: dto.comment,
      },
    });
  }
}
