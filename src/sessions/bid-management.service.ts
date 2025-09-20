import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface BidSessionManagementData {
  id: string;
  title: string;
  description?: string | null;
  category?: string | null;
  status: string;
  basePrice?: number | null;
  lowestBid?: number | null;
  totalBidders: number;
  totalBids: number;
  savingsAmount?: number;
  savingsPercentage?: number;
  createdAt: Date;
  startTime?: Date | null;
  endTime?: Date | null;
  duration?: number; // in minutes
  averageBid?: number | null;
  highestBid?: number | null;
}

export interface BidManagementSummary {
  totalBidders: number;
  completedSessions: number;
  totalBidValue: number;
  averageSavings: number;
  averageSavingsPercentage: number;
  activeSessions: number;
  totalSessions: number;
  totalSavings: number;
}

@Injectable()
export class BidManagementService {
  constructor(private prisma: PrismaService) {}

  /**
   * Get bid sessions for management table with all required data
   */
  async getBidSessionsForManagement(params: {
    status: string;
    sortBy: string;
    sortOrder: 'asc' | 'desc';
    limit: number;
    offset: number;
  }) {
    const { status, sortBy, sortOrder, limit, offset } = params;

    // Build where clause
    const where: any = {};
    if (status !== 'ALL') {
      where.status = status;
    }

    // Build order by clause
    let orderBy: any = {};
    switch (sortBy) {
      case 'title':
        orderBy = { title: sortOrder };
        break;
      case 'basePrice':
        orderBy = { basePrice: sortOrder };
        break;
      case 'lowestBid':
        orderBy = { lowestBid: sortOrder };
        break;
      case 'totalBidders':
        orderBy = { totalBidders: sortOrder };
        break;
      case 'status':
        orderBy = { status: sortOrder };
        break;
      default:
        orderBy = { createdAt: sortOrder };
    }

    // Get total count for pagination
    const totalRecords = await this.prisma.bidSession.count({ where });

    // Get sessions
    const sessions = await this.prisma.bidSession.findMany({
      where,
      orderBy,
      take: limit,
      skip: offset,
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        status: true,
        basePrice: true,
        lowestBid: true,
        highestBid: true,
        averageBid: true,
        totalBidders: true,
        totalBids: true,
        createdAt: true,
        startTime: true,
        endTime: true,
      }
    });

    // Process each session to add calculated fields
    const processedSessions: BidSessionManagementData[] = sessions.map(session => {
      const basePrice = session.basePrice || 0;
      const lowestBid = session.lowestBid || basePrice;
      const savingsAmount = Math.max(0, basePrice - lowestBid);
      const savingsPercentage = basePrice > 0 ? (savingsAmount / basePrice) * 100 : 0;
      
      let duration: number | undefined;
      if (session.startTime && session.endTime) {
        duration = Math.floor((session.endTime.getTime() - session.startTime.getTime()) / (1000 * 60));
      }

      return {
        id: session.id,
        title: session.title,
        description: session.description,
        category: session.category,
        status: session.status,
        basePrice: session.basePrice,
        lowestBid: session.lowestBid,
        totalBidders: session.totalBidders,
        totalBids: session.totalBids,
        savingsAmount: Math.round(savingsAmount * 100) / 100,
        savingsPercentage: Math.round(savingsPercentage * 100) / 100,
        createdAt: session.createdAt,
        startTime: session.startTime,
        endTime: session.endTime,
        duration,
        averageBid: session.averageBid,
        highestBid: session.highestBid,
      };
    });

