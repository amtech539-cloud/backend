import { Injectable } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { SessionStatus, VerificationStatus } from '@prisma/client';

export interface SessionAnalytics {
  sessionDetails: {
    id: string;
    title: string;
    description: string;
    category: string;
    startTime: Date;
    status: SessionStatus;
    totalBids: number;
    totalBidders: number;
    lowestBid: number;
    highestBid: number;
    averageBid: number;
    basePrice?: number;
    savings?: number;
    savingsPercent?: number;
    duration?: string;
    documentVerificationRequired: boolean;
  };
  
  topBidders: Array<{
    rank: number;
    bidderName: string;
    bidderEmail: string;
    bidderCompany: string;
    lowestBid: number;
    totalBids: number;
    isWinning: boolean;
    documentStatus: string;
  }>;
  
  consistentBidders: Array<{
    bidderName: string;
    bidderEmail: string;
    bidderCompany: string;
    totalBids: number;
    bidFrequency: number; // Bids per minute
    averageBid: number;
    bidRange: {
      lowest: number;
      highest: number;
    };
  }>;
  
  biddingTimeline: Array<{
    timestamp: Date;
    bidAmount: number;
    bidderName: string;
    rank: number;
  }>;
  
  chartData: {
    bidAmountsOverTime: Array<{
      timestamp: string;
      amount: number;
      bidderName: string;
    }>;
    
    bidderParticipation: Array<{
      bidderName: string;
      totalBids: number;
      percentage: number;
    }>;
    
    bidDistribution: Array<{
      range: string;
      count: number;
      percentage: number;
    }>;
    
    hourlyBiddingActivity: Array<{
      hour: string;
      bidCount: number;
    }>;
  };
  
  competitiveMetrics: {
    competitiveness: number; // How competitive the bidding was (0-100)
    priceReduction: number; // Percentage reduction from base price
    participationRate: number; // Percentage of joined bidders who actually bid
    winningMargin: number; // Difference between 1st and 2nd lowest bid
  };
}

export interface OverallAnalytics {
  totalSessions: number;
  activeSessions: number;
  completedSessions: number;
  totalBids: number;
  totalBidders: number;
  totalDocumentRequests: number;
  verifiedBidders: number;
  totalSavings: number;
  averageSavings: number;
  successRate: number;
  
  averageSessionDuration: number; // in minutes
  averageBidsPerSession: number;
  averageBiddersPerSession: number;
  
  topPerformers: Array<{
    bidderName: string;
    bidderEmail: string;
    totalSessions: number;
    totalBids: number;
    winRate: number; // Percentage of sessions won
    averageBid: number;
    totalWinnings: number;
  }>;
  
  sessionTrends: {
    last7Days: Array<{
      date: string;
      sessionsCreated: number;
      sessionsCompleted: number;
      totalBids: number;
    }>;
    
    monthlyTrends: Array<{
      month: string;
      sessions: number;
      bids: number;
      bidders: number;
      averageValue: number;
      savings: number;
    }>;
  };
  
  categoryAnalytics: Array<{
    category: string;
    sessionCount: number;
    averageValue: number;
    totalBids: number;
    competitiveness: number;
    totalSavings: number;
  }>;
}

