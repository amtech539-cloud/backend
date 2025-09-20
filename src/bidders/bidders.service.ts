import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateBidderDto } from './dto/create-bidder.dto';
import { PrismaService } from 'prisma/prisma.service';
import { SessionStatus } from '@prisma/client';

@Injectable()
export class BiddersService {
  constructor (private prisma: PrismaService){}

  async verifyAndJoin(sessionId: string, verificationData: { 
    name: string; 
    email: string; 
    phone: string; 
    companyName?: string; 
    gstNumber?: string; 
    panNumber?: string; 
  }) {
    // Check if session exists and is active
    const session = await this.prisma.bidSession.findUnique({ where: { id: sessionId } });
    if (!session) throw new NotFoundException('Bid session not found');
    if (session.status !== SessionStatus.ACTIVE) throw new BadRequestException('Session is not active');

    // Check if session has reached max bidders limit
    if (session.maxBidders) {
      const currentBidders = await this.prisma.bidder.count({ where: { sessionId } });
      if (currentBidders >= session.maxBidders) {
        throw new BadRequestException('Session has reached maximum bidders limit');
      }
    }

    // Check if bidder already joined this session with this email
    const existingParticipation = await this.prisma.bidder.findFirst({
      where: {
        sessionId,
        email: verificationData.email,
      },
    });

    if (existingParticipation) {
      return {
        message: 'Already joined this session',
        bidder: existingParticipation
      };
    }

    // Create bidder participation record with detailed information
    const bidder = await this.prisma.bidder.create({
      data: {
        sessionId,
        name: verificationData.name,
        email: verificationData.email,
        phone: verificationData.phone,
        companyName: verificationData.companyName,
        gstNumber: verificationData.gstNumber,
        panNumber: verificationData.panNumber,
        verified: true,
        joinedAt: new Date(),
      },
    });

    // Update session bidder count
    await this.prisma.bidSession.update({
      where: { id: sessionId },
      data: {
        totalBidders: {
          increment: 1
        }
      }
    });

    return {
      message: 'Successfully joined the bidding session',
      bidder,
      session
    };
  }


  findAllBySession(sessionId:string){
    return this.prisma.bidder.findMany({where: {sessionId}});
  }
}
