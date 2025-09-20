import { Controller, Get, Query, Param, HttpException, HttpStatus } from '@nestjs/common';
import { BidManagementService } from './bid-management.service';

@Controller('bid-management')
export class BidManagementController {
  constructor(private readonly bidManagementService: BidManagementService) {}

  /**
   * GET /bid-management/sessions
   * Returns all bid sessions with management data for the table
   * ?status=ACTIVE|COMPLETED|ALL&sortBy=createdAt&sortOrder=desc&limit=50&offset=0
   */
  @Get('sessions')
  async getBidSessionsForManagement(
    @Query('status') status?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    try {
      return await this.bidManagementService.getBidSessionsForManagement({
        status: status || 'ALL',
        sortBy: sortBy || 'createdAt',
        sortOrder: (sortOrder as 'asc' | 'desc') || 'desc',
        limit: limit ? parseInt(limit) : 50,
        offset: offset ? parseInt(offset) : 0,
      });
    } catch (error) {
      throw new HttpException(
        'Failed to fetch bid sessions for management',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /bid-management/summary
   * Returns summary cards data for bid management dashboard
   */
  @Get('summary')
  async getBidManagementSummary() {
    try {
      return await this.bidManagementService.getBidManagementSummary();
    } catch (error) {
      throw new HttpException(
        'Failed to fetch bid management summary',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /bid-management/stats
   * Returns detailed statistics for bid management
   * ?timeRange=30d|90d|1y|all
   */
  @Get('stats')
  async getBidManagementStats(@Query('timeRange') timeRange?: string) {
    try {
      return await this.bidManagementService.getBidManagementStats(
        timeRange || '30d'
      );
    } catch (error) {
      throw new HttpException(
        'Failed to fetch bid management stats',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /bid-management/sessions/:sessionId/details
   * Returns detailed management data for a specific session
   */
  @Get('sessions/:sessionId/details')
  async getSessionManagementDetails(@Param('sessionId') sessionId: string) {
    try {
      if (!sessionId) {
        throw new HttpException(
          'Session ID is required',
          HttpStatus.BAD_REQUEST,
        );
      }
      return await this.bidManagementService.getSessionManagementDetails(sessionId);
    } catch (error) {
      if (error.message === 'Session not found') {
        throw new HttpException(
          'Session not found',
          HttpStatus.NOT_FOUND,
        );
      }
      throw new HttpException(
        'Failed to fetch session management details',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * GET /bid-management/performance
   * Returns performance metrics for all sessions
   * ?groupBy=category|month|status
   */
  @Get('performance')
  async getBidPerformanceMetrics(@Query('groupBy') groupBy?: string) {
    try {
      return await this.bidManagementService.getBidPerformanceMetrics(
        groupBy || 'category'
      );
    } catch (error) {
      throw new HttpException(
        'Failed to fetch bid performance metrics',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}