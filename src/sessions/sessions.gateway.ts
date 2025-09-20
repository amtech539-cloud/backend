import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';

// ===== PHASE 2: ADMIN DASHBOARD INTERFACES =====

export interface AdminSessionInfo {
  id: string;
  title: string;
  description?: string;
  status: string;
  startTime: Date;
  endTime?: Date;
  maxParticipants?: number;
  currentParticipants: number;
}

export interface AdminSessionStats {
  totalBids: number;
  totalBidders: number;
  activeBidders: number;
  averageBidAmount: number;
  lowestBid: number | null;
  highestBid: number | null;
  lastBidTime: Date | null;
}

export interface AdminActivityItem {
  id: string;
  type: 'bid_placed' | 'bidder_joined' | 'bidder_left' | 'session_started' | 'session_ended';
  bidderId: string;
  bidderName: string;
  amount?: number;
  timestamp: Date;
  message: string;
}

export interface AdminLeaderboardEntry {
  rank: number;
  bidderId: string;
  bidderName: string;
  lowestBid: number;
  totalBids: number;
  lastBidTime: Date | null;
  bidHistory: {
    id: string;
    amount: number;
    timestamp: Date;
  }[];
}

export interface AdminDashboardData {
  sessionInfo: AdminSessionInfo;
  leaderboard: AdminLeaderboardEntry[];
  sessionStats: AdminSessionStats;
  recentActivity: AdminActivityItem[];
}

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
@Injectable()
export class SessionsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(SessionsGateway.name);
  
  // Track active bidders per session
  private activeBidders = new Map<string, Set<string>>(); // sessionId -> Set of bidderIds

  constructor(private prisma: PrismaService) {}

  async handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  async handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    
    // Remove bidder from active tracking when they disconnect
    const { sessionId, bidderId, bidderName } = client.data;
    if (sessionId && bidderId) {
      const sessionBidders = this.activeBidders.get(sessionId);
      if (sessionBidders) {
        sessionBidders.delete(bidderId);
        
        // Notify remaining clients about bidder leaving
        const activeBiddersCount = sessionBidders.size;
        this.server.to(`session:${sessionId}`).emit('bidder_left', {
          bidderId,
          bidderName,
          activeBiddersCount,
          sessionId, // Add sessionId for admin panel filtering
        });
        
        this.logger.log(`Bidder ${bidderId} removed from active tracking for session ${sessionId}`);
      }
    }
  }

  @SubscribeMessage('join_session')
  async handleJoinSession(
    @MessageBody() data: { sessionId: string; bidderId: string },
    @ConnectedSocket() client: Socket,
  ) {
    try {
      const { sessionId, bidderId } = data;

      // Verify session exists and is active
      const session = await this.prisma.bidSession.findUnique({
        where: { id: sessionId },
      });

      if (!session) {
        client.emit('error', { message: 'Session not found' });
        return;
      }

      // Verify bidder exists in this session
      const bidder = await this.prisma.bidder.findUnique({
        where: { id: bidderId },
        include: { registeredBidder: true },
      });

      if (!bidder || bidder.sessionId !== sessionId) {
        client.emit('error', { message: 'Bidder not found in this session' });
        return;
      }

      // Join the session room
      await client.join(`session:${sessionId}`);
      
      // Store bidder info in socket
      client.data.sessionId = sessionId;
      client.data.bidderId = bidderId;
      client.data.bidderName = bidder.name || 'Anonymous';

      // Track active bidders
      if (!this.activeBidders.has(sessionId)) {
        this.activeBidders.set(sessionId, new Set());
      }
      const sessionBidders = this.activeBidders.get(sessionId);
      sessionBidders?.add(bidderId);

      // Get current active bidders count
      const activeBiddersCount = sessionBidders?.size || 0;

      // Notify client of successful join
      client.emit('joined_session', {
        sessionId,
        bidderId,
        session,
      });

      // Notify all clients in session about new bidder (including admin monitors)
      this.server.to(`session:${sessionId}`).emit('bidder_joined', {
        bidderId,
        bidderName: client.data.bidderName,
        activeBiddersCount,
        sessionId, // Add sessionId for admin panel filtering
      });

      this.logger.log(`Bidder ${bidderId} joined session ${sessionId}`);
    } catch (error) {
      this.logger.error('Error joining session:', error);
      client.emit('error', { message: 'Failed to join session' });
    }
  }

  @SubscribeMessage('admin_monitor_session')
  async handleAdminMonitor(
    @MessageBody() data: { sessionId: string },
    @ConnectedSocket() client: Socket,
  ) {
    try {
      const { sessionId } = data;

      // Verify session exists
      const session = await this.prisma.bidSession.findUnique({
        where: { id: sessionId },
      });

      if (!session) {
        client.emit('error', { message: 'Session not found' });
        return;
      }

      // Join admin to session room for monitoring
      await client.join(`session:${sessionId}`);
      
      // Store session info in socket for admin
      client.data.monitoringSessionId = sessionId;
      client.data.isAdmin = true;

      // Get current active bidders count
      const activeBiddersCount = this.activeBidders.get(sessionId)?.size || 0;

      // Send current session status to admin
      client.emit('admin_joined_monitoring', {
        sessionId,
        session,
        activeBiddersCount,
      });

      this.logger.log(`Admin monitoring session ${sessionId}`);
    } catch (error) {
      this.logger.error('Error joining admin monitoring:', error);
      client.emit('error', { message: 'Failed to monitor session' });
    }
  }

  @SubscribeMessage('leave_session')
  async handleLeaveSession(@ConnectedSocket() client: Socket) {
    const { sessionId, bidderId, bidderName } = client.data;

    if (sessionId) {
      await client.leave(`session:${sessionId}`);

      // Remove from active bidders tracking
      const sessionBidders = this.activeBidders.get(sessionId);
      if (sessionBidders && bidderId) {
        sessionBidders.delete(bidderId);
        
        // Get updated active bidders count
        const activeBiddersCount = sessionBidders.size;

        // Notify remaining clients
        this.server.to(`session:${sessionId}`).emit('bidder_left', {
          bidderId,
          bidderName,
          activeBiddersCount,
          sessionId, // Add sessionId for admin panel filtering
        });
      }

      this.logger.log(`Bidder ${bidderId} left session ${sessionId}`);
    }
  }

  // Method to notify about new bids (called from BidsService)
  async notifyNewBid(sessionId: string, bid: any) {
    const bidWithBidder = await this.prisma.bid.findUnique({
      where: { id: bid.id },
      include: {
        bidder: {
          include: { registeredBidder: true },
        },
      },
    });

    if (!bidWithBidder) {
      this.logger.error(`Bid with ID ${bid.id} not found`);
      return;
    }

    this.server.to(`session:${sessionId}`).emit('new_bid', {
      id: bidWithBidder.id,
      amount: bidWithBidder.amount,
      timestamp: bidWithBidder.timestamp,
      bidderName: bidWithBidder.bidder.name || 'Anonymous',
      bidderId: bidWithBidder.bidderId,
      sessionId, // Add sessionId for admin panel filtering
    });

    this.logger.log(`New bid notification sent for session ${sessionId}`);
  }

  // Method to notify about session status changes
  async notifySessionStatus(sessionId: string, status: string, data?: any) {
    this.server.to(`session:${sessionId}`).emit('session_status_changed', {
      status,
      timestamp: new Date(),
      ...data,
    });

    // If session is completed/stopped, disconnect all clients and clear active bidders
    if (status === 'COMPLETED') {
      const sockets = await this.server.in(`session:${sessionId}`).fetchSockets();
      sockets.forEach(socket => {
        socket.emit('session_ended', {
          message: 'Session has been ended. You will be disconnected.',
          status,
          ...data
        });
        // Disconnect the socket after a brief delay to allow message delivery
        setTimeout(() => {
          socket.disconnect(true);
        }, 1000);
      });
      
      // Clear active bidders for this session
      this.activeBidders.delete(sessionId);
    }

    this.logger.log(`Session ${sessionId} status changed to ${status}`);
  }

  // Method to send timer updates
  async sendTimerUpdate(sessionId: string, timeRemaining: number) {
    this.server.to(`session:${sessionId}`).emit('timer_update', {
      timeRemaining,
      timestamp: new Date(),
    });
  }

  // Send rank update to a specific bidder in a session room
