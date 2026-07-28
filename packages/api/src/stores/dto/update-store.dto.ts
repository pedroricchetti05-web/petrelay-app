import { IsOptional, IsString } from 'class-validator';

// CNPJ, email e verificationStatus não entram aqui: são imutáveis pelo próprio lojista
// (mudar CNPJ/verificação exige novo processo de verificação — regra de segurança).
export class UpdateStoreDto {
  @IsOptional()
  @IsString()
  tradeName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  addressLine?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  zipCode?: string;

  @IsOptional()
  @IsString()
  vetName?: string;

  @IsOptional()
  @IsString()
  vetCrmv?: string;
}
