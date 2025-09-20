-- CreateEnum
CREATE TYPE "public"."SessionStatus" AS ENUM ('PENDING', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "public"."BidSession" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "startTime" TIMESTAMP(3),
    "endTime" TIMESTAMP(3),
    "basePrice" DOUBLE PRECISION NOT NULL,
    "timeLimit" INTEGER NOT NULL,
    "turnTime" INTEGER NOT NULL,
    "bidLimitPerUser" INTEGER NOT NULL,
    "status" "public"."SessionStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BidSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Bidder" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "sessionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bidder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Bid" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "bidderId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,

    CONSTRAINT "Bid_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."InviteLink" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "bidderId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,

    CONSTRAINT "InviteLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Bidder_email_key" ON "public"."Bidder"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Bid_token_key" ON "public"."Bid"("token");

-- CreateIndex
CREATE UNIQUE INDEX "InviteLink_token_key" ON "public"."InviteLink"("token");

-- AddForeignKey
ALTER TABLE "public"."Bidder" ADD CONSTRAINT "Bidder_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."BidSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Bid" ADD CONSTRAINT "Bid_bidderId_fkey" FOREIGN KEY ("bidderId") REFERENCES "public"."Bidder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Bid" ADD CONSTRAINT "Bid_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."BidSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."InviteLink" ADD CONSTRAINT "InviteLink_bidderId_fkey" FOREIGN KEY ("bidderId") REFERENCES "public"."Bidder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."InviteLink" ADD CONSTRAINT "InviteLink_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."BidSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
