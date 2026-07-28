import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { StorageModule } from '../storage/storage.module';
import { EmailModule } from '../email/email.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminAuthController } from './auth/admin-auth.controller';
import { AdminAuthService } from './auth/admin-auth.service';
import { AdminJwtStrategy } from './auth/admin-jwt.strategy';
import { AiReviewService } from './ai-review/ai-review.service';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({}), // segredo/expiração definidos por chamada, igual ao AuthModule de lojas
    StorageModule,
    EmailModule,
  ],
  controllers: [AdminController, AdminAuthController],
  providers: [AdminService, AdminAuthService, AdminJwtStrategy, AiReviewService],
})
export class AdminModule {}
