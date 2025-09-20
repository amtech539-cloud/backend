import { Module } from '@nestjs/common';
import { BiddersService } from './bidders.service';
import { BiddersController } from './bidders.controller';

@Module({
  controllers: [BiddersController],
  providers: [BiddersService],
})
export class BiddersModule {}
