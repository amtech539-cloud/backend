// Events for the bidding system

export interface BidCreatedEvent {
  sessionId: string;
  bidderId: string;
  bidAmount: number;
  bidId: string;
  timestamp: Date;
}

export interface RankUpdatedEvent {
  sessionId: string;
  rankings: {
    bidderId: string;
    bidderName: string;
    rank: number;
    lowestBid: number;
  }[];
}

export interface SessionCompletedEvent {
  sessionId: string;
  winnerId?: string;
  winningBid?: number;
  totalBids: number;
  totalBidders: number;
}

export const BID_EVENTS = {
  BID_CREATED: 'bid.created',
  RANK_UPDATED: 'rank.updated',
  SESSION_COMPLETED: 'session.completed',
} as const;