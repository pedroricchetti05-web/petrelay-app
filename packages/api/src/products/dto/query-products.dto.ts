import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class QueryProductsDto {
  @IsOptional()
  @IsString()
  q?: string; // busca por nome/marca/descrição

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  storeId?: string;

  // Filtra pelo tipo de negociação aceito pelo produto (LOAN -> acceptsLoan, etc.)
  @IsOptional()
  @IsIn(['SALE', 'LOAN', 'TRADE'])
  type?: 'SALE' | 'LOAN' | 'TRADE';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;
}
