import { NotFoundException } from '@nestjs/common';
import { StoresService } from './stores.service';
import { geocodeAddress } from '../common/utils/geocode';

jest.mock('../common/utils/geocode', () => {
  const actual = jest.requireActual('../common/utils/geocode');
  return {
    ...actual,
    geocodeAddress: jest.fn(),
  };
});

const mockedGeocode = geocodeAddress as jest.Mock;

function createMockPrisma() {
  return {
    store: {
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    storeDocument: {
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };
}

describe('StoresService', () => {
  let service: StoresService;
  let prisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    prisma = createMockPrisma();
    service = new StoresService(prisma as any);
    jest.clearAllMocks();
    mockedGeocode.mockResolvedValue(null);
  });

  describe('findMe', () => {
    it('lança NotFoundException quando a loja não existe', async () => {
      prisma.store.findUnique.mockResolvedValue(null);

      await expect(service.findMe('store-1')).rejects.toThrow(NotFoundException);
    });

    it('retorna a loja com os documentos incluídos', async () => {
      const store = { id: 'store-1', documents: [] };
      prisma.store.findUnique.mockResolvedValue(store);

      await expect(service.findMe('store-1')).resolves.toEqual(store);
    });
  });

  describe('update', () => {
    const current = {
      id: 'store-1',
      addressLine: 'Rua Antiga, 1',
      city: 'São Paulo',
      state: 'SP',
      documents: [],
    };

    it('não dispara regeocodificação quando o endereço não muda', async () => {
      prisma.store.findUnique.mockResolvedValue(current);
      prisma.store.update.mockResolvedValue({ ...current, tradeName: 'Novo nome' });

      await service.update('store-1', { tradeName: 'Novo nome' } as any);

      // Só dá pra confirmar via ausência de leitura do resultado da promise disparada —
      // aqui garantimos que a função de geocodificação nem foi chamada.
      expect(mockedGeocode).not.toHaveBeenCalled();
    });

    it('dispara regeocodificação em segundo plano quando o endereço muda, sem bloquear a resposta', async () => {
      prisma.store.findUnique.mockResolvedValue(current);
      const updated = { ...current, addressLine: 'Rua Nova, 500', city: 'Campinas', state: 'SP' };
      prisma.store.update.mockResolvedValueOnce(updated);
      mockedGeocode.mockResolvedValue({ lat: -22.9, lng: -47.0 });

      const result = await service.update('store-1', {
        addressLine: 'Rua Nova, 500',
        city: 'Campinas',
      } as any);

      expect(result).toEqual(updated);
      expect(mockedGeocode).toHaveBeenCalledWith({
        addressLine: 'Rua Nova, 500',
        city: 'Campinas',
        state: 'SP',
      });
    });

    it('nunca falha a atualização por causa de erro na geocodificação', async () => {
      prisma.store.findUnique.mockResolvedValue(current);
      const updated = { ...current, addressLine: 'Rua Nova, 500' };
      prisma.store.update.mockResolvedValueOnce(updated);
      mockedGeocode.mockRejectedValue(new Error('Nominatim fora do ar'));

      await expect(
        service.update('store-1', { addressLine: 'Rua Nova, 500' } as any),
      ).resolves.toEqual(updated);
    });
  });

  describe('findNearby', () => {
    // São Paulo (referência) e Campinas (~95km) — usados para validar o filtro por raio.
    const origin = { lat: -23.5505, lng: -46.6333 };
    const storeNear = {
      id: 'store-near',
      tradeName: 'Pet Perto',
      city: 'São Paulo',
      state: 'SP',
      lat: -23.56,
      lng: -46.64,
      facadePhotoUrl: null,
      _count: { products: 3 },
    };
    const storeFar = {
      id: 'store-far',
      tradeName: 'Pet Longe',
      city: 'Campinas',
      state: 'SP',
      lat: -22.9099,
      lng: -47.0626,
      facadePhotoUrl: null,
      _count: { products: 1 },
    };

    it('filtra lojas fora do raio pedido e ordena por distância crescente', async () => {
      prisma.store.findMany.mockResolvedValue([storeFar, storeNear]);

      const result = await service.findNearby({ lat: origin.lat, lng: origin.lng, radiusKm: 30 } as any);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('store-near');
      expect(result[0].availableProductsCount).toBe(3);
      expect(typeof result[0].distanceKm).toBe('number');
    });

    it('inclui lojas fora do raio padrão quando o raio pedido é maior', async () => {
      prisma.store.findMany.mockResolvedValue([storeFar, storeNear]);

      const result = await service.findNearby({ lat: origin.lat, lng: origin.lng, radiusKm: 200 } as any);

      expect(result.map((s) => s.id)).toEqual(['store-near', 'store-far']);
    });

    it('consulta apenas lojas VERIFIED com coordenadas preenchidas', async () => {
      prisma.store.findMany.mockResolvedValue([]);

      await service.findNearby({ lat: origin.lat, lng: origin.lng } as any);

      const args = prisma.store.findMany.mock.calls[0][0];
      expect(args.where.verificationStatus).toBe('VERIFIED');
      expect(args.where.lat).toEqual({ not: null });
      expect(args.where.lng).toEqual({ not: null });
    });
  });

  describe('addDocument', () => {
    it('reabre a verificação (volta para PENDING) ao adicionar um novo documento', async () => {
      prisma.store.findUnique.mockResolvedValue({ id: 'store-1', documents: [] });
      prisma.$transaction.mockResolvedValue([{ id: 'doc-1' }, { id: 'store-1' }]);

      await service.addDocument('store-1', { type: 'CNPJ_CARD', fileUrl: 'url' } as any);

      const calls = prisma.$transaction.mock.calls[0][0];
      expect(calls).toHaveLength(2);
    });
  });
});
