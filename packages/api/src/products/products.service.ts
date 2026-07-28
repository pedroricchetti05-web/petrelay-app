import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';

const TYPE_FILTER_FIELD: Record<'SALE' | 'LOAN' | 'TRADE', keyof Prisma.ProductWhereInput> = {
  SALE: 'acceptsSale',
  LOAN: 'acceptsLoan',
  TRADE: 'acceptsTrade',
};

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(storeId: string, dto: CreateProductDto) {
    this.assertBusinessRules(dto);

    return this.prisma.product.create({
      data: {
        storeId,
        categoryId: dto.categoryId,
        name: dto.name,
        description: dto.description,
        brand: dto.brand,
        model: dto.model,
        quantity: dto.quantity,
        condition: dto.condition,
        city: dto.city,
        costValue: dto.costValue,
        expirationDate: dto.expirationDate,
        acceptsSale: dto.acceptsSale,
        salePrice: dto.acceptsSale ? dto.salePrice : null,
        acceptsLoan: dto.acceptsLoan,
        maxLoanDays: dto.acceptsLoan ? dto.maxLoanDays : null,
        acceptsTrade: dto.acceptsTrade,
        photos: dto.photoUrls?.length
          ? { create: dto.photoUrls.map((url, position) => ({ url, position })) }
          : undefined,
      },
      include: { photos: true, category: true },
    });
  }

  async findAll(query: QueryProductsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const where: Prisma.ProductWhereInput = {
      status: 'AVAILABLE',
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.city ? { city: { equals: query.city, mode: 'insensitive' } } : {}),
      ...(query.storeId ? { storeId: query.storeId } : {}),
      ...(query.type ? { [TYPE_FILTER_FIELD[query.type]]: true } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { brand: { contains: query.q, mode: 'insensitive' } },
              { description: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: { photos: true, category: true, store: { select: { id: true, tradeName: true, city: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { photos: true, category: true, store: { select: { id: true, tradeName: true, city: true, state: true } } },
    });
    if (!product) throw new NotFoundException('Produto não encontrado.');
    return product;
  }

  async update(storeId: string, id: string, dto: UpdateProductDto) {
    const product = await this.assertOwnership(storeId, id);
    this.assertBusinessRules({ ...product, ...dto } as CreateProductDto);

    return this.prisma.product.update({
      where: { id },
      data: {
        ...dto,
        salePrice: dto.acceptsSale === false ? null : dto.salePrice,
        maxLoanDays: dto.acceptsLoan === false ? null : dto.maxLoanDays,
      },
      include: { photos: true, category: true },
    });
  }

  async remove(storeId: string, id: string) {
    await this.assertOwnership(storeId, id);
    // Soft-delete via status: preserva histórico de negociações (Order) já vinculadas ao produto.
    return this.prisma.product.update({ where: { id }, data: { status: 'INACTIVE' } });
  }

  private async assertOwnership(storeId: string, productId: string) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException('Produto não encontrado.');
    if (product.storeId !== storeId) {
      throw new ForbiddenException('Você não tem permissão para alterar este produto.');
    }
    return product;
  }

  private assertBusinessRules(dto: Pick<CreateProductDto, 'acceptsLoan' | 'maxLoanDays' | 'acceptsSale' | 'salePrice'>) {
    if (dto.acceptsLoan && (dto.maxLoanDays ?? 0) > 30) {
      throw new BadRequestException('Empréstimo não pode exceder 30 dias.');
    }
    if (dto.acceptsSale && !dto.salePrice) {
      throw new BadRequestException('Produtos à venda precisam de um preço.');
    }
  }
}
