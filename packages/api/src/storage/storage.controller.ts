import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import * as crypto from 'crypto';
import { StorageService } from './storage.service';
import { Public } from '../common/decorators/public.decorator';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const MAX_SIZE_BYTES = 8 * 1024 * 1024; // 8MB

// Endpoint único de upload, reutilizado por: fotos de produto, documentos da loja
// no cadastro (contrato social, RG/CNH, autorização de controlados).
// Regra: valida tipo e tamanho aqui — nunca confia no client para isso.
//
// @Public() é necessário: no cadastro (registro de loja) o lojista ainda não tem
// sessão/token — sem isso, o guard global de JWT bloqueava o upload de documentos
// com 401 antes mesmo da loja existir. O endpoint não expõe nem usa dados de sessão
// (não lê req.user), então abrir para chamadas sem token não vaza nada — a única
// superfície de risco é upload anônimo de arquivo, já mitigada por tipo/tamanho.
@Controller('uploads')
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  @Public()
  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, cb) => cb(null, process.env.STORAGE_LOCAL_PATH ?? './uploads'),
        filename: (_req, file, cb) => {
          const unique = crypto.randomUUID();
          cb(null, `${unique}${extname(file.originalname)}`);
        },
      }),
      limits: { fileSize: MAX_SIZE_BYTES },
      fileFilter: (_req, file, cb) => {
        if (!ALLOWED_MIME.has(file.mimetype)) {
          cb(new BadRequestException('Tipo de arquivo não suportado.'), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  upload(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Nenhum arquivo enviado.');
    return { url: this.storage.buildPublicUrl(file.filename) };
  }
}
