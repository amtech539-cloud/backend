import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { UploadDocumentDto } from './dto/upload-document.dto';
import { VerifyDocumentDto } from './dto/verify-document.dto';
import { VerificationStatus, RequestStatus, DocumentType } from '@prisma/client';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';

@Injectable()
export class DocumentsService {
  constructor(private prisma: PrismaService) {}

  async uploadDocument(
    file: Express.Multer.File,
    dto: UploadDocumentDto,
    userId: string,
  ) {
    // Validate file
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    // Check file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException('File size cannot exceed 10MB');
    }

    // Check file type
    const allowedTypes = [
      'image/jpeg', 
      'image/png', 
      'image/jpg',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    if (!allowedTypes.includes(file.mimetype)) {
      throw new BadRequestException('Only JPEG, PNG, JPG, PDF, DOC, and DOCX files are allowed');
    }

    // If requestId is provided, validate the document request
    let documentRequest: any = null;
    if (dto.requestId) {
      documentRequest = await this.prisma.documentRequest.findFirst({
        where: {
          id: dto.requestId,
          registeredBidderId: userId,
          requestStatus: RequestStatus.PENDING,
        },
      });

      if (!documentRequest) {
        throw new BadRequestException('Invalid or expired document request');
      }

      // Check if deadline has passed
      if (new Date() > documentRequest.deadline) {
        throw new BadRequestException('Document upload deadline has passed');
      }
    }

    // Save file to Desktop folder
    const desktopPath = path.join(os.homedir(), 'Desktop', 'reverse-bidding-documents');
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}${path.extname(file.originalname)}`;
    const filePath = path.join(desktopPath, fileName);
    
    // Ensure directory exists
    if (!fs.existsSync(desktopPath)) {
      fs.mkdirSync(desktopPath, { recursive: true });
    }

    fs.writeFileSync(filePath, file.buffer);

    // Create document record
    const document = await this.prisma.document.create({
      data: {
        fileName,
        originalName: file.originalname,
        filePath,
        fileSize: file.size,
        mimeType: file.mimetype,
        documentType: dto.documentType,
        uploadedBy: userId,
        requestId: dto.requestId,
        verificationStatus: VerificationStatus.PENDING,
      },
      include: {
        registeredBidder: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Update document request if applicable
    if (dto.requestId) {
      await this.updateDocumentRequestStatus(dto.requestId);
    }

    return {
      ...document,
      message: `Document uploaded successfully. Saved to: ${desktopPath}`,
    };
  }

  async findOrCreateRegisteredBidder(email: string, name: string) {
    // Try to find existing bidder
    let registeredBidder = await this.prisma.registeredBidder.findUnique({
      where: { email },
    });

    // If not found, create new one
    if (!registeredBidder) {
      registeredBidder = await this.prisma.registeredBidder.create({
        data: {
          email,
          name,
          phone: '', // Will be updated later
          verified: false,
          verificationStatus: VerificationStatus.PENDING,
        },
      });
    }

    return registeredBidder;
  }

  async getMyDocuments(userId: string) {
    return this.prisma.document.findMany({
      where: { uploadedBy: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        documentRequest: {
          include: {
            session: {
              select: {
                id: true,
                title: true,
                status: true,
              },
            },
          },
        },
      },
    });
  }

  async getDocumentRequests(userId: string) {
    return this.prisma.documentRequest.findMany({
      where: { registeredBidderId: userId },
      include: {
        session: {
          select: {
            id: true,
            title: true,
            status: true,
          },
        },
        documents: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getPendingDocumentsForAdmin() {
    return this.prisma.document.findMany({
      where: {
        verificationStatus: VerificationStatus.PENDING,
      },
      include: {
        registeredBidder: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        documentRequest: {
          include: {
            session: {
              select: {
                id: true,
                title: true,
                status: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getAllDocumentsForAdmin() {
    return this.prisma.document.findMany({
      include: {
        registeredBidder: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        documentRequest: {
          include: {
            session: {
              select: {
                id: true,
                title: true,
                status: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getBidderDocuments(bidderId: string) {
    return this.prisma.document.findMany({
      where: { uploadedBy: bidderId },
      include: {
        registeredBidder: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        documentRequest: {
          include: {
            session: {
              select: {
                id: true,
                title: true,
                status: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async verifyDocument(documentId: string, dto: VerifyDocumentDto, adminId: string) {
    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
      include: {
        registeredBidder: true,
        documentRequest: true,
      },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    // Update document verification status
    const updatedDocument = await this.prisma.document.update({
      where: { id: documentId },
      data: {
        verificationStatus: dto.verificationStatus,
        adminNotes: dto.adminNotes,
        verifiedBy: adminId,
        verifiedAt: new Date(),
      },
    });

    // Update bidder's overall verification status if all documents are verified
    if (dto.verificationStatus === VerificationStatus.VERIFIED) {
      await this.updateBidderVerificationStatus(document.uploadedBy);
    }

    // Update document request status if applicable
    if (document.requestId) {
      await this.updateDocumentRequestStatus(document.requestId);
    }

    return updatedDocument;
  }

  async downloadDocument(documentId: string, userId?: string) {
    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    // Check access permissions (user can access their own documents, admin can access all)
    if (userId && document.uploadedBy !== userId) {
      throw new ForbiddenException('Access denied');
    }

    if (!fs.existsSync(document.filePath)) {
      throw new NotFoundException('File not found on disk');
    }

    return {
      filePath: document.filePath,
      fileName: document.originalName,
      mimeType: document.mimeType,
    };
  }

  async createDocumentRequestsForSession(sessionId: string) {
    const session = await this.prisma.bidSession.findUnique({
      where: { id: sessionId },
      include: {
        bids: {
          include: {
            bidder: {
              include: {
                registeredBidder: true,
              },
            },
          },
          orderBy: { amount: 'asc' }, // Lowest bids first (reverse auction)
        },
      },
    });

    if (!session || session.status !== 'COMPLETED') {
      throw new BadRequestException('Session is not completed');
    }

    // Get unique bidders sorted by their lowest bid
    const bidderMap = new Map();
    session.bids.forEach(bid => {
      const bidderId = bid.bidder.registeredBidderId;
      if (bidderId && (!bidderMap.has(bidderId) || bidderMap.get(bidderId).amount > bid.amount)) {
        bidderMap.set(bidderId, {
          registeredBidderId: bidderId,
          lowestBidAmount: bid.amount,
          bidder: bid.bidder,
        });
      }
    });

    // Get top 10 bidders (or less if fewer bidders)
    const topBidders = Array.from(bidderMap.values())
      .sort((a, b) => a.lowestBidAmount - b.lowestBidAmount)
      .slice(0, 10);

    // Create document requests
    const deadline = new Date();
    deadline.setDate(deadline.getDate() + 7); // 7 days to upload documents

    const documentRequests: any[] = [];
    for (let i = 0; i < topBidders.length; i++) {
      const bidder = topBidders[i];
      
      // Check if bidder is already verified
      const registeredBidder = await this.prisma.registeredBidder.findUnique({
        where: { id: bidder.registeredBidderId },
      });

      // Only create request if bidder is not already verified
      if (!registeredBidder?.verified) {
        const request = await this.prisma.documentRequest.create({
          data: {
            sessionId,
            registeredBidderId: bidder.registeredBidderId,
            rank: i + 1,
            lowestBidAmount: bidder.lowestBidAmount,
            deadline,
          },
        });
        documentRequests.push(request);
      }
    }

    // Update session to mark document verification as required
    await this.prisma.bidSession.update({
      where: { id: sessionId },
      data: { documentVerificationRequired: true },
    });

    return {
      message: `Document requests created for ${documentRequests.length} bidders`,
      requests: documentRequests,
    };
  }

  private async updateDocumentRequestStatus(requestId: string) {
    const request = await this.prisma.documentRequest.findUnique({
      where: { id: requestId },
      include: { documents: true },
    });

    if (!request) return;

    const hasDocuments = request.documents.length > 0;
    const allVerified = request.documents.every(
      doc => doc.verificationStatus === VerificationStatus.VERIFIED
    );
    const hasRejected = request.documents.some(
      doc => doc.verificationStatus === VerificationStatus.REJECTED
    );

    let newStatus: RequestStatus = RequestStatus.PENDING;
    
    if (hasDocuments) {
      newStatus = RequestStatus.DOCUMENTS_UPLOADED;
    }
    
    if (allVerified && hasDocuments) {
      newStatus = RequestStatus.APPROVED;
    } else if (hasRejected) {
      newStatus = RequestStatus.REJECTED;
    }

    await this.prisma.documentRequest.update({
      where: { id: requestId },
      data: {
        requestStatus: newStatus,
        documentsUploaded: hasDocuments,
      },
    });
  }

  private async updateBidderVerificationStatus(userId: string) {
    const bidder = await this.prisma.registeredBidder.findUnique({
      where: { id: userId },
      include: { documents: true },
    });

    if (!bidder) return;

    // Check if bidder has at least one verified document of each required type
    const requiredTypes = [DocumentType.PAN_CARD, DocumentType.GST_CERTIFICATE]; // Minimum required documents
    const verifiedTypes = bidder.documents
      .filter(doc => doc.verificationStatus === VerificationStatus.VERIFIED)
      .map(doc => doc.documentType);

    const hasAllRequired = requiredTypes.every(type => verifiedTypes.includes(type));
    
    if (hasAllRequired) {
      await this.prisma.registeredBidder.update({
        where: { id: userId },
        data: {
          verified: true,
          verificationStatus: VerificationStatus.VERIFIED,
        },
      });
    }
  }
}
