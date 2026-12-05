'use server';
import { auth } from '@/actions/auth';
import { instance } from '@/actions/instance';
import { parseRelistDraft } from '@/libs/relisting';
import {
  parseSellerUpdateInput,
  validSellerUuid,
} from '@/libs/sellerManagement';
import type {
  RelistDraftResult,
  RelistSubmitResult,
} from '@/types/auction/relisting';
import type { SellerManagementFailure } from '@/types/auction/seller-management';
const path = (id: string) =>
  '/auction-service/api/v1/auctions/' + id + '/seller/relist';
function failure(
  code: SellerManagementFailure['error']['code'],
): SellerManagementFailure {
  const messages = {
    AUTH_REQUIRED: '로그인 후 재출품해 주세요.',
    UNAVAILABLE: '재출품할 원본 경매를 찾지 못했습니다.',
    CONFLICT:
      '원본 경매가 변경되었거나 재출품할 수 없는 상태입니다. 최신 상태를 확인해 주세요.',
    INVALID_REQUEST:
      '제목은 5~100자, 시작가는 1,000~2,147,483,647원으로 입력해 주세요. 시작은 현재보다 1시간 이상 뒤의 정각, 종료는 시작보다 1시간 이상 뒤로 선택해 주세요.',
    REQUEST_FAILED:
      '처리 결과를 확인하지 못했습니다. 자동으로 다시 등록하지 않습니다. 최신 상태를 확인해 주세요.',
  };
  return { ok: false, error: { code, message: messages[code] } };
}
function requestFailure(e: unknown): SellerManagementFailure {
  const code = e && typeof e === 'object' && 'code' in e ? e.code : '';
  return failure(
    code === 'HTTP_ERROR_401' || code === 'UNAUTHORIZED'
      ? 'AUTH_REQUIRED'
      : code === 'HTTP_ERROR_404' || code === 'HTTP_ERROR_403'
        ? 'UNAVAILABLE'
        : code === 'HTTP_ERROR_409'
          ? 'CONFLICT'
          : code === 'HTTP_ERROR_400'
            ? 'INVALID_REQUEST'
            : 'REQUEST_FAILED',
  );
}
export async function getRelistDraft(id: unknown): Promise<RelistDraftResult> {
  if (!(await auth())?.user?.accessToken) return failure('AUTH_REQUIRED');
  if (!validSellerUuid(id)) return failure('INVALID_REQUEST');
  try {
    const data = parseRelistDraft(
      await instance.get<unknown>(path(id), { cache: 'no-store' }),
      id,
    );
    return data ? { ok: true, data } : failure('REQUEST_FAILED');
  } catch (error) {
    return requestFailure(error);
  }
}
export async function submitRelistAuction(
  id: unknown,
  input: unknown,
): Promise<RelistSubmitResult> {
  if (!(await auth())?.user?.accessToken) return failure('AUTH_REQUIRED');
  if (!validSellerUuid(id)) return failure('INVALID_REQUEST');
  const body = parseSellerUpdateInput(input);
  if (!body) return failure('INVALID_REQUEST');
  try {
    const result = await instance.post<unknown>(path(id), body, {
      cache: 'no-store',
      timeout: 15000,
    });
    if (
      !result ||
      typeof result !== 'object' ||
      !('auctionUuid' in result) ||
      !validSellerUuid(result.auctionUuid) ||
      !('status' in result) ||
      (result.status !== 'created' && result.status !== 'reused')
    )
      return failure('REQUEST_FAILED');
    return {
      ok: true,
      auctionUuid: result.auctionUuid,
      status: result.status,
    };
  } catch (error) {
    return requestFailure(error);
  }
}
