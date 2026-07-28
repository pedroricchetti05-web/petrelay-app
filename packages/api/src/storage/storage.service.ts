import { Injectable } from '@nestjs/common';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';

// Interface estável: trocar para S3/R2 na Fase 2 é mudar só esta classe
// (ou a variável STORAGE_DRIVER), sem tocar em stores/products/chat.
export interface StorageDriver {
  buildPublicUrl(filename: string): string;
}

@Injectable()
export class StorageService implements StorageDriver {
  readonly localPath = process.env.STORAGE_LOCAL_PATH ?? './uploads';

  constructor() {
    if (!existsSync(this.localPath)) {
      mkdirSync(this.localPath, { recursive: true });
    }
  }

  get multerDestination(): string {
    return this.localPath;
  }

  buildPublicUrl(filename: string): string {
    // Servido estaticamente em /uploads (ver main.ts / app.module quando migrar para S3,
    // essa URL passa a apontar para o bucket público em vez do disco local).
    return `/uploads/${filename}`;
  }

  resolveOnDisk(filename: string): string {
    return join(this.localPath, filename);
  }
}
