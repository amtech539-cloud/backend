import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseInterceptors } from '@nestjs/common';
import { CacheInterceptor, CacheKey, CacheTTL } from '@nestjs/cache-manager';
import { SessionsService } from './sessions.service';
import { StartSessionDto } from './dto/start-session.dto';
import { UpdateSessionDto } from './dto/update-session.dto';

@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post('start')
  start(@Body() dto: StartSessionDto) {
    return this.sessionsService.start(dto);
  }

  @Get()
  findAll() {
    return this.sessionsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.sessionsService.findOne(id);
  }

  @Get(':id/info')
  @UseInterceptors(CacheInterceptor)
  @CacheTTL(1000) // Phase 1: Cache session info for 1 second
  async getSessionInfo(
    @Param('id') id: string,
    @Query('bidderId') bidderId?: string
  ) {
    return this.sessionsService.getSessionInfo(id, bidderId);
  }

  @Post(':id/end')
  end(@Param('id') id: string) {
    return this.sessionsService.end(id);
  }

  @Post(':id/stop')
  stop(@Param('id') id: string, @Body() body: { adminNotes?: string }) {
    return this.sessionsService.stopSession(id, body.adminNotes);
  }

  @Get(':id/analytics')
  getAnalytics(@Param('id') id: string) {
    return this.sessionsService.getSessionAnalytics(id);
  }

  @Get(':id/leaderboard')
  @UseInterceptors(CacheInterceptor)
  @CacheTTL(1000) // Phase 1: Cache leaderboard for 1 second
  async getLeaderboard(@Param('id') id: string) {
    return this.sessionsService.getLeaderboard(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateSessionDto: UpdateSessionDto) {
    return this.sessionsService.update(+id, updateSessionDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.sessionsService.remove(+id);
  }

  // ===== PHASE 2: ADMIN DASHBOARD OPTIMIZED ENDPOINTS =====
  
  @Get(':id/admin-dashboard')
  @UseInterceptors(CacheInterceptor)
  @CacheTTL(2000) // Phase 2: Cache admin dashboard for 2 seconds (more comprehensive data)
  async getAdminDashboard(@Param('id') id: string) {
    return this.sessionsService.getAdminDashboardData(id);
  }
}
