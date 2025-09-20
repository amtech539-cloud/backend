import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { CreateSessionDto } from './dto/create-session.dto';
import { UpdateSessionDto } from './dto/update-session.dto';
import { PrismaService } from 'prisma/prisma.service';
import { StartSessionDto } from './dto/start-session.dto';
import { SessionsGateway } from './sessions.gateway';
import { SessionLeaderboardService } from './session-leaderboard.service';
import type { BidCreatedEvent } from '../events/bid.events';
import { BID_EVENTS } from '../events/bid.events';

@Injectable()
export class SessionsService {
  private readonly logger = new Logger(SessionsService.name);
  
  constructor(
    private prisma: PrismaService,
    private sessionsGateway: SessionsGateway,
    private leaderboardService: SessionLeaderboardService,
  ) {}

  async start(dto: StartSessionDto){
    const now = new Date();

    const session = await this.prisma.bidSession.create({
      data: {
        title: dto.title,
        description: dto.description,
        category: dto.category,
        maxBidders: dto.maxBidders,
        basePrice: dto.basePrice,
        timeLimit: dto.timeLimit,
        turnTime: dto.turnTime,
        bidLimitPerUser: dto.bidLimitPerUser,
        status: 'ACTIVE',
        startTime: now, // Set the actual start time when session becomes active
        createdAt: now,
      },
    });

    await this.sessionsGateway.notifySessionStatus(session.id, 'ACTIVE', {
      session,
      startTime: now,
    });

    // PHASE 2: Initialize in-memory state for the new session
    await this.leaderboardService.getSessionLeaderboard(session.id);

    const bidderUrl = `http://localhost:3002/bidder?sessionId=${session.id}`;
    return { ...session, bidderUrl };
  }

  findAll() {
    return this.prisma.bidSession.findMany({
      include: {
        bidders: true,
        bids: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
  }

  async findOne(id: string) {
   const session = await this.prisma.bidSession.findUnique({where: {id}});
   if(!session) throw new NotFoundException('Bid session not found');
  
   return session;
  }

  async getSessionInfo(id: string, bidderId?: string) {
    const session = await this.prisma.bidSession.findUnique({
      where: { id },
      include: {
        bidders: {
          include: { registeredBidder: true }
        },
        bids: {
          include: { bidder: { include: { registeredBidder: true } } },
          orderBy: { timestamp: 'desc' }
        }
      }
    });

    if (!session) throw new NotFoundException('Bid session not found');

    // PHASE 2: Calculate rank using in-memory leaderboard (consistent with leaderboard API)
    let yourRank: number | null = null;
    let yourLowestBid: number | null = null;
    let yourBidHistory: { id: string; amount: number; timestamp: Date }[] = [];
    
    if (bidderId) {
      try {
        const rankings = await this.leaderboardService.getSessionLeaderboard(id);
        const yourRankData = rankings.find(r => r.bidderId === bidderId);
        if (yourRankData) {
          yourRank = yourRankData.rank;
          yourLowestBid = yourRankData.lowestBid;
          yourBidHistory = yourRankData.bidHistory;
        }
      } catch (error) {
        this.logger.error(`Failed to get rank for bidder ${bidderId}:`, error);
      }
    }

    return {
      ...session,
      biddersCount: session.bidders.length,
      bidsCount: session.bids.length,
      latestBid: session.bids[0] || null,
      yourRank, // Phase 2: From in-memory leaderboard
      yourLowestBid, // Phase 2: Your current lowest bid amount
      yourBidHistory // Phase 2: Complete bid history with timestamps
    };
  }

  async end(id: string) {
    const session = await this.prisma.bidSession.findUnique({
      where: { id },
      include: {
        bids: {
          include: { bidder: true },
          orderBy: { amount: 'asc' }
        },
        bidders: true
      }
    });
    
    if(!session) throw new NotFoundException('Bid session not found');
    if(session.status !== 'ACTIVE') throw new BadRequestException('Bid session is not ongoing');

    // Calculate analytics
    const analytics = await this.calculateSessionAnalytics(session);
    
    const updatedSession = await this.prisma.bidSession.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        ...analytics
      }
    });

    // Mark winning bid if exists
    if (analytics.winningBidId) {
      await this.prisma.bid.update({
        where: { id: analytics.winningBidId },
        data: { isWinning: true, rank: 1 }
      });

      // Update ranks for all bids
      await this.updateBidRanks(id);
    }

    // Notify all connected clients about session end
    await this.sessionsGateway.notifySessionStatus(id, 'COMPLETED', {
      endTime: new Date(),
      analytics,
      winningBid: session.bids[0] || null
    });

    // Create document requests for top 10 bidders (lowest bidders in reverse auction)
    try {
      const documentRequests = await this.createDocumentRequestsForWinners(id);
      console.log(`Document verification requests created: ${documentRequests.message}`);
    } catch (error) {
      console.error('Error creating document requests:', error.message);
      // Don't fail the session end if document request creation fails
    }

    return { ...updatedSession, analytics };
  }

