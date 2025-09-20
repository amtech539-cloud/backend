import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';

export interface BidderRankEntry {
  bidderId: string;
  bidderName: string;
  lowestBid: number;
  rank: number;
  totalBids: number;
  bidHistory: {
    id: string;
    amount: number;
    timestamp: Date;
  }[];
}

export interface SessionLeaderboard {
  sessionId: string;
  rankings: BidderRankEntry[];
  lastUpdated: Date;
}

// Phase 2: In-Memory Bid Tracking
export interface InMemoryBid {
  id: string;
  bidderId: string;
  bidderName: string;
  amount: number;
  timestamp: Date;
}

export interface SessionBidState {
  sessionId: string;
  bidders: Map<string, { id: string; name: string; bids: InMemoryBid[] }>;
  allBids: InMemoryBid[];
  lastUpdated: Date;
}

@Injectable()
export class SessionLeaderboardService {
  private readonly logger = new Logger(SessionLeaderboardService.name);
  private leaderboards = new Map<string, SessionLeaderboard>();
  
  // Phase 2: In-Memory Bid State for Real-Time Performance
  private sessionBidStates = new Map<string, SessionBidState>();
  
  // Phase 1: Throttle debug logging to reduce console spam
  private lastLogTime: number = 0;

  constructor(private prisma: PrismaService) {}

  /**
   * PHASE 2: Get leaderboard using in-memory data for instant results
   */
  async getSessionLeaderboard(sessionId: string): Promise<BidderRankEntry[]> {
    // Try to get from in-memory state first (Phase 2)
    let bidState = this.sessionBidStates.get(sessionId);
    
    if (!bidState) {
      // Initialize session state from database if not in memory
      bidState = await this.initializeSessionState(sessionId);
    }

    // Calculate rankings from in-memory data (instant!)
    const rankings = this.calculateRankingsFromMemory(bidState);
    
    // Cache the calculated rankings
    this.leaderboards.set(sessionId, {
      sessionId,
      rankings,
      lastUpdated: new Date(),
    });

    // Phase 1: Reduce log spam - only log every 10th request
    const now = Date.now();
    if (!this.lastLogTime || now - this.lastLogTime > 10000) { // Log every 10 seconds max
      this.logger.debug(`Returning in-memory leaderboard for session ${sessionId} with ${rankings.length} bidders`);
      this.lastLogTime = now;
    }
    return rankings;
  }

  /**
   * Calculate fresh rankings from database (private method)
   */
  private async calculateSessionRankings(sessionId: string): Promise<BidderRankEntry[]> {
    const biddersWithBids = await this.prisma.bidder.findMany({
      where: {
        sessionId: sessionId,
      },
      include: {
        bids: {
          orderBy: {
            amount: 'asc',
          },
        },
      },
    });

    const rankings: BidderRankEntry[] = biddersWithBids
      .map((bidder) => {
        // Create bid history sorted by timestamp (most recent first)
        const bidHistory = bidder.bids
          .map(bid => ({
            id: bid.id,
            amount: bid.amount,
            timestamp: bid.timestamp
          }))
          .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

        return {
          bidderId: bidder.id,
          bidderName: bidder.name,
          lowestBid: bidder.bids.length > 0 ? bidder.bids[0].amount : Infinity,
          totalBids: bidder.bids.length,
          rank: 0, // Will be set below
          bidHistory
        };
      })
      .filter((entry) => entry.lowestBid !== Infinity) // Only include bidders who have placed bids
      .sort((a, b) => {
        // Primary sort: lowest bid amount
        if (a.lowestBid !== b.lowestBid) {
          return a.lowestBid - b.lowestBid;
        }
        // Secondary sort: fewer total bids (tie-breaker)
        return a.totalBids - b.totalBids;
      });

    // Assign ranks
    rankings.forEach((entry, index) => {
      entry.rank = index + 1;
    });

    return rankings;
  }

  /**
   * Invalidate cache for a specific session (forces recalculation on next request)
   */
  invalidateSession(sessionId: string): void {
    this.logger.debug(`Invalidating cache for session ${sessionId}`);
    this.leaderboards.delete(sessionId);
  }

  /**
   * Clear all cached leaderboards
   */
  clearAllCache(): void {
    this.logger.debug('Clearing all leaderboard cache');
    this.leaderboards.clear();
  }

  /**
   * Get cache statistics for monitoring
   */
  getCacheStats() {
    return {
      cachedSessions: this.leaderboards.size,
      sessions: Array.from(this.leaderboards.keys()),
      lastUpdated: Array.from(this.leaderboards.values()).map(lb => ({
        sessionId: lb.sessionId,
        lastUpdated: lb.lastUpdated,
        rankingsCount: lb.rankings.length
      }))
    };
  }

