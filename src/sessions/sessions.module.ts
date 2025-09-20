import { Module, forwardRef } from '@nestjs/common';
import { SessionsService } from './sessions.service';
import { SessionsController } from './sessions.controller';
import { SessionsGateway } from './sessions.gateway';
import { SessionLeaderboardService } from './session-leaderboard.service';
import { BidManagementController } from './bid-management.controller';
import { BidManagementService } from './bid-management.service';
import { BidsModule } from '../bids/bids.module'; // If you need circular reference

@Module({
  imports: [
    // Add forwardRef if you have circular dependency with BidsModule
    // forwardRef(() => BidsModule),
  ],
  controllers: [SessionsController, BidManagementController],
  providers: [SessionsService, SessionsGateway, SessionLeaderboardService, BidManagementService],
  exports: [SessionsService, SessionsGateway, SessionLeaderboardService, BidManagementService], // Export all services
})
export class SessionsModule {}
