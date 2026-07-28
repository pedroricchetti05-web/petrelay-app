import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Logger, ValidationPipe, VersioningType } from '@nestjs/common';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { join } from 'path';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

const logger = new Logger('Bootstrap');

// Fase 1.5: nunca subir em produção com os secrets de exemplo do .env.example —
// eles são públicos (estão no repositório) e qualquer um poderia forjar tokens.
function assertProductionSecretsAreSet() {
  if (process.env.NODE_ENV !== 'production') return;

  const placeholderPattern = /troque-este-valor-em-producao/;
  const secretsToCheck = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'ADMIN_JWT_SECRET'];

  const insecure = secretsToCheck.filter((key) => {
    const value = process.env[key];
    return !value || placeholderPattern.test(value);
  });

  if (!process.env.CORS_ORIGIN) {
    insecure.push('CORS_ORIGIN (não definido — obrigatório em produção, sem fallback pra localhost)');
  }

  if (insecure.length > 0) {
    logger.error(
      `Variáveis de ambiente inseguras/ausentes em produção: ${insecure.join(', ')}. ` +
        'Gere valores fortes e únicos antes de subir para produção.',
    );
    process.exit(1);
  }
}

// Fase 1.6: nunca deixar o processo morrer silenciosamente (ou sem log) por causa
// de uma exception fora do ciclo de request/response do Nest (ex.: Promise solta,
// callback de lib de terceiros). O HttpExceptionFilter já cobre o que passa pelo Nest;
// isso aqui cobre o que escapa dele.
process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled Promise Rejection: ${reason instanceof Error ? reason.stack : reason}`);
});

process.on('uncaughtException', (error) => {
  logger.error(`Uncaught Exception: ${error.stack ?? error.message}`);
  // Estado da aplicação pode estar inconsistente após uma exceção não tratada —
  // preferível derrubar o processo e deixar o orquestrador (Docker/PM2) reiniciar.
  process.exit(1);
});

async function bootstrap() {
  assertProductionSecretsAreSet();

  const app = await NestFactory.create<NestExpressApplication>(AppModule, { cors: false });

  // Fase 1.2: helmet aplica um conjunto de headers HTTP de segurança (HSTS, X-Frame-Options,
  // X-Content-Type-Options, etc.) com uma configuração sensata por padrão.
  app.use(helmet());

  // Fase 1.4: em produção, exigir CORS_ORIGIN explícito — nunca cair silenciosamente pro
  // localhost, que não faz sentido nenhum fora do ambiente de desenvolvimento.
  const corsOrigin =
    process.env.NODE_ENV === 'production'
      ? process.env.CORS_ORIGIN!.split(',')
      : (process.env.CORS_ORIGIN?.split(',') ?? 'http://localhost:3000');

  app.enableCors({
    origin: corsOrigin,
    credentials: true,
  });

  app.use(cookieParser());

  // Fotos de produto e documentos da loja (adapter local — trocar por S3 na Fase 2
  // apenas mudando STORAGE_DRIVER, sem tocar nos módulos de domínio).
  app.useStaticAssets(join(process.cwd(), process.env.STORAGE_LOCAL_PATH ?? './uploads'), {
    prefix: '/uploads',
  });

  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.setGlobalPrefix('api');

  // Nunca confiar em input do cliente sem validar (regra do projeto: sempre validar entradas).
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // remove campos não declarados no DTO
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  const port = process.env.PORT ? Number(process.env.PORT) : 3001;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`PetRelay API rodando em http://localhost:${port}/api/v1`);
}

bootstrap();
