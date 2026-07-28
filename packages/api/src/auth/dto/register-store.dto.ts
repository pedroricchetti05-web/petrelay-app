import {
  ArrayNotEmpty,
  IsArray,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

// Documentos exigidos no cadastro — o app só libera trocas de produtos controlados
// depois que a verificação (VerificationStatus) muda de PENDING para VERIFIED.
class StoreDocumentInput {
  @IsIn(['OWNER_ID', 'SOCIAL_CONTRACT', 'CONTROLLED_PRODUCTS_AUTH'])
  type!: 'OWNER_ID' | 'SOCIAL_CONTRACT' | 'CONTROLLED_PRODUCTS_AUTH';

  @IsString()
  fileUrl!: string; // retornado pelo endpoint de upload (StorageService)
}

export class RegisterStoreDto {
  // ---- dono da conta (User OWNER) ----
  @IsString()
  @MinLength(2)
  ownerName!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  // ---- loja (Store) ----
  @IsString()
  cnpj!: string;

  @IsString()
  name!: string; // razão social

  @IsString()
  tradeName!: string; // nome fantasia

  @IsString()
  addressLine!: string;

  @IsString()
  city!: string;

  @IsString()
  state!: string;

  @IsString()
  zipCode!: string;

  // Foto da fachada do estabelecimento — obrigatória (regra de verificação: ajuda a IA e o
  // admin a confirmar que a loja é um estabelecimento real, e depois fica visível pra quem
  // for retirar mercadoria localizar o local). Retornada pelo endpoint de upload.
  @IsString()
  @IsNotEmpty({ message: 'Envie uma foto da fachada da loja.' })
  facadePhotoUrl!: string;

  // Veterinário responsável — opcional. Se ausente, a loja precisa enviar
  // CONTROLLED_PRODUCTS_AUTH nos documentos para liberar produtos controlados.
  @IsOptional()
  @IsString()
  vetName?: string;

  @IsOptional()
  @IsString()
  vetCrmv?: string;

  @ValidateIf((o) => !o.vetName)
  @IsArray()
  @ArrayNotEmpty({ message: 'Sem veterinário responsável, envie a autorização de produtos controlados.' })
  documents!: StoreDocumentInput[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StoreDocumentInput)
  extraDocuments?: StoreDocumentInput[];

  // Marcas trabalhadas — usado pelo recurso "Preciso urgente" (Fase 2) para notificar
  // lojas certas; já coletamos no cadastro para não pedir de novo depois.
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  brands?: string[];
}
