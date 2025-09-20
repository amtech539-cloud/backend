import { Controller, Get, Param, ParseIntPipe, Query, HttpException, HttpStatus } from '@nestjs/common';
import { AnalyticsService, SessionAnalytics, OverallAnalytics } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('session/:id')
  async getSessionAnalytics(
    @Param('id') sessionId: string,
  ): Promise<SessionAnalytics> {
    try {
      return await this.analyticsService.getSessionAnalytics(sessionId);
    } catch (error) {
      throw new HttpException(
        'Failed to fetch session analytics',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('overall')
  async getOverallAnalytics(
    @Query('days') days?: string,
  ): Promise<OverallAnalytics> {
    try {
      // Note: The service method doesn't accept days parameter yet
      // This is a placeholder for future enhancement
      return await this.analyticsService.getOverallAnalytics();
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        'Failed to fetch overall analytics',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('top-bidders')
  async getTopBidders(@Query('limit') limit?: string) {
    try {
      const limitCount = limit ? parseInt(limit, 10) : 10;
      if (isNaN(limitCount) || limitCount <= 0) {
        throw new HttpException('Invalid limit parameter', HttpStatus.BAD_REQUEST);
      }
      
      const overallAnalytics = await this.analyticsService.getOverallAnalytics();
      return {
        topBidders: overallAnalytics.topPerformers.slice(0, limitCount),
        message: `Top ${limitCount} bidders from analytics data`,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        'Failed to fetch top bidders',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('session/:id/winners')
  async getSessionWinners(
    @Param('id') sessionId: string,
  ) {
    try {
      const analytics = await this.analyticsService.getSessionAnalytics(sessionId);
      return {
        winners: analytics.topBidders.slice(0, 10), // Top 10 lowest bidders
        totalBids: analytics.sessionDetails.totalBids,
        sessionStatus: analytics.sessionDetails.status,
        message: 'Top 10 lowest bidders (winners in reverse bidding)',
      };
    } catch (error) {
      throw new HttpException(
        'Failed to fetch session winners',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('trends')
  async getBiddingTrends(@Query('days') days?: string) {
    try {
      // Note: Days parameter is currently not used by the service
      const analytics = await this.analyticsService.getOverallAnalytics();
      return {
        trends: analytics.sessionTrends,
        topPerformers: analytics.topPerformers,
        categoryAnalytics: analytics.categoryAnalytics,
        totalSessions: analytics.totalSessions,
        totalBids: analytics.totalBids,
        message: `Bidding trends and analytics data`,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        'Failed to fetch bidding trends',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