export interface CompletedSessionsAnalytics {
  sessions: Array<{
    id: string;
    title: string;
    category: string;
    basePrice: number;
    finalPrice: number;
    savings: number;
    savingsPercent: number;
    bidders: number;
    totalBids: number;
    duration: string;
    status: string;
    createdAt: Date;
    completedAt: Date;
  }>;
  totalRecords: number;
  pagination: {
    limit: number;
    offset: number;
    hasMore: boolean;
  };
  summary: {
    totalSavings: number;
    averageSavings: number;
    totalSessions: number;
    averageBidders: number;
    averageDuration: number;
  };
}

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getSessionAnalytics(sessionId: string): Promise<SessionAnalytics> {
    const session = await this.prisma.bidSession.findUnique({
      where: { id: sessionId },
      include: {
        bidders: {
          include: {
            bids: {
              orderBy: { timestamp: 'asc' }
            },
            registeredBidder: true
          }
        },
        bids: {
          include: {
            bidder: {
              include: {
                registeredBidder: true
              }
            }
          },
          orderBy: { amount: 'asc' }
        },
        documentRequests: {
          include: {
            documents: true,
            registeredBidder: true
          }
        }
      }
    });

    if (!session) {
      throw new Error('Session not found');
    }

    // Calculate session duration
    const sessionStart = session.startTime || session.createdAt;
    const sessionEnd = session.updatedAt;
    const durationMinutes = sessionStart && sessionEnd ? 
      Math.floor((sessionEnd.getTime() - sessionStart.getTime()) / (1000 * 60)) : 0;

    // Get top bidders (lowest bids first for reverse auction)
    const topBidders = this.calculateTopBidders(session);
    
    // Get consistent bidders
    const consistentBidders = this.calculateConsistentBidders(session, durationMinutes);
    
    // Get bidding timeline
    const biddingTimeline = this.createBiddingTimeline(session);
    
    // Generate chart data
    const chartData = this.generateChartData(session);
    
    // Calculate competitive metrics
    const competitiveMetrics = this.calculateCompetitiveMetrics(session);

    return {
      sessionDetails: {
        id: session.id,
        title: session.title,
        description: session.description || '',
        category: session.category || 'General',
        startTime: session.startTime || session.createdAt,
        status: session.status,
        totalBids: session.totalBids || session.bids.length,
        totalBidders: session.totalBidders || session.bidders.length,
        lowestBid: session.lowestBid || Math.min(...session.bids.map(b => b.amount)) || 0,
        highestBid: session.highestBid || Math.max(...session.bids.map(b => b.amount)) || 0,
        averageBid: session.averageBid || (session.bids.length > 0 ? 
          session.bids.reduce((sum, bid) => sum + bid.amount, 0) / session.bids.length : 0),
        documentVerificationRequired: session.documentVerificationRequired || false
      },
      topBidders,
      consistentBidders,
      biddingTimeline,
      chartData,
      competitiveMetrics
    };
  }

  async getOverallAnalytics(): Promise<OverallAnalytics> {
    // Get basic counts
    const totalSessions = await this.prisma.bidSession.count();
    const activeSessions = await this.prisma.bidSession.count({
      where: { status: 'ACTIVE' }
    });
    const completedSessions = await this.prisma.bidSession.count({
      where: { status: 'COMPLETED' }
    });
    
    const totalBids = await this.prisma.bid.count();
    const totalBidders = await this.prisma.registeredBidder.count();
    const totalDocumentRequests = await this.prisma.documentRequest.count();
    const verifiedBidders = await this.prisma.registeredBidder.count({
      where: { verified: true }
    });

    // Calculate averages and savings
    const sessions = await this.prisma.bidSession.findMany({
      where: { status: 'COMPLETED' },
      include: { bids: true, bidders: true }
    });

    const averageSessionDuration = sessions.length > 0 ? 
      sessions.reduce((sum, session) => {
        const start = session.startTime || session.createdAt;
        const end = session.updatedAt;
        const duration = Math.floor((end.getTime() - start.getTime()) / (1000 * 60));
        return sum + duration;
      }, 0) / sessions.length : 0;

    const averageBidsPerSession = sessions.length > 0 ? 
      sessions.reduce((sum, session) => sum + session.bids.length, 0) / sessions.length : 0;

    const averageBiddersPerSession = sessions.length > 0 ? 
      sessions.reduce((sum, session) => sum + session.bidders.length, 0) / sessions.length : 0;

    // Calculate total savings
    const totalSavings = sessions.reduce((sum, session) => {
      const basePrice = session.basePrice || 0;
      const finalPrice = session.lowestBid || basePrice;
      return sum + Math.max(0, basePrice - finalPrice);
    }, 0);

    const averageSavings = sessions.length > 0 ? 
      sessions.reduce((sum, session) => {
        const basePrice = session.basePrice || 0;
        const finalPrice = session.lowestBid || basePrice;
        const savingsPercent = basePrice > 0 ? ((basePrice - finalPrice) / basePrice) * 100 : 0;
        return sum + savingsPercent;
      }, 0) / sessions.length : 0;

    const successRate = totalSessions > 0 ? (completedSessions / totalSessions) * 100 : 0;

    // Get top performers
    const topPerformers = await this.calculateTopPerformers();
    
    // Get session trends with savings
    const sessionTrends = await this.calculateSessionTrendsWithSavings();
    
    // Get category analytics with savings
    const categoryAnalytics = await this.calculateCategoryAnalyticsWithSavings();

    return {
      totalSessions,
      activeSessions,
      completedSessions,
      totalBids,
      totalBidders,
      totalDocumentRequests,
      verifiedBidders,
      totalSavings: Math.round(totalSavings * 100) / 100,
      averageSavings: Math.round(averageSavings * 100) / 100,
      successRate: Math.round(successRate * 100) / 100,
      averageSessionDuration,
      averageBidsPerSession,
      averageBiddersPerSession,
      topPerformers,
      sessionTrends,
      categoryAnalytics
    };
  }

  private calculateTopBidders(session: any) {
    // Get unique bidders and their best (lowest) bids
    const bidderMap = new Map();
    
    session.bids.forEach((bid: any) => {
      const bidderId = bid.bidder.registeredBidderId || bid.bidderId;
      const bidderName = bid.bidder.registeredBidder?.name || bid.bidder.name;
      const bidderEmail = bid.bidder.registeredBidder?.email || bid.bidder.email;
      const bidderCompany = bid.bidder.companyName || 'Individual';
      
      if (!bidderMap.has(bidderId) || bidderMap.get(bidderId).lowestBid > bid.amount) {
        bidderMap.set(bidderId, {
          bidderName,
          bidderEmail,
          bidderCompany,
          lowestBid: bid.amount,
          totalBids: session.bids.filter((b: any) => 
            (b.bidder.registeredBidderId || b.bidderId) === bidderId).length,
          isWinning: bid.isWinning || false
        });
      }
    });

    // Convert to array and sort by lowest bid (best for reverse auction)
    const topBidders = Array.from(bidderMap.values())
      .sort((a, b) => a.lowestBid - b.lowestBid)
      .map((bidder, index) => ({
        rank: index + 1,
        ...bidder,
        documentStatus: this.getDocumentStatus(session, bidder.bidderEmail)
      }));

    return topBidders.slice(0, 10); // Top 10
  }

  private calculateConsistentBidders(session: any, durationMinutes: number) {
    const bidderStats = new Map();

    session.bids.forEach((bid: any) => {
      const bidderId = bid.bidder.registeredBidderId || bid.bidderId;
      const bidderName = bid.bidder.registeredBidder?.name || bid.bidder.name;
      const bidderEmail = bid.bidder.registeredBidder?.email || bid.bidder.email;
      const bidderCompany = bid.bidder.companyName || 'Individual';

      if (!bidderStats.has(bidderId)) {
        bidderStats.set(bidderId, {
          bidderName,
          bidderEmail,
          bidderCompany,
          bids: [],
          totalBids: 0
        });
      }

      const stats = bidderStats.get(bidderId);
      stats.bids.push(bid.amount);
      stats.totalBids++;
    });

    // Calculate consistency metrics
    const consistentBidders = Array.from(bidderStats.values())
      .filter(stats => stats.totalBids >= 3) // At least 3 bids to be considered consistent
      .map(stats => {
        const amounts = stats.bids;
        const averageBid = amounts.reduce((sum, amount) => sum + amount, 0) / amounts.length;
        const lowest = Math.min(...amounts);
        const highest = Math.max(...amounts);
        const bidFrequency = durationMinutes > 0 ? stats.totalBids / durationMinutes : 0;

        return {
          bidderName: stats.bidderName,
          bidderEmail: stats.bidderEmail,
          bidderCompany: stats.bidderCompany,
          totalBids: stats.totalBids,
          bidFrequency: Math.round(bidFrequency * 100) / 100,
          averageBid: Math.round(averageBid * 100) / 100,
          bidRange: {
            lowest: Math.round(lowest * 100) / 100,
            highest: Math.round(highest * 100) / 100
          }
        };
      })
      .sort((a, b) => b.totalBids - a.totalBids); // Most active first

    return consistentBidders;
  }

  private createBiddingTimeline(session: any) {
    return session.bids
      .sort((a: any, b: any) => a.timestamp.getTime() - b.timestamp.getTime())
      .map((bid: any, index: number) => ({
        timestamp: bid.timestamp,
        bidAmount: bid.amount,
        bidderName: bid.bidder.registeredBidder?.name || bid.bidder.name,
        rank: bid.rank || index + 1
      }));
  }

  private generateChartData(session: any) {
    // Bid amounts over time
    const bidAmountsOverTime = session.bids
      .sort((a: any, b: any) => a.timestamp.getTime() - b.timestamp.getTime())
      .map((bid: any) => ({
        timestamp: bid.timestamp.toISOString(),
        amount: bid.amount,
        bidderName: bid.bidder.registeredBidder?.name || bid.bidder.name
      }));

    // Bidder participation
    const bidderCounts = new Map();
    session.bids.forEach((bid: any) => {
      const bidderName = bid.bidder.registeredBidder?.name || bid.bidder.name;
      bidderCounts.set(bidderName, (bidderCounts.get(bidderName) || 0) + 1);
    });

    const bidderParticipation = Array.from(bidderCounts.entries()).map(([name, count]) => ({
      bidderName: name,
      totalBids: count as number,
      percentage: Math.round(((count as number) / session.bids.length) * 100 * 100) / 100
    }));

    // Bid distribution
    const amounts = session.bids.map((bid: any) => bid.amount);
    const min = Math.min(...amounts);
    const max = Math.max(...amounts);
    const range = max - min;
    const rangeSize = range / 5; // 5 ranges

    const bidDistribution: Array<{range: string; count: number; percentage: number}> = [];
    for (let i = 0; i < 5; i++) {
      const rangeStart = min + (i * rangeSize);
      const rangeEnd = min + ((i + 1) * rangeSize);
      const count = amounts.filter(amount => amount >= rangeStart && amount < rangeEnd).length;
      
      bidDistribution.push({
        range: `₹${Math.round(rangeStart)}-₹${Math.round(rangeEnd)}`,
        count,
        percentage: Math.round((count / amounts.length) * 100 * 100) / 100
      });
    }

    // Hourly bidding activity
    const hourlyActivity = new Map();
    session.bids.forEach((bid: any) => {
      const hour = bid.timestamp.getHours();
      const hourString = `${hour.toString().padStart(2, '0')}:00`;
      hourlyActivity.set(hourString, (hourlyActivity.get(hourString) || 0) + 1);
    });

    const hourlyBiddingActivity = Array.from(hourlyActivity.entries()).map(([hour, count]) => ({
      hour,
      bidCount: count as number
    })).sort((a, b) => a.hour.localeCompare(b.hour));

    return {
      bidAmountsOverTime,
      bidderParticipation,
      bidDistribution,
      hourlyBiddingActivity
    };
  }

  private calculateCompetitiveMetrics(session: any) {
    const bids = session.bids.map((bid: any) => bid.amount);
    const bidders = session.bidders.length;
    const totalBids = session.bids.length;
    
    if (bids.length === 0) {
      return {
        competitiveness: 0,
        priceReduction: 0,
        participationRate: 0,
        winningMargin: 0
      };
    }

    const sortedBids = [...bids].sort((a, b) => a - b);
    const lowestBid = sortedBids[0];
    const secondLowestBid = sortedBids[1] || lowestBid;
    const basePrice = session.basePrice || Math.max(...bids);
    
    const competitiveness = Math.min(100, (totalBids / Math.max(1, bidders)) * 20); // 0-100 scale
    const priceReduction = basePrice > 0 ? ((basePrice - lowestBid) / basePrice) * 100 : 0;
    const participationRate = bidders > 0 ? (session.bids.filter((bid: any, index: number, arr: any[]) => 
      arr.findIndex(b => (b.bidder.registeredBidderId || b.bidderId) === 
      (bid.bidder.registeredBidderId || bid.bidderId)) === index).length / bidders) * 100 : 0;
    const winningMargin = Math.abs(secondLowestBid - lowestBid);

    return {
      competitiveness: Math.round(competitiveness * 100) / 100,
      priceReduction: Math.round(priceReduction * 100) / 100,
      participationRate: Math.round(participationRate * 100) / 100,
      winningMargin: Math.round(winningMargin * 100) / 100
    };
  }

  private getDocumentStatus(session: any, bidderEmail: string) {
    const documentRequest = session.documentRequests?.find((req: any) => 
      req.registeredBidder?.email === bidderEmail);
    
    if (!documentRequest) return 'Not Required';
    if (documentRequest.documents?.length === 0) return 'Pending';
    
    const allVerified = documentRequest.documents.every((doc: any) => 
      doc.verificationStatus === VerificationStatus.VERIFIED);
    const hasRejected = documentRequest.documents.some((doc: any) => 
      doc.verificationStatus === VerificationStatus.REJECTED);
    
    if (allVerified) return 'Verified';
    if (hasRejected) return 'Rejected';
    return 'Under Review';
  }

  private async calculateTopPerformers() {
    // Get bidders with their performance across all sessions
    const bidders = await this.prisma.registeredBidder.findMany({
      include: {
        bidders: {
          include: {
            session: true,
            bids: true
          }
        }
      }
    });

    const performers = bidders.map(bidder => {
      const sessions = bidder.bidders;
      const totalSessions = sessions.length;
      const totalBids = sessions.reduce((sum, session) => sum + session.bids.length, 0);
      
      // Calculate win rate (sessions where they had the lowest bid)
      let wins = 0;
      let totalWinnings = 0;
      
      sessions.forEach(session => {
        const sessionBids = session.bids;
        if (sessionBids.length > 0) {
          const lowestBid = Math.min(...sessionBids.map(bid => bid.amount));
          const hasLowestBid = sessionBids.some(bid => bid.amount === lowestBid);
          if (hasLowestBid) {
            wins++;
            totalWinnings += lowestBid;
          }
        }
      });

      const winRate = totalSessions > 0 ? (wins / totalSessions) * 100 : 0;
      const allBids = sessions.flatMap(session => session.bids);
      const averageBid = allBids.length > 0 ? 
        allBids.reduce((sum, bid) => sum + bid.amount, 0) / allBids.length : 0;

      return {
        bidderName: bidder.name,
        bidderEmail: bidder.email,
        totalSessions,
        totalBids,
        winRate: Math.round(winRate * 100) / 100,
        averageBid: Math.round(averageBid * 100) / 100,
        totalWinnings: Math.round(totalWinnings * 100) / 100
      };
    })
    .filter(performer => performer.totalSessions > 0)
    .sort((a, b) => b.winRate - a.winRate)
    .slice(0, 10);

    return performers;
  }

  private async calculateSessionTrends() {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    // Last 7 days data
    const last7Days: Array<{date: string; sessionsCreated: number; sessionsCompleted: number; totalBids: number}> = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      
      const sessionsCreated = await this.prisma.bidSession.count({
        where: {
          createdAt: {
            gte: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
            lt: new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
          }
        }
      });
      
      const sessionsCompleted = await this.prisma.bidSession.count({
        where: {
          status: 'COMPLETED',
          updatedAt: {
            gte: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
            lt: new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
          }
        }
      });
      
      const totalBids = await this.prisma.bid.count({
        where: {
          timestamp: {
            gte: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
            lt: new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
          }
        }
      });
      
      last7Days.push({
        date: dateStr,
        sessionsCreated,
        sessionsCompleted,
        totalBids
      });
    }

    // Monthly trends (last 6 months)
    const monthlyTrends: Array<{month: string; sessions: number; bids: number; bidders: number; averageValue: number}> = [];
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const monthStr = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      
      const sessions = await this.prisma.bidSession.count({
        where: {
          createdAt: {
            gte: date,
            lt: nextMonth
          }
        }
      });
      
      const bids = await this.prisma.bid.count({
        where: {
          timestamp: {
            gte: date,
            lt: nextMonth
          }
        }
      });
      
      const bidders = await this.prisma.bidder.count({
        where: {
          createdAt: {
            gte: date,
            lt: nextMonth
          }
        }
      });
      
      // Calculate average value of completed sessions in this month
      const completedSessions = await this.prisma.bidSession.findMany({
        where: {
          status: 'COMPLETED',
          createdAt: {
            gte: date,
            lt: nextMonth
          }
        }
      });
      
      const averageValue = completedSessions.length > 0 ? 
        completedSessions.reduce((sum, session) => sum + (session.lowestBid || 0), 0) / completedSessions.length : 0;
      
      monthlyTrends.push({
        month: monthStr,
        sessions,
        bids,
        bidders,
        averageValue: Math.round(averageValue * 100) / 100
      });
    }

    return {
      last7Days,
      monthlyTrends
    };
  }

  private async calculateCategoryAnalytics() {
    const categories = await this.prisma.bidSession.groupBy({
      by: ['category'],
      _count: {
        id: true
      },
      _avg: {
        lowestBid: true
      },
      where: {
        category: {
          not: null
        }
      }
    });

    const categoryAnalytics = await Promise.all(categories.map(async (cat) => {
      const category = cat.category || 'General';
      const sessionCount = cat._count.id;
      const averageValue = Math.round((cat._avg.lowestBid || 0) * 100) / 100;
      
      const totalBids = await this.prisma.bid.count({
        where: {
          session: {
            category: category
          }
        }
      });
      
      // Calculate competitiveness based on average bids per session
      const competitiveness = sessionCount > 0 ? Math.min(100, (totalBids / sessionCount) * 10) : 0;
      
      return {
        category,
        sessionCount,
        averageValue,
        totalBids,
        competitiveness: Math.round(competitiveness * 100) / 100
      };
    }));

    return categoryAnalytics.sort((a, b) => b.sessionCount - a.sessionCount);
  }

  // NEW COMPREHENSIVE ANALYTICS METHODS

  /**
   * Get completed sessions with detailed analytics
   */
  async getCompletedSessionsAnalytics(params: {
    timeRange: string;
    limit: number;
    offset: number;
    sortBy: string;
    sortOrder: 'asc' | 'desc';
  }): Promise<CompletedSessionsAnalytics> {
    const { timeRange, limit, offset, sortBy, sortOrder } = params;
    
    // Calculate date filter
    const now = new Date();
    let dateFilter: Date;
    switch (timeRange) {
      case '7d':
        dateFilter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '90d':
        dateFilter = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      case '1y':
        dateFilter = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        break;
      default: // 30d
        dateFilter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    // Get total count for pagination
    const totalRecords = await this.prisma.bidSession.count({
      where: {
        status: 'COMPLETED',
        createdAt: { gte: dateFilter }
      }
    });

    // Get sessions with sorting
    let orderBy: any = {};
    switch (sortBy) {
      case 'savings':
        orderBy = { basePrice: sortOrder }; // Approximate sorting by basePrice
        break;
      case 'bidders':
        orderBy = { totalBidders: sortOrder };
        break;
      case 'duration':
        orderBy = { updatedAt: sortOrder };
        break;
      default:
        orderBy = { createdAt: sortOrder };
    }

    const sessions = await this.prisma.bidSession.findMany({
      where: {
        status: 'COMPLETED',
        createdAt: { gte: dateFilter }
      },
      include: {
        bidders: true,
        bids: true
      },
      orderBy,
      take: limit,
      skip: offset
    });

    // Process sessions data
    const processedSessions = sessions.map(session => {
      const basePrice = session.basePrice || 0;
      const finalPrice = session.lowestBid || basePrice;
      const savings = Math.max(0, basePrice - finalPrice);
      const savingsPercent = basePrice > 0 ? (savings / basePrice) * 100 : 0;
      
      const startTime = session.startTime || session.createdAt;
      const endTime = session.updatedAt;
      const durationMinutes = Math.floor((endTime.getTime() - startTime.getTime()) / (1000 * 60));
      const hours = Math.floor(durationMinutes / 60);
      const minutes = durationMinutes % 60;
      const duration = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

      return {
        id: session.id,
        title: session.title,
        category: session.category || 'General',
        basePrice: Math.round(basePrice * 100) / 100,
        finalPrice: Math.round(finalPrice * 100) / 100,
        savings: Math.round(savings * 100) / 100,
        savingsPercent: Math.round(savingsPercent * 100) / 100,
        bidders: session.bidders.length,
        totalBids: session.bids.length,
        duration,
        status: session.status,
        createdAt: session.createdAt,
        completedAt: session.updatedAt
      };
    });

    // Calculate summary
    const totalSavings = processedSessions.reduce((sum, s) => sum + s.savings, 0);
    const averageSavings = processedSessions.length > 0 ? 
      processedSessions.reduce((sum, s) => sum + s.savingsPercent, 0) / processedSessions.length : 0;
    const averageBidders = processedSessions.length > 0 ?
      processedSessions.reduce((sum, s) => sum + s.bidders, 0) / processedSessions.length : 0;
    const averageDurationMinutes = sessions.length > 0 ?
      sessions.reduce((sum, session) => {
        const start = session.startTime || session.createdAt;
        const end = session.updatedAt;
        return sum + Math.floor((end.getTime() - start.getTime()) / (1000 * 60));
      }, 0) / sessions.length : 0;

    return {
      sessions: processedSessions,
      totalRecords,
      pagination: {
        limit,
        offset,
        hasMore: offset + limit < totalRecords
      },
      summary: {
        totalSavings: Math.round(totalSavings * 100) / 100,
        averageSavings: Math.round(averageSavings * 100) / 100,
        totalSessions: processedSessions.length,
        averageBidders: Math.round(averageBidders * 100) / 100,
        averageDuration: Math.round(averageDurationMinutes * 100) / 100
      }
    };
  }

  /**
   * Get top bidders analytics
   */
  async getTopBiddersAnalytics(params: {
    timeRange: string;
    limit: number;
    metric: string;
  }) {
    const { timeRange, limit, metric } = params;
    
    const dateFilter = this.getDateFilter(timeRange);
    
    const bidders = await this.prisma.registeredBidder.findMany({
      include: {
        bidders: {
          where: {
            session: {
              createdAt: { gte: dateFilter },
              status: 'COMPLETED'
            }
          },
          include: {
            session: true,
            bids: true
          }
        }
      }
    });

    const biddersWithMetrics = bidders.map(bidder => {
      const sessions = bidder.bidders;
      const totalSessions = sessions.length;
      const totalBids = sessions.reduce((sum, session) => sum + session.bids.length, 0);
      
      let wins = 0;
      let totalSavingsGenerated = 0;
      let participationScore = 0;

      sessions.forEach(session => {
        const sessionBids = session.bids;
        const basePrice = session.session.basePrice || 0;
        
        if (sessionBids.length > 0) {
          const bidderLowestBid = Math.min(...sessionBids.map(bid => bid.amount));
          const sessionLowestBid = session.session.lowestBid || 0;
          
          if (bidderLowestBid === sessionLowestBid) {
            wins++;
            totalSavingsGenerated += Math.max(0, basePrice - bidderLowestBid);
          }
          
          // Participation score based on bid frequency and competitiveness
          participationScore += sessionBids.length * (basePrice > 0 ? (basePrice - bidderLowestBid) / basePrice : 0);
        }
      });

      const winRate = totalSessions > 0 ? (wins / totalSessions) * 100 : 0;
      const averageBidsPerSession = totalSessions > 0 ? totalBids / totalSessions : 0;

      return {
        bidderName: bidder.name,
        bidderEmail: bidder.email,
        totalSessions,
        totalBids,
        wins,
        winRate: Math.round(winRate * 100) / 100,
        totalSavingsGenerated: Math.round(totalSavingsGenerated * 100) / 100,
        participationScore: Math.round(participationScore * 100) / 100,
        averageBidsPerSession: Math.round(averageBidsPerSession * 100) / 100,
      };
    }).filter(bidder => bidder.totalSessions > 0);

    // Sort by requested metric
    let sortedBidders;
    switch (metric) {
      case 'savings':
        sortedBidders = biddersWithMetrics.sort((a, b) => b.totalSavingsGenerated - a.totalSavingsGenerated);
        break;
      case 'participation':
        sortedBidders = biddersWithMetrics.sort((a, b) => b.participationScore - a.participationScore);
        break;
      default: // wins
        sortedBidders = biddersWithMetrics.sort((a, b) => b.winRate - a.winRate);
    }

    return {
      topBidders: sortedBidders.slice(0, limit),
      metric,
      timeRange,
      totalBidders: biddersWithMetrics.length
    };
  }

  /**
   * Get consistent bidders analytics
   */
  async getConsistentBiddersAnalytics(params: {
    timeRange: string;
    minParticipation: number;
  }) {
    const { timeRange, minParticipation } = params;
    
    const dateFilter = this.getDateFilter(timeRange);
    
    const bidders = await this.prisma.registeredBidder.findMany({
      include: {
        bidders: {
          where: {
            session: {
              createdAt: { gte: dateFilter },
              status: 'COMPLETED'
            }
          },
          include: {
            session: true,
            bids: {
              orderBy: { timestamp: 'asc' }
            }
          }
        }
      }
    });

    const consistentBidders = bidders.map(bidder => {
      const sessions = bidder.bidders;
      const totalSessions = sessions.length;
      
      if (totalSessions < minParticipation) return null;

      const totalBids = sessions.reduce((sum, session) => sum + session.bids.length, 0);
      const allBids = sessions.flatMap(session => session.bids);
      
      // Calculate consistency metrics
      const averageBidsPerSession = totalSessions > 0 ? totalBids / totalSessions : 0;
      const totalDuration = sessions.reduce((sum, session) => {
        if (session.bids.length < 2) return sum;
        const firstBid = session.bids[0].timestamp;
        const lastBid = session.bids[session.bids.length - 1].timestamp;
        return sum + (lastBid.getTime() - firstBid.getTime()) / (1000 * 60); // minutes
      }, 0);
      
      const averageBiddingDuration = totalSessions > 0 ? totalDuration / totalSessions : 0;
      const bidFrequency = totalDuration > 0 ? totalBids / totalDuration : 0;
      
      // Calculate bid pattern consistency
      const sessionBidCounts = sessions.map(s => s.bids.length);
      const avgBidsPerSession = sessionBidCounts.reduce((a, b) => a + b, 0) / sessionBidCounts.length;
      const bidCountVariance = sessionBidCounts.reduce((sum, count) => 
        sum + Math.pow(count - avgBidsPerSession, 2), 0) / sessionBidCounts.length;
      const consistency = Math.max(0, 100 - (bidCountVariance / avgBidsPerSession) * 10);

      return {
        bidderName: bidder.name,
        bidderEmail: bidder.email,
        totalSessions,
        totalBids,
        averageBidsPerSession: Math.round(averageBidsPerSession * 100) / 100,
        averageBiddingDuration: Math.round(averageBiddingDuration * 100) / 100,
        bidFrequency: Math.round(bidFrequency * 100) / 100,
        consistencyScore: Math.round(consistency * 100) / 100,
        participationRate: Math.round((totalSessions / bidders.length) * 100 * 100) / 100
      };
    }).filter(bidder => bidder !== null)
      .sort((a, b) => b.consistencyScore - a.consistencyScore);

    return {
      consistentBidders,
      minParticipation,
      timeRange,
      totalQualified: consistentBidders.length
    };
  }

  /**
   * Get savings analytics
   */
  async getSavingsAnalytics(params: {
    timeRange: string;
    groupBy: string;
  }) {
    const { timeRange, groupBy } = params;
    
    const dateFilter = this.getDateFilter(timeRange);
    
    const sessions = await this.prisma.bidSession.findMany({
      where: {
        status: 'COMPLETED',
        createdAt: { gte: dateFilter },
        basePrice: { not: null },
        lowestBid: { not: null }
      },
      orderBy: { createdAt: 'asc' }
    });

    // Group sessions by time period
    const groupedData = new Map();
    
    sessions.forEach(session => {
      let groupKey: string;
      const date = session.createdAt;
      
      switch (groupBy) {
        case 'day':
          groupKey = date.toISOString().split('T')[0];
          break;
        case 'month':
          groupKey = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
          break;
        default: // week
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          groupKey = weekStart.toISOString().split('T')[0];
      }

      if (!groupedData.has(groupKey)) {
        groupedData.set(groupKey, {
          period: groupKey,
          sessions: [],
          totalSessions: 0,
          totalSavings: 0,
          averageSavingsPercent: 0
        });
      }

      const group = groupedData.get(groupKey);
      const basePrice = session.basePrice || 0;
      const finalPrice = session.lowestBid || basePrice;
      const savings = Math.max(0, basePrice - finalPrice);
      const savingsPercent = basePrice > 0 ? (savings / basePrice) * 100 : 0;

      group.sessions.push({
        id: session.id,
        title: session.title,
        basePrice,
        finalPrice,
        savings,
        savingsPercent
      });
      group.totalSessions++;
      group.totalSavings += savings;
    });

    // Calculate averages for each group
    const savingsData = Array.from(groupedData.values()).map(group => ({
      period: group.period,
      totalSessions: group.totalSessions,
      totalSavings: Math.round(group.totalSavings * 100) / 100,
      averageSavings: group.totalSessions > 0 ? 
        Math.round((group.totalSavings / group.totalSessions) * 100) / 100 : 0,
      averageSavingsPercent: group.totalSessions > 0 ?
        Math.round((group.sessions.reduce((sum, s) => sum + s.savingsPercent, 0) / group.totalSessions) * 100) / 100 : 0,
      sessions: group.sessions
    })).sort((a, b) => a.period.localeCompare(b.period));

    // Calculate overall summary
    const totalSavings = savingsData.reduce((sum, group) => sum + group.totalSavings, 0);
    const totalSessions = savingsData.reduce((sum, group) => sum + group.totalSessions, 0);
    const averageSavingsPercent = savingsData.length > 0 ?
      savingsData.reduce((sum, group) => sum + group.averageSavingsPercent, 0) / savingsData.length : 0;

    return {
      savingsData,
      summary: {
        totalSavings: Math.round(totalSavings * 100) / 100,
        totalSessions,
        averageSavings: totalSessions > 0 ? Math.round((totalSavings / totalSessions) * 100) / 100 : 0,
        averageSavingsPercent: Math.round(averageSavingsPercent * 100) / 100,
        timeRange,
        groupBy
      }
    };
  }

  /**
   * Get monthly trends
   */
  async getMonthlyTrends(months: number) {
    const trends: Array<{
      month: string;
      sessions: number;
      completedSessions: number;
      savings: number;
      bids: number;
      bidders: number;
    }> = [];
    
    const now = new Date();
    
    for (let i = months - 1; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const monthStr = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      
      const sessions = await this.prisma.bidSession.count({
        where: {
          createdAt: { gte: date, lt: nextMonth }
        }
      });
      
      const completedSessions = await this.prisma.bidSession.findMany({
        where: {
          status: 'COMPLETED',
          createdAt: { gte: date, lt: nextMonth }
        }
      });
      
      const totalSavings = completedSessions.reduce((sum, session) => {
        const basePrice = session.basePrice || 0;
        const finalPrice = session.lowestBid || basePrice;
        return sum + Math.max(0, basePrice - finalPrice);
      }, 0);
      
      const bids = await this.prisma.bid.count({
        where: {
          timestamp: { gte: date, lt: nextMonth }
        }
      });
      
      const bidders = await this.prisma.bidder.count({
        where: {
          createdAt: { gte: date, lt: nextMonth }
        }
      });
      
      trends.push({
        month: monthStr,
        sessions,
        completedSessions: completedSessions.length,
        savings: Math.round(totalSavings * 100) / 100,
        bids,
        bidders
      });
    }
    
    return {
      monthlyTrends: trends,
      summary: {
        totalMonths: months,
        averageSessions: trends.length > 0 ? trends.reduce((sum, t) => sum + t.sessions, 0) / trends.length : 0,
        totalSavings: trends.reduce((sum, t) => sum + t.savings, 0)
      }
    };
  }

  /**
   * Get category analytics with savings
   */
  async getCategoryAnalytics(timeRange: string) {
    const dateFilter = this.getDateFilter(timeRange);
    
    const categories = await this.prisma.bidSession.groupBy({
      by: ['category'],
      _count: { id: true },
      _avg: { lowestBid: true, basePrice: true },
      where: {
        category: { not: null },
        status: 'COMPLETED',
        createdAt: { gte: dateFilter }
      }
    });

    const categoryAnalytics = await Promise.all(categories.map(async (cat) => {
      const category = cat.category || 'General';
      const sessionCount = cat._count.id;
      const averageValue = Math.round((cat._avg.lowestBid || 0) * 100) / 100;
      const averageBasePrice = cat._avg.basePrice || 0;
      
      const sessions = await this.prisma.bidSession.findMany({
        where: {
          category,
          status: 'COMPLETED',
          createdAt: { gte: dateFilter }
        }
      });
      
      const totalSavings = sessions.reduce((sum, session) => {
        const basePrice = session.basePrice || 0;
        const finalPrice = session.lowestBid || basePrice;
        return sum + Math.max(0, basePrice - finalPrice);
      }, 0);
      
      const totalBids = await this.prisma.bid.count({
        where: {
          session: {
            category,
            createdAt: { gte: dateFilter }
          }
        }
      });
      
      const competitiveness = sessionCount > 0 ? Math.min(100, (totalBids / sessionCount) * 10) : 0;
      
      return {
        category,
        sessionCount,
        averageValue,
        totalBids,
        competitiveness: Math.round(competitiveness * 100) / 100,
        totalSavings: Math.round(totalSavings * 100) / 100,
        averageSavings: sessionCount > 0 ? Math.round((totalSavings / sessionCount) * 100) / 100 : 0,
        averageSavingsPercent: averageBasePrice > 0 ? 
          Math.round(((averageBasePrice - averageValue) / averageBasePrice) * 100 * 100) / 100 : 0
      };
    }));

    return {
      categories: categoryAnalytics.sort((a, b) => b.totalSavings - a.totalSavings),
      timeRange,
      summary: {
        totalCategories: categoryAnalytics.length,
        totalSavings: categoryAnalytics.reduce((sum, c) => sum + c.totalSavings, 0),
        totalSessions: categoryAnalytics.reduce((sum, c) => sum + c.sessionCount, 0)
      }
    };
  }

  // Helper method to get date filter based on time range
  private getDateFilter(timeRange: string): Date {
    const now = new Date();
    switch (timeRange) {
      case '7d':
        return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      case '90d':
        return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      case '1y':
        return new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
      default: // 30d
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }
  }

  // Update existing methods to include savings
  private async calculateSessionTrendsWithSavings() {
    const trends = await this.calculateSessionTrends();
    
    // Add savings to monthly trends
    const monthlyTrendsWithSavings = await Promise.all(
      trends.monthlyTrends.map(async (trend) => {
        const [monthName, year] = trend.month.split(' ');
        const monthIndex = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                           'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(monthName);
        const date = new Date(parseInt(year), monthIndex, 1);
        const nextMonth = new Date(parseInt(year), monthIndex + 1, 1);
        
        const completedSessions = await this.prisma.bidSession.findMany({
          where: {
            status: 'COMPLETED',
            createdAt: { gte: date, lt: nextMonth }
          }
        });
        
        const savings = completedSessions.reduce((sum, session) => {
          const basePrice = session.basePrice || 0;
          const finalPrice = session.lowestBid || basePrice;
          return sum + Math.max(0, basePrice - finalPrice);
        }, 0);
        
        return {
          ...trend,
          savings: Math.round(savings * 100) / 100
        };
      })
    );
    
    return {
      ...trends,
      monthlyTrends: monthlyTrendsWithSavings
    };
  }

  private async calculateCategoryAnalyticsWithSavings() {
    const categories = await this.calculateCategoryAnalytics();
    
    // Add savings to each category
    const categoriesWithSavings = await Promise.all(
      categories.map(async (cat) => {
        const sessions = await this.prisma.bidSession.findMany({
          where: {
            category: cat.category,
            status: 'COMPLETED'
          }
        });
        
        const totalSavings = sessions.reduce((sum, session) => {
          const basePrice = session.basePrice || 0;
          const finalPrice = session.lowestBid || basePrice;
          return sum + Math.max(0, basePrice - finalPrice);
        }, 0);
        
        return {
          ...cat,
          totalSavings: Math.round(totalSavings * 100) / 100
        };
      })
    );
    
    return categoriesWithSavings;
  }

  /**
   * Get bid progression chart data - shows how bids decrease over time
   */
  async getBidProgressionChartData(params: {
    sessionId?: string;
    limit: number;
  }) {
    let sessions;
    
    if (params.sessionId) {
      // Get single session bid progression
      sessions = await this.prisma.bidSession.findMany({
        where: { 
          id: params.sessionId,
          status: 'COMPLETED' 
        },
        include: {
          bids: {
            include: { bidder: true },
            orderBy: { timestamp: 'asc' }
          }
        }
      });
    } else {
      // Get multiple recent sessions
      sessions = await this.prisma.bidSession.findMany({
        where: { status: 'COMPLETED' },
        include: {
          bids: {
            include: { bidder: true },
            orderBy: { timestamp: 'asc' }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: params.limit
      });
    }

    const chartData = sessions.map(session => ({
      sessionId: session.id,
      sessionTitle: session.title,
      basePrice: session.basePrice,
      bidProgression: session.bids.map((bid, index) => ({
        bidNumber: index + 1,
        timestamp: bid.timestamp,
        amount: bid.amount,
        bidderName: bid.bidder.name,
        timeFromStart: bid.timestamp.getTime() - session.createdAt.getTime()
      }))
    }));

    return {
      sessions: chartData,
      totalSessions: sessions.length,
      message: 'Bid progression data for line charts'
    };
  }

  /**
   * Get base price vs final price comparison data
   */
  async getBasePriceVsFinalPriceChart(timeRange: string) {
    const dateFilter = this.getDateFilter(timeRange);
    
    const sessions = await this.prisma.bidSession.findMany({
      where: {
        status: 'COMPLETED',
        createdAt: { gte: dateFilter }
      },
      select: {
        id: true,
        title: true,
        basePrice: true,
        lowestBid: true,
        category: true,
        createdAt: true
      },
      orderBy: { createdAt: 'desc' }
    });

    const chartData = sessions.map(session => {
      const basePrice = session.basePrice || 0;
      const finalPrice = session.lowestBid || basePrice;
      const savings = Math.max(0, basePrice - finalPrice);
      const savingsPercent = basePrice > 0 ? (savings / basePrice) * 100 : 0;

      return {
        sessionId: session.id,
        title: session.title,
        category: session.category,
        basePrice: basePrice,
        finalPrice: finalPrice,
        savings: Math.round(savings * 100) / 100,
        savingsPercent: Math.round(savingsPercent * 100) / 100,
        date: session.createdAt.toISOString().split('T')[0]
      };
    });

    const totalSavings = chartData.reduce((sum, item) => sum + item.savings, 0);
    const averageSavings = chartData.length > 0 ? totalSavings / chartData.length : 0;

    return {
      chartData,
      summary: {
        totalSessions: chartData.length,
        totalSavings: Math.round(totalSavings * 100) / 100,
        averageSavings: Math.round(averageSavings * 100) / 100,
        averageSavingsPercent: Math.round((chartData.reduce((sum, item) => sum + item.savingsPercent, 0) / chartData.length) * 100) / 100
      },
      message: 'Base price vs final price comparison data'
    };
  }

  /**
   * Get bidder participation distribution for pie charts
   */
  async getBidderParticipationChart(timeRange: string) {
    const dateFilter = this.getDateFilter(timeRange);
    
    const bidderStats = await this.prisma.bid.groupBy({
      by: ['bidderId'],
      where: {
        createdAt: { gte: dateFilter }
      },
      _count: { id: true },
      _avg: { amount: true }
    });

    const bidderDetails = await Promise.all(
      bidderStats.map(async (stat) => {
        const bidder = await this.prisma.bidder.findUnique({
          where: { id: stat.bidderId },
          select: { name: true, companyName: true }
        });
        
        return {
          bidderName: bidder?.name || 'Unknown',
          companyName: bidder?.companyName || 'Unknown',
          totalBids: stat._count.id,
          averageBid: Math.round((stat._avg.amount || 0) * 100) / 100
        };
      })
    );

    const totalBids = bidderDetails.reduce((sum, bidder) => sum + bidder.totalBids, 0);
    
    const chartData = bidderDetails
      .sort((a, b) => b.totalBids - a.totalBids)
      .map(bidder => ({
        ...bidder,
        percentage: Math.round((bidder.totalBids / totalBids) * 10000) / 100
      }));

    return {
      chartData,
      summary: {
        totalBidders: chartData.length,
        totalBids,
        topBidder: chartData[0] || null
      },
      message: 'Bidder participation distribution for pie charts'
    };
  }

  /**
   * Get hourly bidding activity for heatmaps or activity charts
   */
  async getHourlyActivityChart(timeRange: string) {
    const dateFilter = this.getDateFilter(timeRange);
    
    const bids = await this.prisma.bid.findMany({
      where: {
        createdAt: { gte: dateFilter }
      },
      select: {
        createdAt: true,
        amount: true
      }
    });

    // Group by hour (0-23)
    const hourlyActivity = Array.from({ length: 24 }, (_, hour) => {
      const hourBids = bids.filter(bid => bid.createdAt.getHours() === hour);
      return {
        hour: hour,
        hourLabel: `${hour.toString().padStart(2, '0')}:00`,
        bidCount: hourBids.length,
        averageBidAmount: hourBids.length > 0 
          ? Math.round((hourBids.reduce((sum, bid) => sum + bid.amount, 0) / hourBids.length) * 100) / 100
          : 0
      };
    });

    // Group by day of week (0 = Sunday, 6 = Saturday)
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const weeklyActivity = Array.from({ length: 7 }, (_, day) => {
      const dayBids = bids.filter(bid => bid.createdAt.getDay() === day);
      return {
        day: day,
        dayName: dayNames[day],
        bidCount: dayBids.length,
        averageBidAmount: dayBids.length > 0 
          ? Math.round((dayBids.reduce((sum, bid) => sum + bid.amount, 0) / dayBids.length) * 100) / 100
          : 0
      };
    });

    const peakHour = hourlyActivity.reduce((prev, current) => 
      prev.bidCount > current.bidCount ? prev : current
    );

    const peakDay = weeklyActivity.reduce((prev, current) => 
      prev.bidCount > current.bidCount ? prev : current
    );

    return {
      hourlyActivity,
      weeklyActivity,
      insights: {
        peakHour: peakHour,
        peakDay: peakDay,
        totalBids: bids.length,
        timeRange: timeRange
      },
      message: 'Hourly and weekly bidding activity data'
    };
  }

  /**
   * Get session profitability analysis
   */
  async getSessionProfitabilityChart(timeRange: string) {
    const dateFilter = this.getDateFilter(timeRange);
    
    const sessions = await this.prisma.bidSession.findMany({
      where: {
        status: 'COMPLETED',
        createdAt: { gte: dateFilter }
      },
      include: {
        bids: true,
        bidders: true
      }
    });

    const profitabilityData = sessions.map(session => {
      const basePrice = session.basePrice || 0;
      const finalPrice = session.lowestBid || basePrice;
      const savings = Math.max(0, basePrice - finalPrice);
      const savingsPercent = basePrice > 0 ? (savings / basePrice) * 100 : 0;
      const bidCount = session.bids.length;
      const bidderCount = session.bidders.length;
      const avgBidsPerBidder = bidderCount > 0 ? bidCount / bidderCount : 0;

      // Calculate profitability score (0-100)
      const profitabilityScore = Math.min(100, 
        (savingsPercent * 0.4) + // 40% weight on savings percentage
        (Math.min(bidCount / 10, 10) * 0.3) + // 30% weight on bid activity (normalized)
        (Math.min(bidderCount / 5, 10) * 0.3) // 30% weight on bidder participation
      );

      return {
        sessionId: session.id,
        title: session.title,
        category: session.category,
        basePrice: basePrice,
        finalPrice: finalPrice,
        savings: Math.round(savings * 100) / 100,
        savingsPercent: Math.round(savingsPercent * 100) / 100,
        bidCount: bidCount,
        bidderCount: bidderCount,
        avgBidsPerBidder: Math.round(avgBidsPerBidder * 100) / 100,
        profitabilityScore: Math.round(profitabilityScore * 100) / 100,
        date: session.createdAt.toISOString().split('T')[0]
      };
    });

    // Group by category for analysis
    const categoryAnalysis = profitabilityData.reduce((acc, session) => {
      const category = session.category || 'UNCATEGORIZED';
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(session);
      return acc;
    }, {} as Record<string, typeof profitabilityData>);

    const categoryStats = Object.entries(categoryAnalysis).map(([category, sessions]) => ({
      category,
      sessionCount: sessions.length,
      totalSavings: Math.round(sessions.reduce((sum, s) => sum + s.savings, 0) * 100) / 100,
      averageSavings: Math.round((sessions.reduce((sum, s) => sum + s.savings, 0) / sessions.length) * 100) / 100,
      averageProfitabilityScore: Math.round((sessions.reduce((sum, s) => sum + s.profitabilityScore, 0) / sessions.length) * 100) / 100,
      bestSession: sessions.reduce((best, current) => 
        current.profitabilityScore > best.profitabilityScore ? current : best
      )
    }));

    return {
      sessions: profitabilityData.sort((a, b) => b.profitabilityScore - a.profitabilityScore),
      categoryStats: categoryStats.sort((a, b) => b.averageProfitabilityScore - a.averageProfitabilityScore),
      summary: {
        totalSessions: profitabilityData.length,
        totalSavings: Math.round(profitabilityData.reduce((sum, s) => sum + s.savings, 0) * 100) / 100,
        averageProfitabilityScore: Math.round((profitabilityData.reduce((sum, s) => sum + s.profitabilityScore, 0) / profitabilityData.length) * 100) / 100,
        mostProfitableCategory: categoryStats[0]?.category || 'None'
      },
      message: 'Session profitability analysis data'
    };
  }


}
