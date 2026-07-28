import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

// @Global: evita reimportar PrismaModule em cada módulo de domínio (stores, products, orders...).
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
