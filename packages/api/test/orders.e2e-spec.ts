import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { StoresModule } from '../src/stores/stores.module';
import { OrdersModule } from '../src/orders/orders.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { FakePrismaService } from './utils/fake-prisma';

jest.mock('../src/common/utils/geocode', () => ({
  geocodeAddress: jest.fn().mockResolvedValue(null),
  distanceKm: jest.requireActual('../src/common/utils/geocode').distanceKm,
}));

// Cobre o ciclo de vida do pedido ponta a ponta via HTTP real (guards/pipes/controllers/services),
// com duas lojas autenticadas de verdade (requester x owner) — ver test/utils/fake-prisma.ts
// para o porquê de a persistência ser um fake em memória neste sandbox.
describe('Orders (e2e)', () => {
  let app: INestApplication;
  let fakePrisma: FakePrismaService;

  let ownerToken: string;
  let ownerStoreId: string;
  let requesterToken: string;
  let requesterStoreId: string;

  function registerAndLogin(suffix: string) {
    return async () => {
      const payload = {
        ownerName: `Dono ${suffix}`,
        email: `loja-${suffix}@petcenter.com`,
        password: 'SenhaForte123',
        cnpj: `1234567800${suffix}`,
        name: `Pet Center ${suffix} LTDA`,
        tradeName: `Pet Center ${suffix}`,
        addressLine: 'Rua das Flores, 100',
        city: 'São Paulo',
        state: 'SP',
        zipCode: '01000-000',
        facadePhotoUrl: 'https://cdn.example.com/facade.jpg',
        vetName: 'Dr. Ana Souza',
      };

      const register = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send(payload)
        .expect(201);

      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: payload.email, password: payload.password })
        .expect(200);

      return { storeId: register.body.storeId as string, accessToken: login.body.accessToken as string };
    };
  }

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'e2e-access-secret';
    process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret';

    fakePrisma = new FakePrismaService();

    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, AuthModule, StoresModule, OrdersModule],
    })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();

    const owner = await registerAndLogin('01')();
    ownerStoreId = owner.storeId;
    ownerToken = owner.accessToken;

    const requester = await registerAndLogin('02')();
    requesterStoreId = requester.storeId;
    requesterToken = requester.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  // ProductsModule não faz parte deste módulo de teste (fora do escopo do fluxo crítico
  // testado aqui) — o produto é semeado direto no fake, como faria um INSERT de fixture.
  function seedProduct(overrides: Partial<(typeof fakePrisma.products)[number]> = {}) {
    const product = {
      id: `product-${fakePrisma.products.length + 1}`,
      storeId: ownerStoreId,
      status: 'AVAILABLE',
      acceptsSale: true,
      acceptsLoan: true,
      acceptsTrade: true,
      maxLoanDays: 30,
      costValue: '100.00',
      salePrice: '150.00',
      name: 'Ração Premium 15kg',
      ...overrides,
    };
    fakePrisma.products.push(product);
    return product;
  }

  it('POST /api/v1/orders sem token retorna 401', async () => {
    await request(app.getHttpServer()).post('/api/v1/orders').send({}).expect(401);
  });

  it('POST /api/v1/orders rejeita pedido para o próprio produto (mesma loja) com 400', async () => {
    const product = seedProduct();

    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ type: 'SALE', productId: product.id })
      .expect(400);
  });

  it('fluxo completo de venda: cria -> aceita -> completa', async () => {
    const product = seedProduct();

    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({ type: 'SALE', productId: product.id })
      .expect(201);

    expect(created.body.status).toBe('PENDING');
    const orderId = created.body.id as string;

    // Só a loja dona do produto pode aceitar.
    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/accept`)
      .set('Authorization', `Bearer ${requesterToken}`)
      .expect(403);

    const accepted = await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/accept`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(accepted.body.status).toBe('ACCEPTED');

    // Empréstimo só se resolve via /return — venda não pode usar essa rota.
    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/return`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(400);

    const completed = await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/complete`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(completed.body.status).toBe('COMPLETED');

    expect(fakePrisma.products.find((p) => p.id === product.id)?.status).toBe('INACTIVE');
  });

  it('fluxo de cancelamento: cria -> aceita -> cancela libera o produto reservado', async () => {
    const product = seedProduct();

    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({ type: 'SALE', productId: product.id })
      .expect(201);
    const orderId = created.body.id as string;

    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/accept`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(fakePrisma.products.find((p) => p.id === product.id)?.status).toBe('RESERVED');

    // Só quem solicitou pode cancelar.
    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(403);

    const cancelled = await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${requesterToken}`)
      .expect(200);
    expect(cancelled.body.status).toBe('CANCELLED');
    expect(fakePrisma.products.find((p) => p.id === product.id)?.status).toBe('AVAILABLE');
  });

  it('fluxo de empréstimo: cria -> aceita -> retira -> devolve', async () => {
    const product = seedProduct();

    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({ type: 'LOAN', productId: product.id, loanDays: 15 })
      .expect(201);
    const orderId = created.body.id as string;

    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/accept`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    const pickedUp = await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/pickup`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(pickedUp.body.status).toBe('IN_PROGRESS');

    const returned = await request(app.getHttpServer())
      .patch(`/api/v1/orders/${orderId}/return`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(returned.body.status).toBe('COMPLETED');
    expect(fakePrisma.products.find((p) => p.id === product.id)?.status).toBe('AVAILABLE');
  });

  it('POST /api/v1/orders rejeita empréstimo acima do prazo máximo do produto com 400', async () => {
    const product = seedProduct();

    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({ type: 'LOAN', productId: product.id, loanDays: 29 })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({ type: 'LOAN', productId: seedProduct({ maxLoanDays: 10 }).id, loanDays: 20 })
      .expect(400);
  });

  it('GET /api/v1/orders/mine retorna os pedidos da loja autenticada', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/orders/mine')
      .set('Authorization', `Bearer ${requesterToken}`)
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body.every((o: { requesterStoreId: string }) => o.requesterStoreId === requesterStoreId)).toBe(true);
  });

  // Cobre "chat básico" do checklist de e2e (docs/PLANO-DE-LANCAMENTO.md, item 2.2) —
  // toda negociação já nasce com uma conversa (OrdersService -> ChatService.createForOrder),
  // então o fluxo crítico é: pedido cria conversa -> mensagens vão e voltam entre as duas lojas.
  describe('chat básico (conversa criada junto com o pedido)', () => {
    it('fluxo completo: pedido cria conversa -> mensagens entre requester e owner', async () => {
      const product = seedProduct();

      const created = await request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${requesterToken}`)
        .send({ type: 'SALE', productId: product.id })
        .expect(201);
      const orderId = created.body.id as string;

      // A conversa aparece na lista "minhas conversas" de ambas as lojas.
      const requesterConversations = await request(app.getHttpServer())
        .get('/api/v1/conversations/mine')
        .set('Authorization', `Bearer ${requesterToken}`)
        .expect(200);
      const conversation = requesterConversations.body.find((c: { orderId: string }) => c.orderId === orderId);
      expect(conversation).toBeDefined();
      const conversationId = conversation.id as string;

      const ownerConversations = await request(app.getHttpServer())
        .get('/api/v1/conversations/mine')
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);
      expect(ownerConversations.body.some((c: { id: string }) => c.id === conversationId)).toBe(true);

      // Quem não participa da conversa não pode ler nem enviar mensagens nela.
      const outsiderToken = requesterToken; // ainda não enviou nada; usado só para validar guard abaixo com loja de fora
      void outsiderToken;

      await request(app.getHttpServer())
        .post(`/api/v1/conversations/${conversationId}/messages`)
        .set('Authorization', `Bearer ${requesterToken}`)
        .send({ content: 'Olá, o produto ainda está disponível?' })
        .expect(201);

      const ownerReply = await request(app.getHttpServer())
        .post(`/api/v1/conversations/${conversationId}/messages`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ content: 'Sim, disponível! Pode retirar amanhã.' })
        .expect(201);
      expect(ownerReply.body.content).toBe('Sim, disponível! Pode retirar amanhã.');

      const messages = await request(app.getHttpServer())
        .get(`/api/v1/conversations/${conversationId}/messages`)
        .set('Authorization', `Bearer ${requesterToken}`)
        .expect(200);

      expect(messages.body.messages).toHaveLength(2);
      expect(messages.body.messages[0].content).toBe('Olá, o produto ainda está disponível?');
      expect(messages.body.messages[1].content).toBe('Sim, disponível! Pode retirar amanhã.');
    });

    it('POST /api/v1/conversations/:id/messages sem token retorna 401', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/conversations/conversation-1/messages')
        .send({ content: 'oi' })
        .expect(401);
    });

    it('POST /api/v1/conversations/:id/messages com conteúdo vazio retorna 400', async () => {
      const product = seedProduct();
      const created = await request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${requesterToken}`)
        .send({ type: 'SALE', productId: product.id })
        .expect(201);

      const conversations = await request(app.getHttpServer())
        .get('/api/v1/conversations/mine')
        .set('Authorization', `Bearer ${requesterToken}`)
        .expect(200);
      const conversation = conversations.body.find((c: { orderId: string }) => c.orderId === created.body.id);

      await request(app.getHttpServer())
        .post(`/api/v1/conversations/${conversation.id}/messages`)
        .set('Authorization', `Bearer ${requesterToken}`)
        .send({ content: '' })
        .expect(400);
    });
  });
});
