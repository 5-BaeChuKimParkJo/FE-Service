'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { submitRelistAuction } from '@/actions/auction-service/relisting';
import { fromKstHourInput } from '@/libs/sellerManagement';
import type { RelistAuctionDraft } from '@/types/auction/relisting';
import type { SellerManagementFailure } from '@/types/auction/seller-management';
import { SessionSignInButton } from '@/components/auth/SessionSignInButton';
const field =
  'mt-2 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-3 py-3 text-sm';
export function RelistAuctionForm({ data }: { data: RelistAuctionDraft }) {
  const [title, setTitle] = useState(data.title),
    [description, setDescription] = useState(data.description);
  const [price, setPrice] = useState(data.minimumBid),
    [start, setStart] = useState(''),
    [end, setEnd] = useState('');
  const [confirmed, setConfirmed] = useState(false),
    [ready, setReady] = useState(false),
    [pending, setPending] = useState(false);
  const [error, setError] = useState<SellerManagementFailure['error'] | null>(
    null,
  );
  const busy = useRef(false);
  useEffect(() => setReady(true), []);
  const refreshUrl = '/mypage/sales/' + data.auctionUuid + '/relist';
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || busy.current || !confirmed) return;
    busy.current = true;
    setPending(true);
    setError(null);
    let navigating = false;
    try {
      const result = await submitRelistAuction(data.auctionUuid, {
        version: data.version,
        title,
        description,
        minimumBid: price,
        startAt: fromKstHourInput(start),
        endAt: fromKstHourInput(end),
      });
      if (result.ok) {
        navigating = true;
        window.location.assign('/mypage/sales/' + result.auctionUuid);
        return;
      }
      setError(result.error);
    } catch {
      setError({
        code: 'REQUEST_FAILED',
        message:
          '처리 결과를 확인하지 못했습니다. 다시 등록하기 전에 최신 상태를 확인해 주세요.',
      });
      navigating = false;
    } finally {
      if (!navigating) {
        busy.current = false;
        setPending(false);
      }
    }
  }
  return (
    <section
      className='rounded-xl border border-gray-200 bg-white p-4 sm:p-6'
      aria-label='재출품 등록'
    >
      <h2 className='text-lg font-semibold'>새 경매 정보</h2>
      <p className='mt-2 text-sm leading-6 text-gray-500'>
        사진·카테고리·태그·상품 상태·거래 방식은 원본을 유지합니다. 일정은 새로
        선택해 주세요.
      </p>
      <div
        aria-label='원본 상품 사진'
        className='mt-4 flex gap-3 overflow-x-auto'
      >
        {data.images.map((image, index) => (
          <img
            key={image.order + '-' + index}
            src={image.url}
            alt={'원본 상품 사진 ' + (index + 1)}
            className='h-24 w-24 shrink-0 rounded-lg object-cover'
          />
        ))}
      </div>
      {error && (
        <div
          role='alert'
          aria-label='재출품 결과'
          className='mt-4 rounded-lg border border-red-100 bg-red-50 p-4 text-sm'
        >
          <p>{error.message}</p>
          {error.code === 'AUTH_REQUIRED' ? (
            <SessionSignInButton returnTo={refreshUrl}>
              로그인하기
            </SessionSignInButton>
          ) : (
            <Link
              href={refreshUrl}
              prefetch={false}
              className='mt-3 inline-flex min-h-11 items-center font-semibold underline'
              onClick={(event) => {
                event.preventDefault();
                window.location.assign(refreshUrl);
              }}
            >
              최신 상태 확인
            </Link>
          )}
        </div>
      )}
      <form onSubmit={(event) => void submit(event)} className='mt-5'>
        <fieldset disabled={!ready || pending} className='space-y-4'>
          <div>
            <label htmlFor='relist-title' className='text-sm font-medium'>
              경매 제목
            </label>
            <input
              id='relist-title'
              className={field}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              minLength={5}
              maxLength={100}
              required
            />
          </div>
          <div>
            <label htmlFor='relist-description' className='text-sm font-medium'>
              상품 설명
            </label>
            <textarea
              id='relist-description'
              className={field + ' min-h-32'}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={5}
            />
          </div>
          <div>
            <label htmlFor='relist-price' className='text-sm font-medium'>
              시작가 (원)
            </label>
            <input
              id='relist-price'
              className={field}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              inputMode='numeric'
              pattern='[1-9][0-9]{3,9}'
              maxLength={10}
              required
            />
            <p className='mt-1 text-xs text-gray-500'>1,000~2,147,483,647원</p>
          </div>
          <div className='grid min-w-0 gap-4 sm:grid-cols-2'>
            <div className='min-w-0'>
              <label htmlFor='relist-start' className='text-sm font-medium'>
                시작 시각 (KST)
              </label>
              <input
                id='relist-start'
                type='datetime-local'
                step={3600}
                className={field + ' max-w-full'}
                value={start}
                onChange={(e) => setStart(e.target.value)}
                required
              />
            </div>
            <div className='min-w-0'>
              <label htmlFor='relist-end' className='text-sm font-medium'>
                종료 시각 (KST)
              </label>
              <input
                id='relist-end'
                type='datetime-local'
                step={3600}
                className={field + ' max-w-full'}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                required
              />
            </div>
          </div>
          <p className='text-xs leading-6 text-gray-500'>
            한국시간 정각 기준입니다. 시작은 현재보다 1시간 이상 뒤, 종료는
            시작보다 1시간 이상 뒤로 선택해 주세요.
          </p>
          <label className='flex min-h-11 items-center gap-3 text-sm'>
            <input
              type='checkbox'
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              required
            />
            <span>새 경매로 등록되는 내용을 확인했습니다</span>
          </label>
          <button
            type='submit'
            disabled={!confirmed || pending}
            aria-busy={pending}
            className='inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary-200 px-4 font-semibold text-white disabled:opacity-50'
          >
            {pending ? '재출품 등록 중...' : '새 경매로 재출품'}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
