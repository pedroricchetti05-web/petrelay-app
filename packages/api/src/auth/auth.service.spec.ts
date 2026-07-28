import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { geocodeAddress } from '../common/utils/geocode';

jest.mock('bcrypt');
jest.mock('../common/utils/geocode', () => ({
  geocodeAddress: jest.fn(),
}));

const mockedBcrypt = bcrypt as jest.Mocked<typeof bcrypt>;
const mockedGeocode = geocodeAddress as jest.Mock;

// Mock plano do Prisma: cobre só os métodos que o AuthService realmente usa.
// $transaction executa o callback recebendo o próprio mock como "tx", já que os
// testes não precisam simular isolamento transacional real, só a chamada em si.
function createMockPrisma() {
  const prisma = {
    store: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
    refreshToken: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((cb: any) => cb(prisma));
  return prisma;
}

describe('AuthService', () => {
  let service: AuthService;
  let prisma: ReturnType<typeof createMockPrisma>;
  let jwt: JwtService;

  const registerDto = {
    cnpj: '12345678000199',
    name: 'Pet Center LTDA',
    tradeName: 'Pet Center',
    email: 'loja@petcenter.com',
    phone: '11999999999',
    password: 'SenhaForte123',
    addressLine: 'Rua das Flores, 100',
    city: 'São Paulo',
    state: 'SP',
    zipCode: '01000-000',
    facadePhotoUrl: 'https://cdn.example.com/facade.jpg',
    ownerName: 'Maria Silva',
    documents: [],
    extraDocuments: [],
  } as any;

  beforeAll(() => {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
  });

  beforeEach(() => {
    prisma = createMockPrisma();
    jwt = new JwtService();
    service = new AuthService(prisma as any, jwt);
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((cb: any) => cb(prisma));
    mockedGeocode.mockResolvedValue(null);
  });

  describe('registerStore', () => {
    it('rejeita cadastro com e-mail já existente', async () => {
      prisma.store.findUnique.mockImplementation(({ where }: any) =>
        where.email ? { id: 'existing-store' } : null,
      );

      await expect(service.registerStore(registerDto)).rejects.toThrow(ConflictException);
      expect(prisma.store.create).not.toHaveBeenCalled();
    });

    it('rejeita cadastro com CNPJ já existente', async () => {
      prisma.store.findUnique.mockImplementation(({ where }: any) =>
        where.cnpj ? { id: 'existing-store' } : null,
      );

      await expect(service.registerStore(registerDto)).rejects.toThrow(ConflictException);
      expect(prisma.store.create).not.toHaveBeenCalled();
    });

    it('cria a loja e o usuário OWNER em uma única transação, com a senha hasheada', async () => {
      prisma.store.findUnique.mockResolvedValue(null);
      mockedBcrypt.hash.mockResolvedValue('hashed-password' as never);
      prisma.store.create.mockResolvedValue({
        id: 'store-1',
        verificationStatus: 'PENDING',
      });

      const result = await service.registerStore(registerDto);

      expect(mockedBcrypt.hash).toHaveBeenCalledWith(registerDto.password, 12);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.store.create).toHaveBeenCalledTimes(1);
      const createArgs = prisma.store.create.mock.calls[0][0];
      expect(createArgs.data.users.create.passwordHash).toBe('hashed-password');
      expect(result).toEqual({ storeId: 'store-1', verificationStatus: 'PENDING' });
    });

    it('nunca falha o cadastro por causa da geocodificação (best-effort)', async () => {
      prisma.store.findUnique.mockResolvedValue(null);
      mockedBcrypt.hash.mockResolvedValue('hashed-password' as never);
      prisma.store.create.mockResolvedValue({ id: 'store-1', verificationStatus: 'PENDING' });
      mockedGeocode.mockRejectedValue(new Error('Nominatim indisponível'));

      await expect(service.registerStore(registerDto)).resolves.toEqual({
        storeId: 'store-1',
        verificationStatus: 'PENDING',
      });
    });
  });

  describe('login', () => {
    const user = {
      id: 'user-1',
      storeId: 'store-1',
      role: 'OWNER',
      passwordHash: 'hashed-password',
      store: { verificationStatus: 'VERIFIED' },
    };

    it('rejeita login com e-mail inexistente', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.login({ email: 'x@x.com', password: 'senha' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('rejeita login com senha incorreta', async () => {
      prisma.user.findUnique.mockResolvedValue(user);
      mockedBcrypt.compare.mockResolvedValue(false as never);

      await expect(
        service.login({ email: 'loja@petcenter.com', password: 'errada' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('retorna tokens e dados da loja em login válido', async () => {
      prisma.user.findUnique.mockResolvedValue(user);
      mockedBcrypt.compare.mockResolvedValue(true as never);
      prisma.refreshToken.create.mockResolvedValue({ id: 'refresh-1' });
      prisma.refreshToken.update.mockResolvedValue({ id: 'refresh-1' });

      const result = await service.login({ email: 'loja@petcenter.com', password: 'SenhaForte123' });

      expect(result.storeId).toBe('store-1');
      expect(result.verificationStatus).toBe('VERIFIED');
      expect(typeof result.accessToken).toBe('string');
      expect(typeof result.refreshToken).toBe('string');
    });
  });

  describe('refresh', () => {
    it('rejeita token com assinatura inválida', async () => {
      await expect(service.refresh('token-invalido')).rejects.toThrow(UnauthorizedException);
    });

    it('rejeita quando o refresh token foi revogado', async () => {
      const signed = jwt.sign(
        { sub: 'user-1', tokenId: 'refresh-1' },
        { secret: 'test-refresh-secret', expiresIn: '7d' },
      );
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'refresh-1',
        revoked: true,
        expiresAt: new Date(Date.now() + 1000 * 60),
        tokenHash: 'qualquer',
      });

      await expect(service.refresh(signed)).rejects.toThrow(UnauthorizedException);
    });

    it('rotaciona o refresh token válido: revoga o antigo e emite um par novo', async () => {
      const crypto = require('crypto');
      const signed = jwt.sign(
        { sub: 'user-1', tokenId: 'refresh-1' },
        { secret: 'test-refresh-secret', expiresIn: '7d' },
      );
      const tokenHash = crypto.createHash('sha256').update(signed).digest('hex');

      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'refresh-1',
        revoked: false,
        expiresAt: new Date(Date.now() + 1000 * 60),
        tokenHash,
      });
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1', storeId: 'store-1', role: 'OWNER' });
      prisma.refreshToken.create.mockResolvedValue({ id: 'refresh-2' });
      prisma.refreshToken.update.mockResolvedValue({});

      const result = await service.refresh(signed);

      expect(prisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: 'refresh-1' },
        data: { revoked: true },
      });
      expect(typeof result.accessToken).toBe('string');
      expect(typeof result.refreshToken).toBe('string');
    });
  });

  describe('logout', () => {
    it('revoga apenas o refresh token do usuário/hash correspondente', async () => {
      await service.logout('user-1', 'algum-refresh-token');

      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', tokenHash: expect.any(String) },
        data: { revoked: true },
      });
    });
  });
});
