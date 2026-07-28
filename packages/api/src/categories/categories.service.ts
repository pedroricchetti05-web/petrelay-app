import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Categorias são cadastradas via seed (prisma/seed.ts), não por endpoint de escrita —
// evita lojistas criando categorias duplicadas/inconsistentes no marketplace.
@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.category.findMany({ orderBy: { name: 'asc' } });
  }
}
