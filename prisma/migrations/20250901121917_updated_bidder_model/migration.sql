/*
  Warnings:

  - You are about to drop the column `expiresAt` on the `Bid` table. All the data in the column will be lost.
  - You are about to drop the column `token` on the `Bid` table. All the data in the column will be lost.
  - You are about to drop the column `used` on the `Bid` table. All the data in the column will be lost.
  - You are about to drop the column `email` on the `Bidder` table. All the data in the column will be lost.
  - You are about to drop the column `name` on the `Bidder` table. All the data in the column will be lost.
  - You are about to drop the column `phone` on the `Bidder` table. All the data in the column will be lost.
  - You are about to drop the column `verified` on the `Bidder` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[registeredBidderId,sessionId]` on the table `Bidder` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `amount` to the `Bid` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `Bid` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "public"."Bid_token_key";

-- DropIndex
DROP INDEX "public"."Bidder_email_key";

-- AlterTable
ALTER TABLE "public"."Bid" DROP COLUMN "expiresAt",
DROP COLUMN "token",
DROP COLUMN "used",
ADD COLUMN     "amount" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "public"."Bidder" DROP COLUMN "email",
DROP COLUMN "name",
DROP COLUMN "phone",
DROP COLUMN "verified",
ADD COLUMN     "registeredBidderId" TEXT;

-- CreateTable
CREATE TABLE "public"."RegisteredBidder" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RegisteredBidder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RegisteredBidder_email_key" ON "public"."RegisteredBidder"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Bidder_registeredBidderId_sessionId_key" ON "public"."Bidder"("registeredBidderId", "sessionId");

-- AddForeignKey
ALTER TABLE "public"."Bidder" ADD CONSTRAINT "Bidder_registeredBidderId_fkey" FOREIGN KEY ("registeredBidderId") REFERENCES "public"."RegisteredBidder"("id") ON DELETE SET NULL ON UPDATE CASCADE;
