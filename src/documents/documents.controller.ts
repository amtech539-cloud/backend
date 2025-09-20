import { 
  Controller, 
  Post, 
  Get, 
  Put, 
  Param, 
  Body, 
  Query,
  UseInterceptors,
  UploadedFile,
  UseGuards,
  Request,
  Res,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DocumentsService } from './documents.service';
import { UploadDocumentDto } from './dto/upload-document.dto';
import { VerifyDocumentDto } from './dto/verify-document.dto';
import type { Response } from 'express';
import * as fs from 'fs';

@Controller('documents')
export class DocumentsController {
  constructor(private documentsService: DocumentsService) {}

  @Post('upload')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file'))
  async uploadDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body() uploadDocumentDto: UploadDocumentDto,
    @Request() req,
  ) {
    return this.documentsService.uploadDocument(file, uploadDocumentDto, req.user.userId);
  }

  @Post('upload-simple')
  @UseInterceptors(FileInterceptor('file'))
  async uploadDocumentSimple(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { documentType: string; bidderEmail: string; bidderName: string },
  ) {
    // Find or create registered bidder
    const registeredBidder = await this.documentsService.findOrCreateRegisteredBidder(
      body.bidderEmail,
      body.bidderName
    );
    
    const uploadDto: UploadDocumentDto = {
      documentType: body.documentType as any,
    };
    
    return this.documentsService.uploadDocument(file, uploadDto, registeredBidder.id);
  }

  @Get('my-documents')
  @UseGuards(JwtAuthGuard)
  async getMyDocuments(@Request() req) {
    return this.documentsService.getMyDocuments(req.user.userId);
  }

  @Get('my-requests')
  @UseGuards(JwtAuthGuard)
  async getMyDocumentRequests(@Request() req) {
    return this.documentsService.getDocumentRequests(req.user.userId);
  }

  @Get('request/:requestId')
  @UseGuards(JwtAuthGuard)
  async getDocumentRequest(@Param('requestId') requestId: string, @Request() req) {
    // For now, just return the document request info
    return this.documentsService.getDocumentRequests(req.user.userId);
  }

  @Get('pending')
  async getPendingDocuments() {
    return this.documentsService.getPendingDocumentsForAdmin();
  }

  @Get('all-for-admin')
  async getAllDocumentsForAdmin() {
    return this.documentsService.getAllDocumentsForAdmin();
  }

  @Get('bidder/:bidderId/documents')
  async getBidderDocuments(@Param('bidderId') bidderId: string) {
    return this.documentsService.getBidderDocuments(bidderId);
  }

  @Post(':id/verify')
  async verifyDocument(
    @Param('id') documentId: string,
    @Body() dto: VerifyDocumentDto,
  ) {
    return this.documentsService.verifyDocument(documentId, dto, 'admin');
  }

  @Post('verify-multiple')
  async verifyMultipleDocuments(
    @Body() dto: { documentIds: string[]; verificationStatus: string; adminNotes?: string },
  ) {
    const results: any[] = [];
    for (const documentId of dto.documentIds) {
      try {
        const result = await this.documentsService.verifyDocument(
          documentId, 
          {
            verificationStatus: dto.verificationStatus as any,
            adminNotes: dto.adminNotes,
          }, 
          'admin'
        );
        results.push({ documentId, success: true, result });
      } catch (error: any) {
        results.push({ documentId, success: false, error: error.message });
      }
    }
    return { results };
  }

  @Get(':id/download')
  async downloadDocument(
    @Param('id') id: string,
    @Res() res: Response,
    @Request() req,
  ) {
    const userId = req.user?.userId; // Optional - admin can download any document
    const fileInfo = await this.documentsService.downloadDocument(id, userId);
    
    if (!fs.existsSync(fileInfo.filePath)) {
      throw new BadRequestException('File not found');
    }

    res.setHeader('Content-Type', fileInfo.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${fileInfo.fileName}"`);
    
    const fileStream = fs.createReadStream(fileInfo.filePath);
    fileStream.pipe(res);
  }

  @Post('session/:sessionId/create-requests')
  async createDocumentRequests(
    @Param('sessionId') sessionId: string,
  ) {
    return this.documentsService.createDocumentRequestsForSession(sessionId);
  }
}
