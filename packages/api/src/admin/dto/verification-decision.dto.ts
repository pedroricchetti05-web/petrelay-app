import { IsIn, IsOptional, IsString } from 'class-validator';

export class VerificationDecisionDto {
  @IsIn(['VERIFIED', 'REJECTED'])
  decision: 'VERIFIED' | 'REJECTED';

  @IsOptional()
  @IsString()
  note?: string;
}
