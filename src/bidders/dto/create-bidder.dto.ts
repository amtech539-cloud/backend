import { IsNotEmpty, IsString, IsEmail, IsOptional, IsUUID } from "class-validator";

export class CreateBidderDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @IsString()
  phone: string;

  @IsNotEmpty()
  @IsUUID()
  sessionId: string;
}
