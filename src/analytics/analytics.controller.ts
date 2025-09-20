import { Controller, Get, Param, ParseIntPipe, Query, HttpException, HttpStatus } from '@nestjs/common';
import { AnalyticsService, SessionAnalytics, OverallAnalytics } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  /**
   * GET /analytics/overview
   * Returns comprehensive overview analytics
   * ?timeRange=30d|90d|1y (optional, defaults to 30d)
   */
  @Get('overview')
  async getOverviewAnalytics(@Query('timeRange') timeRange?: string) {
    try {
      return await this.analyticsService.getOverallAnalytics();
    } catch (error) {
      throw new HttpException(
        'Failed to fetch overview analytics',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /analytics/sessions/completed
   * Returns completed sessions with savings analytics
   * ?timeRange=30d&limit=20&offset=0&sortBy=savings&sortOrder=desc
   */
  @Get('sessions/completed')
  async getCompletedSessionsAnalytics(
    @Query('timeRange') timeRange?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
  ) {
    try {
      return await this.analyticsService.getCompletedSessionsAnalytics({
        timeRange: timeRange || '30d',
        limit: limit ? parseInt(limit) : 20,
        offset: offset ? parseInt(offset) : 0,
        sortBy: sortBy || 'createdAt',
        sortOrder: sortOrder === 'asc' ? 'asc' : 'desc',
      });
    } catch (error) {
      throw new HttpException(
        'Failed to fetch completed sessions analytics',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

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

  /**
   * GET /analytics/bidders/top
   * Returns top performing bidders based on wins, savings, or participation
   * ?timeRange=30d&limit=10&metric=wins|savings|participation
   */
  @Get('bidders/top')
  async getTopBiddersAnalytics(
    @Query('timeRange') timeRange?: string,
    @Query('limit') limit?: string,
    @Query('metric') metric?: string,
  ) {
    try {
      return await this.analyticsService.getTopBiddersAnalytics({
        timeRange: timeRange || '30d',
        limit: limit ? parseInt(limit) : 10,
        metric: metric || 'wins',
      });
    } catch (error) {
      throw new HttpException(
        'Failed to fetch top bidders analytics',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /analytics/bidders/consistent
   * Returns bidders who participate regularly
   * ?timeRange=30d&minParticipation=3
   */
  @Get('bidders/consistent')
  async getConsistentBiddersAnalytics(
    @Query('timeRange') timeRange?: string,
    @Query('minParticipation') minParticipation?: string,
  ) {
    try {
      return await this.analyticsService.getConsistentBiddersAnalytics({
        timeRange: timeRange || '30d',
        minParticipation: minParticipation ? parseInt(minParticipation) : 3,
      });
    } catch (error) {
      throw new HttpException(
        'Failed to fetch consistent bidders analytics',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /analytics/savings
   * Returns savings analytics across all completed sessions
   * ?timeRange=30d&groupBy=day|week|month
   */
  @Get('savings')
  async getSavingsAnalytics(
    @Query('timeRange') timeRange?: string,
    @Query('groupBy') groupBy?: string,
  ) {
    try {
      return await this.analyticsService.getSavingsAnalytics({
        timeRange: timeRange || '30d',
        groupBy: groupBy || 'week',
      });
    } catch (error) {
      throw new HttpException(
        'Failed to fetch savings analytics',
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

  /**
   * GET /analytics/trends/monthly
   * Returns monthly trends for charts
   * ?months=6|12|24
   */
  @Get('trends/monthly')
  async getMonthlyTrends(@Query('months') months?: string) {
    try {
      return await this.analyticsService.getMonthlyTrends(
        months ? parseInt(months) : 12,
      );
    } catch (error) {
      throw new HttpException(
        'Failed to fetch monthly trends',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /analytics/categories
   * Returns analytics grouped by session categories
   * ?timeRange=30d
   */
  @Get('categories')
  async getCategoryAnalytics(@Query('timeRange') timeRange?: string) {
    try {
      return await this.analyticsService.getCategoryAnalytics(timeRange || '30d');
    } catch (error) {
      throw new HttpException(
        'Failed to fetch category analytics',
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

  /**
   * GET /analytics/charts/bid-progression
   * Returns bid progression data for line charts
   * Shows how bids decrease over time in completed sessions
   */
  @Get('charts/bid-progression')
  async getBidProgressionChartData(
    @Query('sessionId') sessionId?: string,
    @Query('limit') limit?: string,
  ) {
    try {
      return await this.analyticsService.getBidProgressionChartData({
        sessionId: sessionId,
        limit: limit ? parseInt(limit) : 5, // Default to 5 recent sessions
      });
    } catch (error) {
      throw new HttpException(
        'Failed to fetch bid progression chart data',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /analytics/charts/base-vs-final-price
   * Returns comparison data for base price vs final winning price
   * Perfect for bar charts showing savings
   */
  @Get('charts/base-vs-final-price')
  async getBasePriceVsFinalPriceChart(@Query('timeRange') timeRange?: string) {
    try {
      return await this.analyticsService.getBasePriceVsFinalPriceChart(
        timeRange || '30d'
      );
    } catch (error) {
      throw new HttpException(
        'Failed to fetch base vs final price chart data',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /analytics/charts/bidder-participation
   * Returns bidder participation data for pie charts
   * Shows distribution of bids across different bidders
   */
  @Get('charts/bidder-participation')
  async getBidderParticipationChart(@Query('timeRange') timeRange?: string) {
    try {
      return await this.analyticsService.getBidderParticipationChart(
        timeRange || '30d'
      );
    } catch (error) {
      throw new HttpException(
        'Failed to fetch bidder participation chart data',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /analytics/charts/hourly-activity
   * Returns hourly bidding activity for heatmaps or bar charts
   * Shows when bidders are most active
   */
  @Get('charts/hourly-activity')
  async getHourlyActivityChart(@Query('timeRange') timeRange?: string) {
    try {
      return await this.analyticsService.getHourlyActivityChart(
        timeRange || '7d'
      );
    } catch (error) {
      throw new HttpException(
        'Failed to fetch hourly activity chart data',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /analytics/charts/session-profitability
   * Returns session profitability analysis
   * Shows which types of sessions generate the most savings
   */
  @Get('charts/session-profitability')
  async getSessionProfitabilityChart(@Query('timeRange') timeRange?: string) {
    try {
      return await this.analyticsService.getSessionProfitabilityChart(
        timeRange || '30d'
      );
    } catch (error) {
      throw new HttpException(
        'Failed to fetch session profitability chart data',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
