import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { OrdersService } from './orders.service';

function createMockPrisma() {
  return {
    product: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    order: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
}

function createMockChat() {
  return { createForOrder: jest.fn().mockResolvedValue({ id: 'conversation-1' }) };
}

function createMockNotifications() {
  return { create: jest.fn().mockResolvedValue({ id: 'notification-1' }) };
}

describe('OrdersService', () => {
  let service: OrdersService;
  let prisma: ReturnType<typeof createMockPrisma>;
  let chat: ReturnType<typeof createMockChat>;
  let notifications: ReturnType<typeof createMockNotifications>;

  const baseProduct = {
    id: 'product-1',
    storeId: 'owner-store',
    status: 'AVAILABLE',
    acceptsSale: true,
    acceptsLoan: true,
    acceptsTrade: true,
    maxLoanDays: 30,
    costValue: '100.00',
    salePrice: '150.00',
    name: 'Ração Premium 15kg',
  };

  beforeEach(() => {
    prisma = createMockPrisma();
    chat = createMockChat();
    notifications = createMockNotifications();
    service = new OrdersService(prisma as any, chat as any, notifications as any);
    jest.clearAllMocks();
    chat.createForOrder.mockResolvedValue({ id: 'conversation-1' });
    notifications.create.mockResolvedValue({ id: 'notification-1' });
    prisma.$transaction.mockImplementation(async (cb: any) => {
      if (typeof cb === 'function') return cb(prisma);
      return Promise.all(cb);
    });
  });

  describe('create', () => {
    it('rejeita pedido para produto inexistente', async () => {
      prisma.product.findUnique.mockResolvedValue(null);

      await expect(
        service.create('requester-store', { productId: 'x', type: 'SALE' } as any),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejeita pedido da própria loja para o próprio produto', async () => {
      prisma.product.findUnique.mockResolvedValue(baseProduct);

      await expect(
        service.create('owner-store', { productId: 'product-1', type: 'SALE' } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejeita pedido para produto que não está mais disponível', async () => {
      prisma.product.findUnique.mockResolvedValue({ ...baseProduct, status: 'RESERVED' });

      await expect(
        service.create('requester-store', { productId: 'product-1', type: 'SALE' } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejeita pedido de um tipo que o produto não aceita', async () => {
      prisma.product.findUnique.mockResolvedValue({ ...baseProduct, acceptsLoan: false });

      await expect(
        service.create('requester-store', { productId: 'product-1', type: 'LOAN' } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejeita troca sem informar o produto oferecido', async () => {
      prisma.product.findUnique.mockResolvedValue(baseProduct);

      await expect(
        service.create('requester-store', { productId: 'product-1', type: 'TRADE' } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejeita troca com produto oferecido que não pertence à loja solicitante', async () => {
      prisma.product.findUnique
        .mockResolvedValueOnce(baseProduct)
        .mockResolvedValueOnce({ id: 'offered-1', storeId: 'outra-loja', status: 'AVAILABLE' });

      await expect(
        service.create('requester-store', {
          productId: 'product-1',
          type: 'TRADE',
          offeredProductId: 'offered-1',
        } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejeita empréstimo acima do prazo máximo do produto', async () => {
      prisma.product.findUnique.mockResolvedValue(baseProduct);

      await expect(
        service.create('requester-store', {
          productId: 'product-1',
          type: 'LOAN',
          loanDays: 45,
        } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('cria o pedido, a conversa e a notificação em um fluxo de venda válido', async () => {
      prisma.product.findUnique.mockResolvedValue(baseProduct);
      prisma.order.create.mockResolvedValue({ id: 'order-1' });
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        requesterStoreId: 'requester-store',
        ownerStoreId: 'owner-store',
        productId: 'product-1',
        status: 'PENDING',
      });

      const result = await service.create('requester-store', {
        productId: 'product-1',
        type: 'SALE',
      } as any);

      expect(prisma.order.create).toHaveBeenCalledTimes(1);
      expect(chat.createForOrder).toHaveBeenCalledWith('order-1', 'requester-store', 'owner-store');
      expect(notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({ storeId: 'owner-store', type: 'NEW_ORDER' }),
      );
      expect(result.id).toBe('order-1');
    });
  });

  describe('findOne', () => {
    it('lança NotFoundException quando o pedido não existe', async () => {
      prisma.order.findUnique.mockResolvedValue(null);

      await expect(service.findOne('store-1', 'order-1')).rejects.toThrow(NotFoundException);
    });

    it('lança ForbiddenException quando a loja não participa do pedido', async () => {
      prisma.order.findUnique.mockResolvedValue({
        requesterStoreId: 'store-a',
        ownerStoreId: 'store-b',
      });

      await expect(service.findOne('store-c', 'order-1')).rejects.toThrow(ForbiddenException);
    });
  });

  describe('accept', () => {
    it('só permite a loja dona do produto aceitar o pedido', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        ownerStoreId: 'owner-store',
        status: 'PENDING',
      });

      await expect(service.accept('outra-loja', 'order-1')).rejects.toThrow(ForbiddenException);
    });

    it('rejeita aceitar um pedido que não está PENDING', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        ownerStoreId: 'owner-store',
        status: 'ACCEPTED',
      });

      await expect(service.accept('owner-store', 'order-1')).rejects.toThrow(BadRequestException);
    });

    it('aceita o pedido, reserva o produto e recusa os demais pedidos concorrentes', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        ownerStoreId: 'owner-store',
        requesterStoreId: 'requester-store',
        productId: 'product-1',
        status: 'PENDING',
      });
      prisma.$transaction.mockResolvedValue([
        { id: 'order-1', status: 'ACCEPTED' },
        { id: 'product-1', status: 'RESERVED' },
        { count: 2 },
      ]);

      const result = await service.accept('owner-store', 'order-1');

      expect(result).toEqual({ id: 'order-1', status: 'ACCEPTED' });
      expect(notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({ storeId: 'requester-store', type: 'ORDER_ACCEPTED' }),
      );
    });
  });

  describe('cancel', () => {
    it('só permite quem solicitou cancelar o pedido', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        requesterStoreId: 'requester-store',
        ownerStoreId: 'owner-store',
        status: 'PENDING',
      });

      await expect(service.cancel('owner-store', 'order-1')).rejects.toThrow(ForbiddenException);
    });

    it('rejeita cancelar um pedido já finalizado', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        requesterStoreId: 'requester-store',
        ownerStoreId: 'owner-store',
        status: 'COMPLETED',
      });

      await expect(service.cancel('requester-store', 'order-1')).rejects.toThrow(BadRequestException);
    });

    it('libera o produto reservado ao cancelar um pedido já aceito', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        requesterStoreId: 'requester-store',
        ownerStoreId: 'owner-store',
        productId: 'product-1',
        status: 'ACCEPTED',
      });
      prisma.$transaction.mockResolvedValue([
        { id: 'order-1', status: 'CANCELLED' },
        { id: 'product-1', status: 'AVAILABLE' },
      ]);

      const result = await service.cancel('requester-store', 'order-1');

      expect(result).toEqual({ id: 'order-1', status: 'CANCELLED' });
    });
  });

  describe('pickup / returnLoan (ciclo do empréstimo)', () => {
    it('rejeita retirada para pedidos que não são empréstimo', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        requesterStoreId: 'requester-store',
        ownerStoreId: 'owner-store',
        type: 'SALE',
        status: 'ACCEPTED',
      });

      await expect(service.pickup('owner-store', 'order-1')).rejects.toThrow(BadRequestException);
    });

    it('calcula returnDueDate a partir de loanDays na retirada', async () => {
      const loanDays = 15;
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        requesterStoreId: 'requester-store',
        ownerStoreId: 'owner-store',
        type: 'LOAN',
        status: 'ACCEPTED',
        loanDays,
      });
      prisma.order.update.mockResolvedValue({ id: 'order-1', status: 'IN_PROGRESS' });

      await service.pickup('owner-store', 'order-1');

      const updateArgs = prisma.order.update.mock.calls[0][0];
      const diffDays =
        (updateArgs.data.returnDueDate.getTime() - updateArgs.data.pickupDate.getTime()) /
        (24 * 60 * 60 * 1000);
      expect(diffDays).toBeCloseTo(loanDays);
      expect(updateArgs.data.status).toBe('IN_PROGRESS');
    });

    it('devolução libera o produto e finaliza o pedido', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        requesterStoreId: 'requester-store',
        ownerStoreId: 'owner-store',
        productId: 'product-1',
        type: 'LOAN',
        status: 'IN_PROGRESS',
      });
      prisma.$transaction.mockResolvedValue([
        { id: 'order-1', status: 'COMPLETED' },
        { id: 'product-1', status: 'AVAILABLE' },
      ]);

      const result = await service.returnLoan('owner-store', 'order-1');

      expect(result).toEqual({ id: 'order-1', status: 'COMPLETED' });
    });
  });

  describe('complete (venda/troca)', () => {
    it('empréstimos não podem ser finalizados por complete()', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        requesterStoreId: 'requester-store',
        ownerStoreId: 'owner-store',
        type: 'LOAN',
        status: 'ACCEPTED',
      });

      await expect(service.complete('owner-store', 'order-1')).rejects.toThrow(BadRequestException);
    });

    it('inativa também o produto oferecido quando o pedido é uma troca', async () => {
      prisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        requesterStoreId: 'requester-store',
        ownerStoreId: 'owner-store',
        productId: 'product-1',
        offeredProductId: 'offered-1',
        type: 'TRADE',
        status: 'ACCEPTED',
      });
      prisma.$transaction.mockResolvedValue([
        { id: 'order-1', status: 'COMPLETED' },
        { id: 'product-1', status: 'INACTIVE' },
        { id: 'offered-1', status: 'INACTIVE' },
      ]);

      const result = await service.complete('owner-store', 'order-1');

      expect(result).toEqual({ id: 'order-1', status: 'COMPLETED' });
      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: 'product-1' },
        data: { status: 'INACTIVE' },
      });
      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: 'offered-1' },
        data: { status: 'INACTIVE' },
      });
    });
  });
});
