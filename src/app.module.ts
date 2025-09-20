import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { CacheModule } from '@nestjs/cache-manager';
import { APP_GUARD } from '@nestjs/core';
import { join } from 'path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { BidsModule } from './bids/bids.module';
import { BiddersModule } from './bidders/bidders.module';
import { PrismaModule } from 'prisma/prisma.module';
import { SessionsModule } from './sessions/sessions.module';
import { StaticController } from './static/static.controller';
import { AuthModule } from './auth/auth.module';
import { DocumentsModule } from './documents/documents.module';
import { AnalyticsModule } from './analytics/analytics.module';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    // Phase 1: Rate limiting to prevent API hammering
    ThrottlerModule.forRoot([{
      ttl: 1000, // 1 second window
      limit: 5, // Maximum 5 requests per second per IP
    }]),
    // Phase 1: Response caching to reduce redundant calculations
    CacheModule.register({
      isGlobal: true,
      ttl: 1000, // 1 second cache for high-frequency APIs
    }),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', '..', 'public'),
      serveRoot: '/',
    }),
    BidsModule, 
    BiddersModule,
    PrismaModule, 
    SessionsModule, 
    AuthModule, 
    DocumentsModule,
    AnalyticsModule
  ],
  controllers: [AppController, StaticController],
  providers: [
    AppService,
    // Phase 1: Apply rate limiting globally
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
