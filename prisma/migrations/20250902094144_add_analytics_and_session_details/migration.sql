/*
  Warnings:

  - Added the required column `email` to the `Bidder` table without a default value. This is not possible if the table is not empty.
  - Added the required column `name` to the `Bidder` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "public"."Bid" ADD COLUMN     "isWinning" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "proposal" TEXT,
ADD COLUMN     "rank" INTEGER;

-- AlterTable
ALTER TABLE "public"."BidSession" ADD COLUMN     "adminNotes" TEXT,
ADD COLUMN     "averageBid" DOUBLE PRECISION,
ADD COLUMN     "category" TEXT,
ADD COLUMN     "deadline" TIMESTAMP(3),
ADD COLUMN     "estimatedBudget" DOUBLE PRECISION,
ADD COLUMN     "highestBid" DOUBLE PRECISION,
ADD COLUMN     "lowestBid" DOUBLE PRECISION,
ADD COLUMN     "maxBidders" INTEGER,
ADD COLUMN     "maxPrice" DOUBLE PRECISION,
ADD COLUMN     "minPrice" DOUBLE PRECISION,
ADD COLUMN     "requirements" TEXT,
ADD COLUMN     "totalBidders" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "totalBids" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "winningBidId" TEXT,
ALTER COLUMN "basePrice" DROP NOT NULL,
ALTER COLUMN "timeLimit" DROP NOT NULL,
ALTER COLUMN "turnTime" DROP NOT NULL,
ALTER COLUMN "bidLimitPerUser" DROP NOT NULL;

-- AlterTable
ALTER TABLE "public"."Bidder" ADD COLUMN     "companyName" TEXT,
ADD COLUMN     "email" TEXT NOT NULL,
ADD COLUMN     "gstNumber" TEXT,
ADD COLUMN     "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "lastBidAt" TIMESTAMP(3),
ADD COLUMN     "name" TEXT NOT NULL,
ADD COLUMN     "panNumber" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "totalBids" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "verified" BOOLEAN NOT NULL DEFAULT false;
