import { BadRequestException, Injectable, NotFoundException, Inject, forwardRef } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CreateBidDto } from './dto/create-bid.dto';
import { UpdateBidDto } from './dto/update-bid.dto';
import { PrismaService } from 'prisma/prisma.service';
import { SessionsGateway } from '../sessions/sessions.gateway';
import type { AdminDashboardData } from '../sessions/sessions.gateway';
import { SessionsService } from '../sessions/sessions.service'; // Keep for backward compatibility
import { SessionLeaderboardService } from '../sessions/session-leaderboard.service';
import type { BidCreatedEvent } from '../events/bid.events';
import { BID_EVENTS } from '../events/bid.events';

@Injectable()
export class BidsService {
 constructor(
   private prisma: PrismaService,
   private eventEmitter: EventEmitter2,
   @Inject(forwardRef(() => SessionsGateway))
   private sessionsGateway: SessionsGateway,
   @Inject(forwardRef(() => SessionsService)) // Keep for backward compatibility
   private sessionsService: SessionsService,
   private leaderboardService: SessionLeaderboardService, // Phase 2: Direct memory updates
 ) {}

async create(dto: CreateBidDto) {
  const session = await this.prisma.bidSession.findUnique({
    where: { id: dto.sessionId },
    include: { bids: true }
  });
  
  if (!session) throw new NotFoundException('Session not found');
  if (session.status !== 'ACTIVE') throw new BadRequestException('Bid session is not ongoing');

  const bidder = await this.prisma.bidder.findUnique({ where: { id: dto.bidderId } });
  if (!bidder || bidder.sessionId !== dto.sessionId) {
    throw new BadRequestException('Bidder not found in this session');
  }

  // Check bid limits if configured
  if (session.bidLimitPerUser) {
    const bidCount = await this.prisma.bid.count({
      where: { bidderId: dto.bidderId, sessionId: dto.sessionId }
    });
    if (bidCount >= session.bidLimitPerUser) {
      throw new BadRequestException('Bidder has reached maximum bid limit');
    }
  }

  // Validate bid amount for reverse auction (bidders should bid below max price)
  if (session.maxPrice && dto.amount > session.maxPrice) {
    throw new BadRequestException(`Bid amount cannot exceed ${session.maxPrice}`);
  }

  // Create the new bid
  const newBid = await this.prisma.bid.create({
    data: {
      amount: dto.amount,
      proposal: dto.proposal,
      bidderId: dto.bidderId,
      sessionId: dto.sessionId
    },
    include: {
      bidder: {
        select: {
          name: true,
          companyName: true
        }
      }
    }
  });

  // PHASE 2: Immediately update in-memory state (before any other operations)
  this.leaderboardService.addBidToMemory(dto.sessionId, {
    id: newBid.id,
    bidderId: dto.bidderId,
    bidderName: newBid.bidder.name,
    amount: dto.amount
  });

  // Update bidder's last bid time and total bids
  await this.prisma.bidder.update({
    where: { id: dto.bidderId },
    data: {
      lastBidAt: new Date(),
      totalBids: {
        increment: 1
      }
    }
  });

  // Update session's analytics - get all bids for proper calculation
  const allBids = await this.prisma.bid.findMany({
    where: { sessionId: dto.sessionId },
    select: { amount: true }
  });

  // Calculate analytics including the new bid
  const bidAmounts = allBids.map(bid => bid.amount);
  const totalBidsCount = bidAmounts.length;
  const lowestBid = Math.min(...bidAmounts);
  const highestBid = Math.max(...bidAmounts);
  const averageBid = bidAmounts.reduce((sum, amount) => sum + amount, 0) / totalBidsCount;

  // Update session analytics in database
  await this.prisma.bidSession.update({
    where: { id: dto.sessionId },
    data: {
      totalBids: totalBidsCount,
      lowestBid: lowestBid,
      highestBid: highestBid,
      averageBid: Math.round(averageBid * 100) / 100 // Round to 2 decimal places
    }
  });

  // Notify all connected clients about the new bid
  await this.sessionsGateway.notifyNewBid(dto.sessionId, {
    ...newBid,
    bidderName: newBid.bidder.name,
    bidderCompany: newBid.bidder.companyName
  });

  // PHASE 2: Memory already updated, now trigger rank calculation and WebSocket updates
  await this.sessionsService.calculateAndSendRanks(dto.sessionId, this.sessionsGateway);
  
  // PHASE 2: Fan-Out Architecture - Send admin dashboard update parallel to bidder updates
  await this.sendAdminDashboardUpdate(dto.sessionId, newBid);
  
  // Emit event for analytics/logging purposes
  const bidCreatedEvent: BidCreatedEvent = {
    sessionId: dto.sessionId,
    bidderId: dto.bidderId,
    bidAmount: dto.amount,
    bidId: newBid.id,
    timestamp: new Date(),
  };
  this.eventEmitter.emit(BID_EVENTS.BID_CREATED, bidCreatedEvent);

  return newBid;
}

