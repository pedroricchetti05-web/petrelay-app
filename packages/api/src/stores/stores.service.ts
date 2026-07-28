import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateStoreDto } from './dto/update-store.dto';
import { AddStoreDocumentDto } from './dto/add-document.dto';
import { NearbyStoresDto } from './dto/nearby-stores.dto';
import { distanceKm, geocodeAddress } from '../common/utils/geocode';

@Injectable()
export class StoresService {
  constructor(private readonly prisma: PrismaService) {}

  async findMe(storeId: string) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      include: { documents: true },
    });
    if (!store) throw new NotFoundException('Loja não encontrada.');
    return store;
  }

  // Perfil público — visto por outras lojas ao clicar num vendedor no marketplace/chat.
  // Nunca expõe e-mail de contato direto nem status de documentos individuais.
  async findPublicProfile(storeId: string) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: {
        id: true,
        tradeName: true,
        city: true,
        state: true,
        verificationStatus: true,
        createdAt: true,
        // Pública de propósito: ajuda quem for negociar/retirar mercadoria a reconhecer o
        // estabelecimento. Não confundir com os documentos de verificação (privados, só admin).
        facadePhotoUrl: true,
        products: {
          where: { status: 'AVAILABLE' },
          include: { photos: true, category: true },
          orderBy: { createdAt: 'desc' },
        },
        reviewsReceived: {
          select: { rating: true, comment: true, createdAt: true, authorStore: { select: { tradeName: true } } },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });
    if (!store) throw new NotFoundException('Loja não encontrada.');

    const ratingCount = store.reviewsReceived.length;
    const ratingAvg = ratingCount
      ? store.reviewsReceived.reduce((sum, r) => sum + r.rating, 0) / ratingCount
      : null;

    return { ...store, ratingAvg, ratingCount };
  }

  async update(storeId: string, dto: UpdateStoreDto) {
    const current = await this.findMe(storeId);
    const updated = await this.prisma.store.update({ where: { id: storeId }, data: dto });

    // Se o endereço mudou, as coordenadas antigas ficam inválidas — regeocodifica em segundo
    // plano (best-effort, nunca bloqueia a resposta) para a loja continuar aparecendo certa no mapa.
    const addressChanged =
      (dto.addressLine && dto.addressLine !== current.addressLine) ||
      (dto.city && dto.city !== current.city) ||
      (dto.state && dto.state !== current.state);

    if (addressChanged) {
      geocodeAddress({ addressLine: updated.addressLine, city: updated.city, state: updated.state })
        .then((coords) => {
          if (!coords) return;
          return this.prisma.store.update({ where: { id: storeId }, data: coords });
        })
        .catch(() => undefined);
    }

    return updated;
  }

  // Alimenta o mapa interativo da aba Início: lojas verificadas com coordenadas dentro do
  // raio pedido, ordenadas por distância. Filtra em memória (Haversine) em vez de SQL geoespacial
  // porque o volume do MVP não justifica ligar PostGIS ainda — reavaliar se a base crescer muito.
  async findNearby(dto: NearbyStoresDto) {
    const radiusKm = dto.radiusKm ?? 30;
    const origin = { lat: dto.lat, lng: dto.lng };

    const stores = await this.prisma.store.findMany({
      where: {
        verificationStatus: 'VERIFIED',
        lat: { not: null },
        lng: { not: null },
        ...(dto.q
          ? {
              OR: [
                { tradeName: { contains: dto.q, mode: 'insensitive' as const } },
                { city: { contains: dto.q, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        tradeName: true,
        city: true,
        state: true,
        lat: true,
        lng: true,
        facadePhotoUrl: true,
        _count: { select: { products: { where: { status: 'AVAILABLE' } } } },
      },
    });

    return stores
      .map(({ _count, ...store }) => ({
        ...store,
        lat: store.lat as number,
        lng: store.lng as number,
        availableProductsCount: _count.products,
        distanceKm: distanceKm(origin, { lat: store.lat as number, lng: store.lng as number }),
      }))
      .filter((store) => store.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }

  async addDocument(storeId: string, dto: AddStoreDocumentDto) {
    await this.findMe(storeId);
    // Novo documento reabre a verificação para reanálise (evita loja continuar
    // VERIFIED com base em um documento antigo que acabou de ser substituído).
    const [document] = await this.prisma.$transaction([
      this.prisma.storeDocument.create({ data: { storeId, ...dto } }),
      this.prisma.store.update({ where: { id: storeId }, data: { verificationStatus: 'PENDING' } }),
    ]);
    return document;
  }
}
