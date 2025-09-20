import { Controller, Get, Post, Body, Patch, Param, Delete, Query } from '@nestjs/common';
import { BiddersService } from './bidders.service';
import { CreateBidderDto } from './dto/create-bidder.dto';
import { UpdateBidderDto } from './dto/update-bidder.dto';
import { VerifyBidderDto } from './dto/verify-bidder.dto';

@Controller('bidders')
export class BiddersController {
  constructor(private readonly biddersService: BiddersService) {}

@Post('verify-and-join/:sessionId')
async verifyAndJoin(
  @Param('sessionId') sessionId: string,
  @Body() verificationData: VerifyBidderDto,
) {
  return this.biddersService.verifyAndJoin(sessionId, verificationData);
}


  @Get()
  findAll(@Query('sessionId') sessionId: string) {
    return this.biddersService.findAllBySession(sessionId);
  }
}