    return {
      sessions: processedSessions,
      pagination: {
        total: totalRecords,
        limit,
        offset,
        pages: Math.ceil(totalRecords / limit),
        currentPage: Math.floor(offset / limit) + 1,
      }
    };
  }

  /**
   * Get summary data for management dashboard cards
   */
  async getBidManagementSummary(): Promise<BidManagementSummary> {
    // Get all sessions
    const allSessions = await this.prisma.bidSession.findMany({
      select: {
        status: true,
        basePrice: true,
        lowestBid: true,
        totalBidders: true,
        totalBids: true,
      }
    });

    // Get unique bidders count (across all sessions)
    const totalUniqueBidders = await this.prisma.bidder.count();

    // Calculate metrics
    const completedSessions = allSessions.filter(s => s.status === 'COMPLETED').length;
    const activeSessions = allSessions.filter(s => s.status === 'ACTIVE').length;
    const totalSessions = allSessions.length;

    // Calculate total bid value (sum of all base prices)
    const totalBidValue = allSessions.reduce((sum, session) => {
      return sum + (session.basePrice || 0);
    }, 0);

    // Calculate savings for completed sessions
    const completedSessionsWithSavings = allSessions
      .filter(s => s.status === 'COMPLETED' && s.basePrice && s.lowestBid)
      .map(session => {
        const basePrice = session.basePrice || 0;
        const lowestBid = session.lowestBid || basePrice;
        const savings = Math.max(0, basePrice - lowestBid);
        const savingsPercentage = basePrice > 0 ? (savings / basePrice) * 100 : 0;
        return { savings, savingsPercentage };
      });

    const totalSavings = completedSessionsWithSavings.reduce((sum, item) => sum + item.savings, 0);
    const averageSavings = completedSessionsWithSavings.length > 0 
      ? totalSavings / completedSessionsWithSavings.length 
      : 0;
    
    const averageSavingsPercentage = completedSessionsWithSavings.length > 0
      ? completedSessionsWithSavings.reduce((sum, item) => sum + item.savingsPercentage, 0) / completedSessionsWithSavings.length
      : 0;

    return {
      totalBidders: totalUniqueBidders,
      completedSessions,
      totalBidValue: Math.round(totalBidValue * 100) / 100,
      averageSavings: Math.round(averageSavings * 100) / 100,
      averageSavingsPercentage: Math.round(averageSavingsPercentage * 100) / 100,
      activeSessions,
      totalSessions,
      totalSavings: Math.round(totalSavings * 100) / 100,
    };
  }

  /**
   * Get detailed statistics for bid management
   */
  async getBidManagementStats(timeRange: string) {
    // Calculate date filter
    let dateFilter: Date | undefined;
    const now = new Date();
    
    switch (timeRange) {
      case '30d':
        dateFilter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '90d':
        dateFilter = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      case '1y':
        dateFilter = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        break;
      case 'all':
      default:
        dateFilter = undefined;
    }

    const where = dateFilter ? { createdAt: { gte: dateFilter } } : {};

    // Get sessions within time range
    const sessions = await this.prisma.bidSession.findMany({
      where,
      select: {
        id: true,
        status: true,
        category: true,
        basePrice: true,
        lowestBid: true,
        totalBidders: true,
        totalBids: true,
        createdAt: true,
      }
    });

    // Group by status
    const statusBreakdown = sessions.reduce((acc, session) => {
      if (!acc[session.status]) {
        acc[session.status] = { count: 0, totalValue: 0 };
      }
      acc[session.status].count++;
      acc[session.status].totalValue += session.basePrice || 0;
      return acc;
    }, {} as Record<string, { count: number; totalValue: number }>);

    // Group by category
    const categoryBreakdown = sessions.reduce((acc, session) => {
      const category = session.category || 'UNCATEGORIZED';
      if (!acc[category]) {
        acc[category] = { count: 0, totalValue: 0, totalSavings: 0 };
      }
      acc[category].count++;
      acc[category].totalValue += session.basePrice || 0;
      
      if (session.status === 'COMPLETED' && session.basePrice && session.lowestBid) {
        const savings = Math.max(0, session.basePrice - session.lowestBid);
        acc[category].totalSavings += savings;
      }
      return acc;
    }, {} as Record<string, { count: number; totalValue: number; totalSavings: number }>);

    // Calculate performance metrics
    const completedSessions = sessions.filter(s => s.status === 'COMPLETED');
    const successRate = sessions.length > 0 ? (completedSessions.length / sessions.length) * 100 : 0;

    return {
      timeRange,
      summary: {
        totalSessions: sessions.length,
        completedSessions: completedSessions.length,
        successRate: Math.round(successRate * 100) / 100,
      },
      statusBreakdown,
      categoryBreakdown,
    };
  }

  /**
   * Get detailed management data for a specific session
   */
  async getSessionManagementDetails(sessionId: string) {
    const session = await this.prisma.bidSession.findUnique({
      where: { id: sessionId },
      include: {
        bidders: {
          include: {
            registeredBidder: true,
            bids: {
              orderBy: { timestamp: 'desc' },
              take: 5, // Last 5 bids per bidder
            }
          }
        },
        bids: {
          include: { bidder: true },
          orderBy: { timestamp: 'desc' },
          take: 20, // Recent 20 bids
        }
      }
    });

    if (!session) {
      throw new Error('Session not found');
    }

    // Calculate additional metrics
    const basePrice = session.basePrice || 0;
    const lowestBid = session.lowestBid || basePrice;
    const savingsAmount = Math.max(0, basePrice - lowestBid);
    const savingsPercentage = basePrice > 0 ? (savingsAmount / basePrice) * 100 : 0;

    let duration: number | undefined;
    if (session.startTime && session.endTime) {
      duration = Math.floor((session.endTime.getTime() - session.startTime.getTime()) / (1000 * 60));
    }

    // Bidder performance analysis
    const bidderPerformance = session.bidders.map(bidder => ({
      id: bidder.id,
      name: bidder.name,
      email: bidder.email,
      companyName: bidder.companyName,
      totalBids: bidder.totalBids,
      lowestBid: bidder.bids.length > 0 
        ? Math.min(...bidder.bids.map(b => b.amount))
        : null,
      lastBidAt: bidder.lastBidAt,
      recentBids: bidder.bids.map(bid => ({
        id: bid.id,
        amount: bid.amount,
        timestamp: bid.timestamp,
      }))
    }));

    return {
      sessionDetails: {
        id: session.id,
        title: session.title,
        description: session.description,
        category: session.category,
        status: session.status,
        basePrice: session.basePrice,
        lowestBid: session.lowestBid,
        highestBid: session.highestBid,
        averageBid: session.averageBid,
        totalBidders: session.totalBidders,
        totalBids: session.totalBids,
        savingsAmount: Math.round(savingsAmount * 100) / 100,
        savingsPercentage: Math.round(savingsPercentage * 100) / 100,
        createdAt: session.createdAt,
        startTime: session.startTime,
        endTime: session.endTime,
        duration,
      },
      bidderPerformance,
      recentActivity: session.bids.map(bid => ({
        id: bid.id,
        bidderName: bid.bidder.name,
        amount: bid.amount,
        timestamp: bid.timestamp,
      }))
    };
  }

  /**
   * Get performance metrics grouped by different criteria
   */
  async getBidPerformanceMetrics(groupBy: string) {
    const sessions = await this.prisma.bidSession.findMany({
      where: { status: 'COMPLETED' },
      select: {
        id: true,
        category: true,
        basePrice: true,
        lowestBid: true,
        totalBidders: true,
        totalBids: true,
        createdAt: true,
      }
    });

    let groupedData: Record<string, any> = {};

    switch (groupBy) {
      case 'category':
        groupedData = sessions.reduce((acc, session) => {
          const category = session.category || 'UNCATEGORIZED';
          if (!acc[category]) {
            acc[category] = {
              sessions: 0,
              totalSavings: 0,
              averageParticipation: 0,
              totalParticipants: 0,
            };
          }
          
          acc[category].sessions++;
          acc[category].totalParticipants += session.totalBidders;
          
          if (session.basePrice && session.lowestBid) {
            const savings = Math.max(0, session.basePrice - session.lowestBid);
            acc[category].totalSavings += savings;
          }
          
          return acc;
        }, {});
        break;

      case 'month':
        groupedData = sessions.reduce((acc, session) => {
          const monthKey = session.createdAt.toISOString().substring(0, 7); // YYYY-MM
          if (!acc[monthKey]) {
            acc[monthKey] = {
              sessions: 0,
              totalSavings: 0,
              totalParticipants: 0,
            };
          }
          
          acc[monthKey].sessions++;
          acc[monthKey].totalParticipants += session.totalBidders;
          
          if (session.basePrice && session.lowestBid) {
            const savings = Math.max(0, session.basePrice - session.lowestBid);
            acc[monthKey].totalSavings += savings;
          }
          
          return acc;
        }, {});
        break;

      default:
        groupedData = { all: { sessions: sessions.length } };
    }

    // Calculate averages for each group
    Object.keys(groupedData).forEach(key => {
      const group = groupedData[key];
      if (group.sessions > 0) {
        group.averageParticipation = Math.round((group.totalParticipants / group.sessions) * 100) / 100;
        group.averageSavings = Math.round((group.totalSavings / group.sessions) * 100) / 100;
        group.totalSavings = Math.round(group.totalSavings * 100) / 100;
      }
    });

    return {
      groupBy,
      data: groupedData,
    };
  }
}