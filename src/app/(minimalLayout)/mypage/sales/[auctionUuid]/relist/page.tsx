import Link from 'next/link';
import { getRelistDraft } from '@/actions/auction-service/relisting';
import { SessionSignInButton } from '@/components/auth/SessionSignInButton';
import { RelistAuctionForm } from './_components/RelistAuctionForm';
export const dynamic = 'force-dynamic';
export default async function RelistAuctionPage({
  params,
}: {
  params: Promise<{ auctionUuid: string }>;
}) {
  const { auctionUuid } = await params;
  const result = await getRelistDraft(auctionUuid);
  const sourceUrl = '/mypage/sales/' + auctionUuid;
  return (
    <div className='min-w-0 space-y-5 p-4'>
      <Link
        href={sourceUrl}
        prefetch={false}
        className='inline-flex min-h-11 items-center text-sm text-gray-600'
      >
        ← 원본 경매로
      </Link>
      <header>
        <h1 className='text-2xl font-bold'>경매 재출품</h1>
        <p className='mt-2 text-sm leading-6 text-gray-500'>
          기존 사진과 상품 정보를 확인하고 새 경매로 등록하세요. 원본 경매와
          이력은 보존됩니다.
        </p>
      </header>
      {!result.ok ? (
        <section
          role='alert'
          className='rounded-xl border border-red-100 bg-red-50 p-5'
        >
          <h2 className='font-semibold'>재출품 정보를 불러오지 못했습니다</h2>
          <p className='mt-2 text-sm'>{result.error.message}</p>
          {result.error.code === 'AUTH_REQUIRED' && (
            <SessionSignInButton returnTo={sourceUrl + '/relist'}>
              로그인하기
            </SessionSignInButton>
          )}
        </section>
      ) : result.data.successorUuid ? (
        <section className='rounded-xl border border-gray-200 bg-white p-5'>
          <h2 className='font-semibold'>이미 재출품한 경매입니다</h2>
          <p className='mt-2 text-sm leading-6 text-gray-500'>
            원본당 새 경매는 한 건만 등록됩니다. 이후 재출품은 새 경매에서
            진행해 주세요.
          </p>
          <Link
            href={'/mypage/sales/' + result.data.successorUuid}
            prefetch={false}
            className='mt-4 inline-flex min-h-11 items-center font-semibold text-primary-200'
          >
            재출품 경매 관리
          </Link>
        </section>
      ) : !result.data.eligible ? (
        <section
          role='status'
          className='rounded-xl border border-gray-200 bg-gray-50 p-5'
        >
          <h2 className='font-semibold'>재출품할 수 없는 경매입니다</h2>
          <p className='mt-2 text-sm leading-6 text-gray-600'>
            입찰 없이 종료됐거나 판매자가 취소한 경매만 재출품할 수 있습니다.
            입찰·낙찰·결제 기록이 있거나 숨김·삭제된 경매는 제외됩니다.
          </p>
        </section>
      ) : (
        <RelistAuctionForm key={auctionUuid} data={result.data} />
      )}
    </div>
  );
}
