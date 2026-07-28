import { SetMetadata } from '@nestjs/common';

// Marca rotas que não exigem JWT (login, registro, health-check).
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
