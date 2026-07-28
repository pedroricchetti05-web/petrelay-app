import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { StorageModule } from './storage/storage.module';
import { AuthModule } from './auth/auth.module';
import { StoresModule } from './stores/stores.module';
import { ProductsModule } from './products/products.module';
import { OrdersModule } from './orders/orders.module';
import { ChatModule } from './chat/chat.module';
import { NotificationsModule } from './notifications/notifications.module';
import { CategoriesModule } from './categories/categories.module';
import { ReviewsModule } from './reviews/reviews.module';
import { AdminModule } from './admin/admin.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Rate limiting global (Fase 1.1 do plano de lançamento): limite padrão generoso
    // para uso normal da API; endpoints sensíveis a força bruta (login, registro) usam
    // @Throttle() com limites mais rígidos diretamente no controller.
    ThrottlerModule.forRoot([
      {
        ttl: 60_000, // 1 minuto
        limit: 100, // 100 requisições/min por IP como padrão global
      },
    ]),
    PrismaModule,
    StorageModule,
    AuthModule,
    StoresModule,
    ProductsModule,
    OrdersModule,
    ChatModule,
    NotificationsModule,
    CategoriesModule,
    ReviewsModule,
    AdminModule,
  ],
  providers: [
    {
      // Aplica o rate limiting em todas as rotas por padrão.
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
