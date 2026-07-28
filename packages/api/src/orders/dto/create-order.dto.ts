import { IsIn, IsInt, IsOptional, IsString, Max, Min, ValidateIf } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateOrderDto {
  @IsIn(['LOAN', 'TRADE', 'SALE'])
  type!: 'LOAN' | 'TRADE' | 'SALE';

  @IsString()
  productId!: string;

  // ---- específico de LOAN ----
  @ValidateIf((o) => o.type === 'LOAN')
  @Type(() => Date)
  pickupDate?: Date;

  @ValidateIf((o) => o.type === 'LOAN')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30) // regra de negócio: empréstimo nunca passa de 30 dias, validado de novo no service contra o produto
  loanDays?: number;

  // ---- específico de TRADE ----
  @ValidateIf((o) => o.type === 'TRADE')
  @IsString()
  offeredProductId?: string;

  // ---- específico de SALE ----
  @ValidateIf((o) => o.type === 'SALE')
  @IsOptional()
  @Type(() => Number)
  agreedPrice?: number;
}
