import { validSellerUuid } from './sellerManagement';
import type { RelistAuctionDraft } from '@/types/auction/relisting';
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
export function parseRelistDraft(
  value: unknown,
  id: string,
): RelistAuctionDraft | null {
  if (
    !record(value) ||
    value.auctionUuid !== id ||
    !validSellerUuid(id) ||
    typeof value.version !== 'number' ||
    !Number.isInteger(value.version) ||
    value.version < 0 ||
    value.version > 2147483647 ||
    typeof value.eligible !== 'boolean' ||
    !(value.successorUuid === null || validSellerUuid(value.successorUuid)) ||
    typeof value.title !== 'string' ||
    typeof value.description !== 'string' ||
    typeof value.minimumBid !== 'string' ||
    !/^(0|[1-9]\d{0,18})$/.test(value.minimumBid) ||
    BigInt(value.minimumBid) > BigInt('9223372036854775807') ||
    !Array.isArray(value.images) ||
    value.images.length > 10
  )
    return null;
  const images: RelistAuctionDraft['images'] = [];
  for (const image of value.images) {
    if (
      !record(image) ||
      typeof image.url !== 'string' ||
      !(
        (image.url.startsWith('/') && !image.url.startsWith('//')) ||
        /^https?:\/\//i.test(image.url)
      ) ||
      typeof image.order !== 'number' ||
      !Number.isInteger(image.order) ||
      image.order < 0
    )
      return null;
    images.push({ url: image.url, order: image.order });
  }
  return {
    auctionUuid: id,
    version: value.version,
    eligible: value.eligible,
    successorUuid: value.successorUuid,
    title: value.title,
    description: value.description,
    minimumBid: value.minimumBid,
    images: images.sort((a, b) => a.order - b.order),
  };
}
