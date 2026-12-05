import type { SellerManagementFailure } from './seller-management';
export interface RelistAuctionDraft {
  auctionUuid: string;
  version: number;
  eligible: boolean;
  successorUuid: string | null;
  title: string;
  description: string;
  minimumBid: string;
  images: Array<{ url: string; order: number }>;
}
export type RelistDraftResult =
  | { ok: true; data: RelistAuctionDraft }
  | SellerManagementFailure;
export type RelistSubmitResult =
  | { ok: true; auctionUuid: string; status: 'created' | 'reused' }
  | SellerManagementFailure;