  // New method for admin to manually stop session
  async stopSession(id: string, adminNotes?: string) {
    const session = await this.prisma.bidSession.findUnique({
      where: { id },
      include: {
        bids: {
          include: { bidder: true },
          orderBy: { amount: 'asc' }
        },
        bidders: true
      }
    });
    
    if(!session) throw new NotFoundException('Bid session not found');
    if(session.status !== 'ACTIVE') throw new BadRequestException('Bid session is not active');

    // Calculate analytics
    const analytics = await this.calculateSessionAnalytics(session);
    
    const updatedSession = await this.prisma.bidSession.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        ...analytics
      }
    });

    // Mark winning bid if exists
    if (analytics.winningBidId) {
      await this.prisma.bid.update({
        where: { id: analytics.winningBidId },
        data: { isWinning: true, rank: 1 }
      });

      // Update ranks for all bids
      await this.updateBidRanks(id);
    }

    // Notify all connected clients about session stop
    await this.sessionsGateway.notifySessionStatus(id, 'COMPLETED', {
      endTime: new Date(),
      stoppedByAdmin: true,
      adminNotes: adminNotes,
      analytics,
      winningBid: session.bids[0] || null
    });

    // Create document requests for top 10 bidders (lowest bidders in reverse auction)
    try {
      const documentRequests = await this.createDocumentRequestsForWinners(id);
      console.log(`Document verification requests created: ${documentRequests.message}`);
    } catch (error) {
      console.error('Error creating document requests:', error.message);
      // Don't fail the session stop if document request creation fails
    }

    return { 
      ...updatedSession, 
      analytics,
      message: 'Session stopped successfully'
    };
  }

  // Helper method to calculate session analytics
  private async calculateSessionAnalytics(session: any) {
    const bids = session.bids || [];
    const bidders = session.bidders || [];

    if (bids.length === 0) {
      return {
        totalBids: 0,
        totalBidders: bidders.length,
        lowestBid: null,
        highestBid: null,
        averageBid: null,
        winningBidId: null
      };
    }

    const bidAmounts = bids.map(bid => bid.amount);
    const lowestBid = Math.min(...bidAmounts);
    const highestBid = Math.max(...bidAmounts);
    const averageBid = bidAmounts.reduce((sum, amount) => sum + amount, 0) / bids.length;
    
    // Find winning bid (lowest amount)
    const winningBid = bids.find(bid => bid.amount === lowestBid);

    return {
      totalBids: bids.length,
      totalBidders: bidders.length,
      lowestBid,
      highestBid,
      averageBid: parseFloat(averageBid.toFixed(2)),
      winningBidId: winningBid?.id || null
    };
  }

  // Helper method to update bid rankings
  private async updateBidRanks(sessionId: string) {
    const bids = await this.prisma.bid.findMany({
      where: { sessionId },
      orderBy: { amount: 'asc' }
    });

    for (let i = 0; i < bids.length; i++) {
      await this.prisma.bid.update({
        where: { id: bids[i].id },
        data: { rank: i + 1 }
      });
    }
  }

  // Method to create document requests for winning bidders (lowest 10 in reverse auction)
  private async createDocumentRequestsForWinners(sessionId: string) {
    const session = await this.prisma.bidSession.findUnique({
      where: { id: sessionId },
      include: {
        bids: {
          include: {
            bidder: {
              include: {
                registeredBidder: true,
              },
            },
          },
          orderBy: { amount: 'asc' }, // Lowest bids first (reverse auction)
        },
      },
    });

    if (!session || session.status !== 'COMPLETED') {
      throw new BadRequestException('Session is not completed');
    }

    // Get unique bidders sorted by their lowest bid
    const bidderMap = new Map();
    session.bids.forEach(bid => {
      if (bid.bidder.registeredBidderId) {
        const bidderId = bid.bidder.registeredBidderId;
        if (!bidderMap.has(bidderId) || bidderMap.get(bidderId).amount > bid.amount) {
          bidderMap.set(bidderId, {
            registeredBidderId: bidderId,
            lowestBidAmount: bid.amount,
            bidder: bid.bidder,
          });
        }
      } else {
        // Create registered bidder for unregistered bidders
        console.log(`Creating registered bidder for: ${bid.bidder.email}`);
        // We'll handle this in the next iteration
      }
    });

    // Get top bidders (maximum 10, but could be less)
    const topBidders = Array.from(bidderMap.values())
      .sort((a, b) => a.lowestBidAmount - b.lowestBidAmount)
      .slice(0, 10);

    if (topBidders.length === 0) {
      return { message: 'No eligible bidders found for document verification' };
    }

    // Create document requests
    const deadline = new Date();
    deadline.setDate(deadline.getDate() + 7); // 7 days to upload documents

    const documentRequests: any[] = [];
    for (let i = 0; i < topBidders.length; i++) {
      const bidder = topBidders[i];
      
      // Check if bidder is already verified
      const registeredBidder = await this.prisma.registeredBidder.findUnique({
        where: { id: bidder.registeredBidderId },
      });

      // Only create request if bidder is not already verified
      if (!registeredBidder?.verified) {
        const request = await this.prisma.documentRequest.create({
          data: {
            sessionId,
            registeredBidderId: bidder.registeredBidderId,
            rank: i + 1,
            lowestBidAmount: bidder.lowestBidAmount,
            deadline,
          },
        });
        documentRequests.push(request);
      }
    }

    // Update session to mark document verification as required
    await this.prisma.bidSession.update({
      where: { id: sessionId },
      data: { documentVerificationRequired: true },
    });

    return {
      message: `Document requests created for ${documentRequests.length} out of ${topBidders.length} top bidders`,
      totalTopBidders: topBidders.length,
      requests: documentRequests,
    };
  }

  // Get detailed session analytics
  async getSessionAnalytics(id: string) {
    const session = await this.prisma.bidSession.findUnique({
      where: { id },
      include: {
        bidders: {
          include: {
            bids: {
              orderBy: { timestamp: 'desc' }
            }
          }
        },
        bids: {
          include: {
            bidder: true
          },
          orderBy: { amount: 'asc' }
        }
      }
    });

    if (!session) throw new NotFoundException('Bid session not found');

    return {
      sessionDetails: {
        id: session.id,
        title: session.title,
        description: session.description,
        category: session.category,
        startTime: session.startTime,
        status: session.status,
      },
      analytics: {
        totalBids: session.totalBids,
        totalBidders: session.totalBidders,
        lowestBid: session.lowestBid,
        highestBid: session.highestBid,
        averageBid: session.averageBid,
        winningBidId: session.winningBidId
      },
      bidders: session.bidders.map(bidder => ({
        id: bidder.id,
        name: bidder.name,
        email: bidder.email,
        phone: bidder.phone,
        companyName: bidder.companyName,
        joinedAt: bidder.joinedAt,
        totalBids: bidder.totalBids,
        lastBidAt: bidder.lastBidAt
      })),
      bids: session.bids.map(bid => ({
        id: bid.id,
        amount: bid.amount,
        proposal: bid.proposal,
        timestamp: bid.timestamp,
        isWinning: bid.isWinning,
        rank: bid.rank,
        bidderName: bid.bidder.name,
        bidderCompany: bid.bidder.companyName
      }))
    };
  }

  update(id: number, updateSessionDto: UpdateSessionDto) {
    return `This action updates a #${id} session`;
  }

  remove(id: number) {
    return `This action removes a #${id} session`;
  }

  async calculateAndSendRanks(sessionId: string, sessionsGateway: any) {
    // PHASE 2: Get rankings from in-memory data (instant calculation!)
    const rankings = await this.leaderboardService.getSessionLeaderboard(sessionId);

    // Send rank to each bidder via WebSocket
    rankings.forEach((ranking) => {
      sessionsGateway.sendRankUpdate(ranking.bidderId, ranking.rank, sessionId);
    });
  }

  /**
   * PHASE 2: Event listener for bid creation - now just for logging/analytics
   */
  @OnEvent(BID_EVENTS.BID_CREATED)
  async handleBidCreated(event: BidCreatedEvent) {
    this.logger.debug(`Bid created: ${event.bidAmount} by bidder ${event.bidderId} in session ${event.sessionId}`);
    // Rank calculation is now handled directly in BidsService after memory update
  }

  /**
   * Get optimized leaderboard using in-memory cache
   */
  async getLeaderboard(sessionId: string) {
    const rankings = await this.leaderboardService.getSessionLeaderboard(sessionId);
    
    return {
      sessionId,
      rankings,
      lastUpdated: new Date().toISOString(),
      totalBidders: rankings.length,
    };
  }

  /**
   * PHASE 2: Get comprehensive admin dashboard data
   * This is an optimized endpoint for admin dashboard (parallel to existing endpoints)
   */
  async getAdminDashboardData(sessionId: string) {
    const session = await this.prisma.bidSession.findUnique({
      where: { id: sessionId },
      include: {
        bidders: { include: { registeredBidder: true } },
        bids: { 
          include: { bidder: true }, 
          orderBy: { timestamp: 'desc' },
          take: 20 // More recent activity for admin
        }
      }
    });

    if (!session) throw new NotFoundException('Session not found');

    // Get leaderboard with bid history using existing Phase 2 system
    const leaderboard = await this.leaderboardService.getSessionLeaderboard(sessionId);

    // Calculate comprehensive stats
    const sessionStats = {
      totalBids: session.bids.length,
      totalBidders: session.bidders.length,
      activeBidders: 0, // Will be updated by gateway
      averageBidAmount: session.bids.length > 0 ? 
        session.bids.reduce((sum, bid) => sum + bid.amount, 0) / session.bids.length : 0,
      lowestBid: session.bids.length > 0 ? Math.min(...session.bids.map(b => b.amount)) : null,
      highestBid: session.bids.length > 0 ? Math.max(...session.bids.map(b => b.amount)) : null,
      lastBidTime: session.bids.length > 0 ? session.bids[0].timestamp : null,
      sessionDuration: session.createdAt ? Date.now() - session.createdAt.getTime() : 0,
      bidsPerMinute: session.bids.length > 0 && session.createdAt ? 
        (session.bids.length / ((Date.now() - session.createdAt.getTime()) / 60000)) : 0
    };

    // Enhanced leaderboard for admin with additional insights
    const adminLeaderboard = leaderboard.map(entry => ({
      rank: entry.rank,
      bidderId: entry.bidderId,
      bidderName: entry.bidderName,
      lowestBid: entry.lowestBid,
      totalBids: entry.totalBids,
      lastBidTime: entry.bidHistory.length > 0 ? entry.bidHistory[0].timestamp : null,
      bidHistory: entry.bidHistory,
      // Additional admin insights
      averageBidAmount: entry.bidHistory.length > 0 ? 
        entry.bidHistory.reduce((sum, bid) => sum + bid.amount, 0) / entry.bidHistory.length : 0,
      bidFrequency: entry.bidHistory.length > 1 ? 
        entry.bidHistory.length / ((entry.bidHistory[0].timestamp.getTime() - 
        entry.bidHistory[entry.bidHistory.length - 1].timestamp.getTime()) / 60000) : 0,
      isActive: entry.bidHistory.length > 0 ? 
        (Date.now() - entry.bidHistory[0].timestamp.getTime()) < 300000 : false // Active in last 5 minutes
    }));

    // Detailed activity feed for admin
    const recentActivity = session.bids.map(bid => ({
      id: bid.id,
      type: 'bid_placed' as const,
      bidderId: bid.bidderId,
      bidderName: bid.bidder.name,
      amount: bid.amount,
      timestamp: bid.timestamp,
      message: `${bid.bidder.name} placed bid of ₹${bid.amount}`,
      // Additional admin context
      timeSinceLastBid: 0, // Will be calculated
      rankChange: 0 // Will be calculated if needed
    }));

    // Calculate time since last bid for each activity
    for (let i = 0; i < recentActivity.length - 1; i++) {
      const current = recentActivity[i];
      const next = recentActivity[i + 1];
      current.timeSinceLastBid = current.timestamp.getTime() - next.timestamp.getTime();
    }

    return {
      sessionInfo: {
        id: session.id,
        title: session.title,
        description: session.description || undefined,
        status: session.status,
        startTime: session.createdAt,
        endTime: undefined,
        maxParticipants: undefined,
        currentParticipants: session.bidders.length,
        category: session.category || undefined,
        basePrice: session.basePrice || undefined
      },
      leaderboard: adminLeaderboard,
      sessionStats,
      recentActivity,
      lastUpdated: new Date().toISOString()
    };
  }
}
