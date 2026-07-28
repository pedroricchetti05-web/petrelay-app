import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { StoresModule } from '../src/stores/stores.module';
import { ProductsModule } from '../src/products/products.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { FakePrismaService } from './utils/fake-prisma';

jest.mock('../src/common/utils/geocode', () => ({
  geocodeAddress: jest.fn().mockResolvedValue(null),
  distanceKm: jest.requireActual('../src/common/utils/geocode').distanceKm,
}));

// Cobre "criar produto" do checklist de e2e (docs/PLANO-DE-LANCAMENTO.md, item 2.2) —
// mesma arquitetura dos outros specs e2e: HTTP real via supertest, persistência fake
// (ver test/utils/fake-prisma.ts).
describe('Products (e2e)', () => {
  let app: INestApplication;
  let fakePrisma: FakePrismaService;
  let storeToken: string;

  const validPayload = {
    categoryId: 'category-racao',
    name: 'Ração Premium 15kg',
    description: 'Ração super premium para cães adultos.',
    quantity: 10,
    condition: 'NEW',
    city: 'São Paulo',
    costValue: 100,
    acceptsSale: true,
    salePrice: 150,
    acceptsLoan: false,
    acceptsTrade: false,
  };

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'e2e-access-secret';
    process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret';

    fakePrisma = new FakePrismaService();

    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, AuthModule, StoresModule, ProductsModule],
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

    const register = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        ownerName: 'Dono Produtos',
        email: 'loja-produtos@petcenter.com',
        password: 'SenhaForte123',
        cnpj: '12345678000199',
        name: 'Pet Center Produtos LTDA',
        tradeName: 'Pet Center Produtos',
        addressLine: 'Rua das Flores, 100',
        city: 'São Paulo',
        state: 'SP',
        zipCode: '01000-000',
        facadePhotoUrl: 'https://cdn.example.com/facade.jpg',
        vetName: 'Dr. Ana Souza',
      })
      .expect(201);
    void register;

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'loja-produtos@petcenter.com', password: 'SenhaForte123' })
      .expect(200);
    storeToken = login.body.accessToken as string;
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /api/v1/products sem token retorna 401', async () => {
    await request(app.getHttpServer()).post('/api/v1/products').send(validPayload).expect(401);
  });

  it('POST /api/v1/products cria o produto vinculado à loja autenticada', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${storeToken}`)
      .send(validPayload)
      .expect(201);

    expect(res.body.id).toEqual(expect.any(String));
    expect(res.body.name).toBe(validPayload.name);
    expect(res.body.status).toBe('AVAILABLE');
  });

  it('POST /api/v1/products rejeita produto à venda sem preço com 400', async () => {
    const { salePrice, ...rest } = validPayload;
    void salePrice;
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${storeToken}`)
      .send(rest)
      .expect(400);
  });

  it('POST /api/v1/products rejeita empréstimo acima de 30 dias com 400', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${storeToken}`)
      .send({ ...validPayload, acceptsLoan: true, maxLoanDays: 45 })
      .expect(400);
  });

  // Nota: o catálogo NÃO é público hoje — GET /products passa pelo JwtAuthGuard global
  // (nenhuma rota do ProductsController usa @Public()). Documentado aqui como está,
  // não como deveria ser; ver observação final sobre essa decisão de produto.
  it('GET /api/v1/products sem token retorna 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/products').expect(401);
  });

  it('GET /api/v1/products com token lista produtos disponíveis', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${storeToken}`)
      .expect(200);

    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.total).toBeGreaterThan(0);
  });

  it('GET /api/v1/products/:id retorna o produto criado', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${storeToken}`)
      .send({ ...validPayload, name: 'Coleira Ajustável' })
      .expect(201);

    const res = await request(app.getHttpServer())
      .get(`/api/v1/products/${created.body.id}`)
      .set('Authorization', `Bearer ${storeToken}`)
      .expect(200);
    expect(res.body.name).toBe('Coleira Ajustável');
  });

  it('GET /api/v1/products/:id inexistente retorna 404', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/products/produto-inexistente')
      .set('Authorization', `Bearer ${storeToken}`)
      .expect(404);
  });

  it('DELETE /api/v1/products/:id de outra loja retorna 403', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${storeToken}`)
      .send({ ...validPayload, name: 'Produto de outra loja' })
      .expect(201);

    const otherRegister = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        ownerName: 'Outro Dono',
        email: 'outra-loja-produtos@petcenter.com',
        password: 'SenhaForte123',
        cnpj: '98765432000199',
        name: 'Outra Pet Center LTDA',
        tradeName: 'Outra Pet Center',
        addressLine: 'Rua das Palmeiras, 200',
        city: 'São Paulo',
        state: 'SP',
        zipCode: '02000-000',
        facadePhotoUrl: 'https://cdn.example.com/facade2.jpg',
        vetName: 'Dr. João Souza',
      })
      .expect(201);
    void otherRegister;

    const otherLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'outra-loja-produtos@petcenter.com', password: 'SenhaForte123' })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/products/${created.body.id}`)
      .set('Authorization', `Bearer ${otherLogin.body.accessToken}`)
      .expect(403);
  });
});
