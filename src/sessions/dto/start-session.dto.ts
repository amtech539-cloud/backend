import { IsInt, IsNumber, IsOptional, IsString, Min } from "class-validator";

export class StartSessionDto {
    @IsString() 
    title: string;
    
    @IsOptional() 
    @IsString() 
    description?: string;
    
    @IsOptional() 
    @IsString() 
    category?: string;
    
    @IsOptional() 
    @IsInt() 
    @Min(1) 
    maxBidders?: number;
    
    @IsOptional() 
    @IsNumber() 
    @Min(0) 
    basePrice?: number;
    
    @IsOptional() 
    @IsInt() 
    @Min(1) 
    timeLimit?: number;  // Bid time in minutes
    
    @IsOptional() 
    @IsInt() 
    @Min(1) 
    turnTime?: number;   // Bidder turn time in seconds
    
    @IsOptional() 
    @IsInt() 
    @Min(1) 
    bidLimitPerUser?: number;  // Maximum bids per user
}