sendRankUpdate(bidderId: string, rank: number, sessionId: string) {
  this.server.to(`${sessionId}:${bidderId}`).emit('rank_update', { yourRank: rank });
}

  // ===== PHASE 2: ADMIN DASHBOARD WEBSOCKET EVENTS =====
  
  /**
   * Phase 2: Send comprehensive admin dashboard update
   * This runs parallel to existing bidder events
   */
  async sendAdminDashboardUpdate(sessionId: string, adminData: AdminDashboardData) {
    // Send to admin room only (separate from bidders)
    this.server.to(`admin:${sessionId}`).emit('admin_dashboard_update', {
      type: 'ADMIN_DASHBOARD_UPDATE',
      sessionId,
      timestamp: new Date(),
      data: adminData
    });

    this.logger.debug(`Admin dashboard update sent for session ${sessionId}`);
  }

  /**
   * Phase 2: Send admin-specific session statistics
   */
  async sendAdminSessionStats(sessionId: string, stats: AdminSessionStats) {
    this.server.to(`admin:${sessionId}`).emit('admin_session_stats', {
      type: 'ADMIN_SESSION_STATS',
      sessionId,
      timestamp: new Date(),
      stats
    });
  }

  /**
   * Phase 2: Send real-time activity feed to admin
   */
  async sendAdminActivityFeed(sessionId: string, activity: AdminActivityItem) {
    this.server.to(`admin:${sessionId}`).emit('admin_activity_feed', {
      type: 'ADMIN_ACTIVITY_FEED',
      sessionId,
      timestamp: new Date(),
      activity
    });
  }

  /**
   * Phase 2: Enhanced admin monitoring with separate room
   */
  @SubscribeMessage('admin_monitor_enhanced')
  async handleEnhancedAdminMonitor(
    @MessageBody() data: { sessionId: string },
    @ConnectedSocket() client: Socket,
  ) {
    try {
      const { sessionId } = data;

      // Verify session exists
      const session = await this.prisma.bidSession.findUnique({
        where: { id: sessionId },
        include: {
          bidders: { include: { registeredBidder: true } },
          bids: { include: { bidder: true }, orderBy: { timestamp: 'desc' } }
        }
      });

      if (!session) {
        client.emit('error', { message: 'Session not found' });
        return;
      }

      // Join dedicated admin room (separate from bidders)
      await client.join(`admin:${sessionId}`);
      
      // Store admin session info
      client.data.adminMonitoringSessionId = sessionId;
      client.data.isEnhancedAdmin = true;

      // Send initial comprehensive admin dashboard data
      const initialAdminData: AdminDashboardData = {
        sessionInfo: {
          id: session.id,
          title: session.title,
          description: session.description || undefined,
          status: session.status,
          startTime: session.createdAt, // Using createdAt as session doesn't have startTime
          endTime: undefined, // Session doesn't have endTime field
          maxParticipants: undefined, // Session doesn't have maxParticipants
          currentParticipants: session.bidders.length
        },
        leaderboard: [], // Will be populated by leaderboard service
        sessionStats: {
          totalBids: session.bids.length,
          totalBidders: session.bidders.length,
          activeBidders: this.activeBidders.get(sessionId)?.size || 0,
          averageBidAmount: session.bids.length > 0 ? 
            session.bids.reduce((sum, bid) => sum + bid.amount, 0) / session.bids.length : 0,
          lowestBid: session.bids.length > 0 ? Math.min(...session.bids.map(b => b.amount)) : null,
          highestBid: session.bids.length > 0 ? Math.max(...session.bids.map(b => b.amount)) : null,
          lastBidTime: session.bids.length > 0 ? session.bids[0].timestamp : null
        },
        recentActivity: session.bids.slice(0, 10).map(bid => ({
          id: bid.id,
          type: 'bid_placed',
          bidderId: bid.bidderId,
          bidderName: bid.bidder.name,
          amount: bid.amount,
          timestamp: bid.timestamp,
          message: `${bid.bidder.name} placed bid of ₹${bid.amount}`
        }))
      };

      // Send initial data to admin
      client.emit('admin_enhanced_joined', {
        sessionId,
        initialData: initialAdminData
      });

      this.logger.log(`Enhanced admin monitoring started for session ${sessionId}`);
    } catch (error) {
      this.logger.error('Error in enhanced admin monitoring:', error);
      client.emit('error', { message: 'Failed to start enhanced monitoring' });
    }
  }
}
