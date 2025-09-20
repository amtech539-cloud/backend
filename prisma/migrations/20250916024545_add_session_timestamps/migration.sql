/*
  Warnings:

  - You are about to drop the column `adminNotes` on the `BidSession` table. All the data in the column will be lost.
  - You are about to drop the column `deadline` on the `BidSession` table. All the data in the column will be lost.
  - You are about to drop the column `estimatedBudget` on the `BidSession` table. All the data in the column will be lost.
  - You are about to drop the column `maxBidders` on the `BidSession` table. All the data in the column will be lost.
  - You are about to drop the column `maxPrice` on the `BidSession` table. All the data in the column will be lost.
  - You are about to drop the column `minPrice` on the `BidSession` table. All the data in the column will be lost.
  - You are about to drop the column `requirements` on the `BidSession` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."BidSession" DROP COLUMN "adminNotes",
DROP COLUMN "deadline",
DROP COLUMN "estimatedBudget",
DROP COLUMN "maxBidders",
DROP COLUMN "maxPrice",
DROP COLUMN "minPrice",
DROP COLUMN "requirements";
