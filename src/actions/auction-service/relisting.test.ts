import { beforeEach, describe, expect, it, vi } from 'vitest';
const { auth, get, post } = vi.hoisted(() => ({
  auth: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock('@/actions/auth', () => ({ auth }));
vi.mock('@/actions/instance', () => ({ instance: { get, post } }));
import { getRelistDraft, submitRelistAuction } from './relisting';
const id = '10000000-0000-4000-8000-000000000001';
const target = '20000000-0000-4000-8000-000000000002';
const draft = {
  auctionUuid: id,
  version: 0,
  eligible: true,
  successorUuid: null,
  title: '원본 경매 제목',
  description: '설명',
  minimumBid: '1000',
  images: [{ url: '/images/dummy/airpods.png', order: 0 }],
};
const input = {
  version: 0,
  title: '재출품할 경매',
  description: '확인한 설명',
  minimumBid: '1000',
  startAt: '2098-01-01T00:00:00Z',
  endAt: '2098-01-02T00:00:00Z',
};
describe('private seller relisting actions', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    auth.mockResolvedValue({ user: { accessToken: 'fixture' } });
    get.mockResolvedValue(draft);
    post.mockResolvedValue({ status: 'created', auctionUuid: target });
  });
  it('requires a session and rejects path manipulation before upstream requests', async () => {
    auth.mockResolvedValue(null);
    expect(await getRelistDraft(id)).toMatchObject({
      ok: false,
      error: { code: 'AUTH_REQUIRED' },
    });
    expect(await submitRelistAuction(id, input)).toMatchObject({
      ok: false,
      error: { code: 'AUTH_REQUIRED' },
    });
    auth.mockResolvedValue({ user: { accessToken: 'fixture' } });
    expect(await getRelistDraft('../mine')).toMatchObject({
      ok: false,
      error: { code: 'INVALID_REQUEST' },
    });
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });
  it('projects metadata only, uses no-store and preserves blocked or successor state', async () => {
    get.mockResolvedValue({
      ...draft,
      token: 'private',
      command: 'private',
      sellerUuid: 'private',
    });
    expect(await getRelistDraft(id)).toEqual({ ok: true, data: draft });
    expect(get).toHaveBeenCalledWith(
      '/auction-service/api/v1/auctions/' + id + '/seller/relist',
      { cache: 'no-store' },
    );
    get.mockResolvedValue({ ...draft, eligible: false, successorUuid: target });
    expect(await getRelistDraft(id)).toMatchObject({
      ok: true,
      data: { eligible: false, successorUuid: target },
    });
  });
  it.each([
    { auctionUuid: target },
    { successorUuid: '../bad' },
    { images: [{ url: 'javascript:bad', order: 0 }] },
    { minimumBid: '-1' },
  ])('rejects malformed draft %#', async (patch) => {
    get.mockResolvedValue({ ...draft, ...patch });
    expect(await getRelistDraft(id)).toMatchObject({
      ok: false,
      error: { code: 'REQUEST_FAILED' },
    });
  });
  it.each(['created', 'reused'])(
    'accepts %s with whitelisted UUID response',
    async (status) => {
      post.mockResolvedValue({
        status,
        auctionUuid: target,
        password: 'private',
      });
      expect(await submitRelistAuction(id, input)).toEqual({
        ok: true,
        auctionUuid: target,
        status,
      });
      expect(post).toHaveBeenCalledOnce();
    },
  );
  it('rejects overridden metadata and untrusted result navigation', async () => {
    expect(
      await submitRelistAuction(id, { ...input, images: [] }),
    ).toMatchObject({ ok: false, error: { code: 'INVALID_REQUEST' } });
    expect(post).not.toHaveBeenCalled();
    post.mockResolvedValue({
      status: 'created',
      auctionUuid: 'https://evil.test',
    });
    expect(await submitRelistAuction(id, input)).toMatchObject({
      ok: false,
      error: { code: 'REQUEST_FAILED' },
    });
  });
  it('rejects non-string mutation status rather than coercing it', async () => {
    post.mockResolvedValue({ status: ['created'], auctionUuid: target });
    expect(await submitRelistAuction(id, input)).toMatchObject({
      ok: false,
      error: { code: 'REQUEST_FAILED' },
    });
  });
  it.each([
    ['HTTP_ERROR_401', 'AUTH_REQUIRED'],
    ['HTTP_ERROR_404', 'UNAVAILABLE'],
    ['HTTP_ERROR_409', 'CONFLICT'],
    ['HTTP_ERROR_400', 'INVALID_REQUEST'],
    ['HTTP_ERROR_500', 'REQUEST_FAILED'],
  ])(
    'sanitizes %s and never retries unknown writes',
    async (code, expected) => {
      post.mockRejectedValue({ code, message: 'private-database-secret' });
      const result = await submitRelistAuction(id, input);
      expect(result).toMatchObject({ ok: false, error: { code: expected } });
      expect(JSON.stringify(result)).not.toContain('private');
      expect(post).toHaveBeenCalledOnce();
    },
  );
});
