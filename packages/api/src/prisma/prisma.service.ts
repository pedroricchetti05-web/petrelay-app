import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

// Serviço fino sobre o PrismaClient — único ponto de acesso ao banco.
// Mantido simples de propósito: regras de negócio nunca ficam aqui, só nos *.service.ts de cada módulo.
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
