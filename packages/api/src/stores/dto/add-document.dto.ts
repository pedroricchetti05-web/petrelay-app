import { IsIn, IsString } from 'class-validator';

export class AddStoreDocumentDto {
  @IsIn(['OWNER_ID', 'SOCIAL_CONTRACT', 'CONTROLLED_PRODUCTS_AUTH'])
  type!: 'OWNER_ID' | 'SOCIAL_CONTRACT' | 'CONTROLLED_PRODUCTS_AUTH';

  @IsString()
  fileUrl!: string;
}
