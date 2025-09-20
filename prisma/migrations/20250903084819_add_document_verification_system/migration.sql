-- CreateEnum
CREATE TYPE "public"."VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'UNDER_REVIEW');

-- CreateEnum
CREATE TYPE "public"."DocumentType" AS ENUM ('PAN_CARD', 'GST_CERTIFICATE', 'COMPANY_REGISTRATION', 'BANK_STATEMENT', 'ADDRESS_PROOF', 'OTHER');

-- CreateEnum
CREATE TYPE "public"."RequestStatus" AS ENUM ('PENDING', 'DOCUMENTS_UPLOADED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "public"."BidSession" ADD COLUMN     "documentVerificationRequired" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "finalWinnerId" TEXT;

-- AlterTable
ALTER TABLE "public"."RegisteredBidder" ADD COLUMN     "password" TEXT,
ADD COLUMN     "verificationStatus" "public"."VerificationStatus" NOT NULL DEFAULT 'PENDING';

-- CreateTable
CREATE TABLE "public"."Document" (
    "id" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "documentType" "public"."DocumentType" NOT NULL,
    "uploadedBy" TEXT NOT NULL,
    "requestId" TEXT,
    "verificationStatus" "public"."VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "adminNotes" TEXT,
    "verifiedBy" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."DocumentRequest" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "registeredBidderId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "lowestBidAmount" DOUBLE PRECISION NOT NULL,
    "requestStatus" "public"."RequestStatus" NOT NULL DEFAULT 'PENDING',
    "documentsUploaded" BOOLEAN NOT NULL DEFAULT false,
    "deadline" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DocumentRequest_sessionId_registeredBidderId_key" ON "public"."DocumentRequest"("sessionId", "registeredBidderId");

-- AddForeignKey
ALTER TABLE "public"."Document" ADD CONSTRAINT "Document_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "public"."RegisteredBidder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Document" ADD CONSTRAINT "Document_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "public"."DocumentRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."DocumentRequest" ADD CONSTRAINT "DocumentRequest_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."BidSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."DocumentRequest" ADD CONSTRAINT "DocumentRequest_registeredBidderId_fkey" FOREIGN KEY ("registeredBidderId") REFERENCES "public"."RegisteredBidder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
