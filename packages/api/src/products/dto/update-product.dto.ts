import { PartialType, OmitType } from '@nestjs/mapped-types';
import { IsIn, IsOptional } from 'class-validator';
import { CreateProductDto } from './create-product.dto';

// categoryId fica de fora de update simples só por segurança de escopo do MVP:
// trocar de categoria muda índices de busca — feito à parte se necessário.
export class UpdateProductDto extends PartialType(OmitType(CreateProductDto, ['photoUrls'] as const)) {
  @IsOptional()
  @IsIn(['AVAILABLE', 'RESERVED', 'INACTIVE'])
  status?: 'AVAILABLE' | 'RESERVED' | 'INACTIVE';
}