  /**
   * PHASE 2: Fan-Out Architecture - Send comprehensive admin dashboard update
   * This runs parallel to existing bidder notifications without affecting them
   */
  private async sendAdminDashboardUpdate(sessionId: string, newBid: any) {
    try {
      // Get comprehensive admin dashboard data using existing services
      const leaderboard = await this.leaderboardService.getSessionLeaderboard(sessionId);
      
      // Get session stats from database
      const session = await this.prisma.bidSession.findUnique({
        where: { id: sessionId },
        include: {
          bidders: { include: { registeredBidder: true } },
          bids: { 
            include: { bidder: true }, 
            orderBy: { timestamp: 'desc' },
            take: 10 // Latest 10 bids for activity feed
          }
        }
      });

      if (!session) return;

      // Calculate real-time stats
      const sessionStats = {
        totalBids: session.bids.length,
        totalBidders: session.bidders.length,
        activeBidders: 0, // Will be populated from gateway's active tracking
        averageBidAmount: session.bids.length > 0 ? 
          session.bids.reduce((sum, bid) => sum + bid.amount, 0) / session.bids.length : 0,
        lowestBid: session.bids.length > 0 ? Math.min(...session.bids.map(b => b.amount)) : null,
        highestBid: session.bids.length > 0 ? Math.max(...session.bids.map(b => b.amount)) : null,
        lastBidTime: session.bids.length > 0 ? session.bids[0].timestamp : null
      };

      // Convert leaderboard to admin format with bid history
      const adminLeaderboard = leaderboard.map(entry => ({
        rank: entry.rank,
        bidderId: entry.bidderId,
        bidderName: entry.bidderName,
        lowestBid: entry.lowestBid,
        totalBids: entry.totalBids,
        lastBidTime: entry.bidHistory.length > 0 ? entry.bidHistory[0].timestamp : null,
        bidHistory: entry.bidHistory
      }));

      // Create activity feed from recent bids
      const recentActivity = session.bids.map(bid => ({
        id: bid.id,
        type: 'bid_placed' as const,
        bidderId: bid.bidderId,
        bidderName: bid.bidder.name,
        amount: bid.amount,
        timestamp: bid.timestamp,
        message: `${bid.bidder.name} placed bid of ₹${bid.amount}`
      }));

      // Comprehensive admin dashboard data
      const adminDashboardData = {
        sessionInfo: {
          id: session.id,
          title: session.title,
          description: session.description || undefined,
          status: session.status,
          startTime: session.createdAt,
          endTime: undefined,
          maxParticipants: undefined,
          currentParticipants: session.bidders.length
        },
        leaderboard: adminLeaderboard,
        sessionStats,
        recentActivity
      };

      // Send to admin dashboard via WebSocket (parallel to bidder updates)
      await this.sessionsGateway.sendAdminDashboardUpdate(sessionId, adminDashboardData);
      
      // Also send specific activity item for the new bid
      const newBidActivity = {
        id: newBid.id,
        type: 'bid_placed' as const,
        bidderId: newBid.bidderId,
        bidderName: newBid.bidder.name,
        amount: newBid.amount,
        timestamp: newBid.timestamp,
        message: `${newBid.bidder.name} placed bid of ₹${newBid.amount}`
      };
      
      await this.sessionsGateway.sendAdminActivityFeed(sessionId, newBidActivity);
      
    } catch (error) {
      // Don't let admin dashboard errors affect bidding functionality
      console.error('Error sending admin dashboard update:', error);
    }
  }

  findAll(sessionId: string) {
    return this.prisma.bid.findMany({where: {sessionId}, orderBy: {timestamp: 'desc'}});
  }

  findOne(id: string) {
    return this.prisma.bid.findUnique({where: {id}});
  }

  update(id: string, updateBidDto: UpdateBidDto) {
    return this.prisma.bid.update({where: {id}, data: updateBidDto});
  }

  remove(id: string) {
    return this.prisma.bid.delete({where: {id}});
  }
}
