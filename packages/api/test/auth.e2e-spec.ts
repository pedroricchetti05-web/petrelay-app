import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { StoresModule } from '../src/stores/stores.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { FakePrismaService } from './utils/fake-prisma';

// Nunca bate no Nominatim de verdade nos testes — best-effort, sempre resolve null aqui.
jest.mock('../src/common/utils/geocode', () => ({
  geocodeAddress: jest.fn().mockResolvedValue(null),
  distanceKm: jest.requireActual('../src/common/utils/geocode').distanceKm,
}));

// e2e = HTTP real (supertest) através de guards/pipes/filters/controllers/services de verdade,
// trocando só a camada de persistência pelo FakePrismaService (ver test/utils/fake-prisma.ts).
// A correção da persistência em si (SQL/Prisma) já é coberta pelos testes unitários dos services.
describe('Auth (e2e)', () => {
  let app: INestApplication;
  let fakePrisma: FakePrismaService;

  const registerPayload = {
    ownerName: 'Maria Silva',
    email: 'loja@petcenter.com',
    password: 'SenhaForte123',
    cnpj: '12345678000199',
    name: 'Pet Center LTDA',
    tradeName: 'Pet Center',
    addressLine: 'Rua das Flores, 100',
    city: 'São Paulo',
    state: 'SP',
    zipCode: '01000-000',
    facadePhotoUrl: 'https://cdn.example.com/facade.jpg',
    vetName: 'Dr. Ana Souza',
    vetCrmv: 'CRMV-SP 12345',
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'e2e-access-secret';
    process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret';

    fakePrisma = new FakePrismaService();

    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, AuthModule, StoresModule],
    })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .compile();

    app = moduleRef.createNestApplication();
    // Replica manualmente o pipeline do main.ts (bootstrap() não roda no teste).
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
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /api/v1/auth/register cria a loja e retorna storeId + verificationStatus PENDING', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(registerPayload)
      .expect(201);

    expect(res.body).toEqual({
      storeId: expect.any(String),
      verificationStatus: 'PENDING',
    });
  });

  it('POST /api/v1/auth/register rejeita e-mail duplicado com 409', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ ...registerPayload, cnpj: '99999999000199' })
      .expect(409);
  });

  it('POST /api/v1/auth/register rejeita payload inválido (sem senha) com 400', async () => {
    const { password, ...rest } = registerPayload;
    void password;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ ...rest, email: 'outra@petcenter.com', cnpj: '11111111000111' })
      .expect(400);
  });

  it('GET /api/v1/stores/me sem token retorna 401 (guard global JWT)', async () => {
    await request(app.getHttpServer()).get('/api/v1/stores/me').expect(401);
  });

  let accessToken: string;
  let refreshToken: string;

  it('POST /api/v1/auth/login com credenciais válidas retorna tokens', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: registerPayload.email, password: registerPayload.password })
      .expect(200);

    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.refreshToken).toEqual(expect.any(String));
    expect(res.body.verificationStatus).toBe('PENDING');
    accessToken = res.body.accessToken;
    refreshToken = res.body.refreshToken;
  });

  it('POST /api/v1/auth/login com senha errada retorna 401', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: registerPayload.email, password: 'senhaerrada' })
      .expect(401);
  });

  it('GET /api/v1/stores/me com token válido retorna a loja autenticada', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/stores/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(res.body.tradeName).toBe(registerPayload.tradeName);
  });

  it('POST /api/v1/auth/refresh rotaciona o refresh token e invalida o antigo', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(200);

    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.refreshToken).not.toBe(refreshToken);

    // Reusar o refresh token antigo (já revogado pela rotação) deve falhar.
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').send({ refreshToken }).expect(401);

    refreshToken = res.body.refreshToken;
  });

  it('POST /api/v1/auth/logout sem token retorna 401 (rota protegida)', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/logout').send({ refreshToken }).expect(401);
  });

  it('POST /api/v1/auth/logout com token válido revoga o refresh token', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ refreshToken })
      .expect(204);

    // Refresh token revogado no logout não pode mais ser usado para renovar sessão.
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').send({ refreshToken }).expect(401);
  });
});
