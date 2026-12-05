import { createServer, type Server } from 'node:http';
import { test, expect, type Page } from '@playwright/test';
const id = '10000000-0000-4000-8000-000000000001',
  target = '20000000-0000-4000-8000-000000000002';
const root = '/auction-service/api/v1/auctions/' + id + '/seller/relist';
const url = '/mypage/sales/' + id + '/relist';
const original = {
  title: '원본 상품 경매 제목',
  description: '원본 상품 설명',
  minimumBid: '1000',
};
let server: Server,
  mode: 'normal' | 'blocked' | 'denied' | 'unknown' | 'conflict';
let created: boolean,
  creates: number,
  posts: number,
  last: Record<string, unknown>;
test.beforeAll(async () => {
  server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://fixture').pathname;
    response.setHeader('Content-Type', 'application/json');
    const send = (data: unknown, status = 200) => {
      response.statusCode = status;
      response.end(JSON.stringify(data));
    };
    if (path === root && request.method === 'GET') {
      if (mode === 'denied')
        return send(
          { code: 'HTTP_ERROR_404', message: 'private-other-owner' },
          404,
        );
      return send({
        auctionUuid: id,
        version: 0,
        eligible: mode !== 'blocked',
        successorUuid: created ? target : null,
        ...original,
        images: [{ url: '/images/dummy/airpods.png', order: 0 }],
      });
    }
    if (path === root && request.method === 'POST') {
      let raw = '';
      request.on('data', (chunk) => {
        raw += chunk;
      });
      request.on('end', () => {
        posts++;
        last = JSON.parse(raw);
        if (mode === 'conflict')
          return send(
            { code: 'HTTP_ERROR_409', message: 'private-conflict' },
            409,
          );
        const status = created ? 'reused' : 'created';
        if (!created) {
          created = true;
          creates++;
        }
        setTimeout(
          () =>
            mode === 'unknown'
              ? send(
                  { code: 'HTTP_ERROR_504', message: 'private-timeout' },
                  504,
                )
              : send({ auctionUuid: target, status }),
          120,
        );
      });
      return;
    }
    if (path === '/auction-service/api/v1/auctions/' + target + '/seller')
      return send({
        auctionUuid: target,
        title: last.title ?? original.title,
        description: last.description ?? original.description,
        minimumBid: last.minimumBid ?? '1000',
        startAt: last.startAt ?? '2098-01-01T00:00:00Z',
        endAt: last.endAt ?? '2098-01-02T00:00:00Z',
        version: 0,
        status: 'waiting',
        editable: true,
        history: [],
      });
    if (path === '/auction-service/api/v1/auctions/' + id + '/seller')
      return send({
        auctionUuid: id,
        ...original,
        startAt: '2020-01-01T00:00:00Z',
        endAt: '2020-01-02T00:00:00Z',
        version: 0,
        status: 'ended',
        editable: false,
        history: [],
      });
    if (path.endsWith('/categories')) return send([]);
    if (path.startsWith('/member-service'))
      return send({
        memberUuid: 'fixture',
        nickname: '테스트 판매자',
        profileImageUrl: null,
        point: 0,
      });
    return send({ code: 'NOT_FOUND' }, 404);
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(
      Number(process.env.RELIST_MOCK_PORT ?? 34429),
      '127.0.0.1',
      resolve,
    );
  });
});
test.afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});
test.beforeEach(async ({ context, baseURL }) => {
  mode = 'normal';
  created = false;
  creates = 0;
  posts = 0;
  last = {};
  await context.addCookies([
    { name: 'accessToken', value: 'relisting-fixture-token', url: baseURL! },
    { name: 'memberUuid', value: 'fixture', url: baseURL! },
  ]);
});
async function fill(page: Page) {
  await page
    .getByLabel('경매 제목', { exact: true })
    .fill('새로 출품할 상품 제목');
  await page.getByLabel('시작가 (원)', { exact: true }).fill('2000');
  await page
    .getByLabel('시작 시각 (KST)', { exact: true })
    .fill('2098-01-01T09:00');
  await page
    .getByLabel('종료 시각 (KST)', { exact: true })
    .fill('2098-01-02T09:00');
  await page
    .getByLabel('새 경매로 등록되는 내용을 확인했습니다', { exact: true })
    .check();
}
for (const device of [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'mobile', width: 390, height: 844 },
]) {
  test.describe(device.name, () => {
    test.use({ viewport: { width: device.width, height: device.height } });
    test('prefills original data, clears schedule, requires confirmation and prevents double submission', async ({
      page,
    }, info) => {
      await page.goto('/mypage/sales/' + id);
      await page.getByRole('link', { name: '재출품', exact: true }).click();
      await expect(page.getByLabel('경매 제목', { exact: true })).toHaveValue(
        original.title,
      );
      await expect(page.getByLabel('상품 설명', { exact: true })).toHaveValue(
        original.description,
      );
      await expect(
        page.getByLabel('시작 시각 (KST)', { exact: true }),
      ).toHaveValue('');
      await expect(
        page.getByRole('button', { name: '새 경매로 재출품', exact: true }),
      ).toBeDisabled();
      await expect(page.getByAltText('원본 상품 사진 1')).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await fill(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: info.outputPath('relisting-' + device.name + '.png'),
        fullPage: true,
        animations: 'disabled',
      });
      const button = page.getByRole('button', {
        name: '새 경매로 재출품',
        exact: true,
      });
      await button.evaluate((node: HTMLButtonElement) => {
        node.click();
        node.click();
      });
      await expect(page).toHaveURL(new RegExp('/mypage/sales/' + target + '$'));
      await expect(page.getByLabel('경매 제목', { exact: true })).toHaveValue(
        '새로 출품할 상품 제목',
      );
      expect(posts).toBe(1);
      expect(creates).toBe(1);
      expect(last).toEqual({
        version: 0,
        title: '새로 출품할 상품 제목',
        description: original.description,
        minimumBid: '2000',
        startAt: '2098-01-01T00:00:00.000Z',
        endAt: '2098-01-02T00:00:00.000Z',
      });
      await page.goto(url);
      await expect(
        page.getByText('이미 재출품한 경매입니다', { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: '새 경매로 재출품', exact: true }),
      ).toHaveCount(0);
      expect(posts).toBe(1);
    });
    test('unknown outcome never retries and refresh discovers the committed successor', async ({
      page,
    }) => {
      mode = 'unknown';
      await page.goto(url);
      await fill(page);
      await page
        .getByRole('button', { name: '새 경매로 재출품', exact: true })
        .click();
      await expect(
        page.getByRole('alert', { name: '재출품 결과' }),
      ).toContainText('처리 결과를 확인하지 못했습니다');
      expect(posts).toBe(1);
      expect(creates).toBe(1);
      expect(await page.locator('body').innerText()).not.toContain(
        'private-timeout',
      );
      await page
        .getByRole('link', { name: '최신 상태 확인', exact: true })
        .click();
      await expect(
        page.getByText('이미 재출품한 경매입니다', { exact: true }),
      ).toBeVisible();
      expect(posts).toBe(1);
    });
    test('shows source conflict without retry or discarding typed edits', async ({
      page,
    }) => {
      mode = 'conflict';
      await page.goto(url);
      await fill(page);
      await page
        .getByRole('button', { name: '새 경매로 재출품', exact: true })
        .click();
      await expect(
        page.getByRole('alert', { name: '재출품 결과' }),
      ).toContainText('원본 경매가 변경되었거나');
      await expect(page.getByLabel('경매 제목', { exact: true })).toHaveValue(
        '새로 출품할 상품 제목',
      );
      expect(posts).toBe(1);
      expect(creates).toBe(0);
    });
    test('blocks protected or non-owned originals without showing a writable form', async ({
      page,
    }) => {
      mode = 'blocked';
      await page.goto(url);
      await expect(
        page.getByText('재출품할 수 없는 경매입니다', { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: '새 경매로 재출품', exact: true }),
      ).toHaveCount(0);
      mode = 'denied';
      await page.reload();
      await expect(
        page
          .getByRole('alert')
          .filter({ hasText: '재출품 정보를 불러오지 못했습니다' }),
      ).toContainText('재출품할 원본 경매를 찾지 못했습니다');
      await expect(page.getByLabel('경매 제목', { exact: true })).toHaveCount(
        0,
      );
      expect(posts).toBe(0);
    });
  });
}
