import { IsIn, IsOptional } from 'class-validator';

export class QueryOrdersDto {
  // requester: pedidos que eu fiz | owner: pedidos que recebi para meus produtos
  @IsOptional()
  @IsIn(['requester', 'owner'])
  as?: 'requester' | 'owner';

  @IsOptional()
  @IsIn(['LOAN', 'TRADE', 'SALE'])
  type?: 'LOAN' | 'TRADE' | 'SALE';

  @IsOptional()
  @IsIn(['PENDING', 'ACCEPTED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])
  status?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
}
