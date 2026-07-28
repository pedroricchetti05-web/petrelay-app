import { IsIn, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class ListStoresQueryDto {
  @IsOptional()
  @IsIn(['PENDING', 'VERIFIED', 'REJECTED'])
  status?: 'PENDING' | 'VERIFIED' | 'REJECTED';

  @IsOptional()
  @IsString()
  q?: string; // busca por nome fantasia, razão social ou CNPJ

  // 'recent' (padrão) ordena por cadastro mais novo primeiro.
  // 'score' ordena pelo score de reputação (negociações concluídas + avaliações) — ver AdminService.
  @IsOptional()
  @IsIn(['recent', 'score'])
  sortBy?: 'recent' | 'score' = 'recent';

  @IsOptional()
  @Type(() => Number)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  limit?: number = 20;
}