  /**
   * PHASE 2: Initialize session state from database (one-time load)
   */
  private async initializeSessionState(sessionId: string): Promise<SessionBidState> {
    this.logger.debug(`Initializing session state for ${sessionId} from database`);
    
    const biddersWithBids = await this.prisma.bidder.findMany({
      where: { sessionId },
      include: {
        bids: {
          orderBy: { timestamp: 'asc' }
        }
      }
    });

    const bidders = new Map<string, { id: string; name: string; bids: InMemoryBid[] }>();
    const allBids: InMemoryBid[] = [];

    // Load existing data into memory
    biddersWithBids.forEach(bidder => {
      const bidderBids: InMemoryBid[] = bidder.bids.map(bid => ({
        id: bid.id,
        bidderId: bid.bidderId,
        bidderName: bidder.name,
        amount: bid.amount,
        timestamp: bid.timestamp
      }));

      bidders.set(bidder.id, {
        id: bidder.id,
        name: bidder.name,
        bids: bidderBids
      });

      allBids.push(...bidderBids);
    });

    const sessionState: SessionBidState = {
      sessionId,
      bidders,
      allBids,
      lastUpdated: new Date()
    };

    this.sessionBidStates.set(sessionId, sessionState);
    this.logger.debug(`Loaded ${bidders.size} bidders with ${allBids.length} total bids into memory`);
    
    return sessionState;
  }

  /**
   * PHASE 2: Calculate rankings from in-memory data (instant!)
   */
  private calculateRankingsFromMemory(sessionState: SessionBidState): BidderRankEntry[] {
    const rankings: BidderRankEntry[] = [];

    // Process each bidder's data from memory
    sessionState.bidders.forEach((bidderData) => {
      if (bidderData.bids.length === 0) return; // Skip bidders with no bids

      // Find lowest bid for this bidder
      const lowestBid = Math.min(...bidderData.bids.map(bid => bid.amount));
      
      // Sort bid history by timestamp (most recent first)
      const sortedBidHistory = bidderData.bids
        .map(bid => ({
          id: bid.id,
          amount: bid.amount,
          timestamp: bid.timestamp
        }))
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
      
      rankings.push({
        bidderId: bidderData.id,
        bidderName: bidderData.name,
        lowestBid,
        totalBids: bidderData.bids.length,
        rank: 0, // Will be assigned below
        bidHistory: sortedBidHistory
      });
    });

    // Sort by lowest bid (ascending for reverse auction)
    rankings.sort((a, b) => {
      if (a.lowestBid !== b.lowestBid) {
        return a.lowestBid - b.lowestBid;
      }
      // Tie-breaker: fewer total bids wins
      return a.totalBids - b.totalBids;
    });

    // Assign ranks
    rankings.forEach((entry, index) => {
      entry.rank = index + 1;
    });

    return rankings;
  }

  /**
   * PHASE 2: Add bid to in-memory state immediately (before database)
   */
  addBidToMemory(sessionId: string, bidData: { 
    id: string; 
    bidderId: string; 
    bidderName: string; 
    amount: number; 
  }): void {
    let sessionState = this.sessionBidStates.get(sessionId);
    
    if (!sessionState) {
      // Create new session state if doesn't exist
      sessionState = {
        sessionId,
        bidders: new Map(),
        allBids: [],
        lastUpdated: new Date()
      };
      this.sessionBidStates.set(sessionId, sessionState);
    }

    // Get or create bidder in memory
    if (!sessionState.bidders.has(bidData.bidderId)) {
      sessionState.bidders.set(bidData.bidderId, {
        id: bidData.bidderId,
        name: bidData.bidderName,
        bids: []
      });
    }

    const newBid: InMemoryBid = {
      id: bidData.id,
      bidderId: bidData.bidderId,
      bidderName: bidData.bidderName,
      amount: bidData.amount,
      timestamp: new Date()
    };

    // Add bid to bidder's bids and to all bids
    sessionState.bidders.get(bidData.bidderId)!.bids.push(newBid);
    sessionState.allBids.push(newBid);
    sessionState.lastUpdated = new Date();

    // Invalidate cached leaderboard so it gets recalculated from fresh memory
    this.leaderboards.delete(sessionId);
    
    this.logger.debug(`Added bid ${bidData.amount} for bidder ${bidData.bidderName} to memory`);
  }

  /**
   * PHASE 2: Add bidder to in-memory state when they join session
   */
  addBidderToMemory(sessionId: string, bidderId: string, bidderName: string): void {
    let sessionState = this.sessionBidStates.get(sessionId);
    
    if (!sessionState) {
      // Create new session state if doesn't exist
      sessionState = {
        sessionId,
        bidders: new Map(),
        allBids: [],
        lastUpdated: new Date()
      };
      this.sessionBidStates.set(sessionId, sessionState);
    }

    // Add bidder if not already exists
    if (!sessionState.bidders.has(bidderId)) {
      sessionState.bidders.set(bidderId, {
        id: bidderId,
        name: bidderName,
        bids: []
      });
      
      this.logger.debug(`Added bidder ${bidderName} to session ${sessionId} memory`);
    }
  }

  /**
   * Event listener for bid creation - Phase 2: No cache invalidation, just log
   */
  @OnEvent('bid.created')
  handleBidCreated(payload: { sessionId: string; bidderId: string; bidAmount: number }) {
    this.logger.debug(`Phase 2: Bid created event for session ${payload.sessionId}, memory already updated`);
    // No action needed - memory was updated immediately in BidsService
  }
}