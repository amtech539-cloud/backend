import { IsEnum, IsOptional, IsString } from 'class-validator';
import { VerificationStatus } from '@prisma/client';

export class VerifyDocumentDto {
  @IsEnum(VerificationStatus)
  verificationStatus: VerificationStatus;

  @IsOptional()
  @IsString()
  adminNotes?: string;
}
