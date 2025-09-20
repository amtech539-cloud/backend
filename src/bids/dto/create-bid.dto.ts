import { IsString, IsNumber, IsOptional, IsUUID, Min } from 'class-validator';

export class CreateBidDto {
   @IsUUID() 
   sessionId: string;

   @IsUUID() 
   bidderId: string;

   @IsNumber() 
   @Min(0) 
   amount: number;

   @IsOptional()
   @IsString()
   proposal?: string;
}