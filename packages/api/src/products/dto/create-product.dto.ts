import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProductDto {
  @IsString()
  categoryId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsString()
  @MaxLength(2000)
  description!: string;

  @IsOptional()
  @IsString()
  brand?: string;

  @IsOptional()
  @IsString()
  model?: string;

  @Type(() => Number)
  @IsInt()
  @IsPositive()
  quantity!: number;

  @IsIn(['NEW', 'SEMI_NEW', 'USED'])
  condition!: 'NEW' | 'SEMI_NEW' | 'USED';

  @IsString()
  city!: string;

  // Valor que a loja pagou pelo produto — referência de responsabilidade em empréstimos,
  // nunca é cobrado do lojista que empresta (não existe conceito de caução no domínio).
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  costValue!: number;

  @IsOptional()
  @Type(() => Date)
  expirationDate?: Date;

  @IsBoolean()
  acceptsSale!: boolean;

  @ValidateIf((o) => o.acceptsSale)
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  salePrice?: number;

  @IsBoolean()
  acceptsLoan!: boolean;

  // Regra de negócio explícita do produto: empréstimo nunca passa de 30 dias.
  @ValidateIf((o) => o.acceptsLoan)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  maxLoanDays?: number;

  @IsBoolean()
  acceptsTrade!: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  photoUrls?: string[];
}
