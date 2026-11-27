import { useMemo } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { loadDraft, parsePackageId } from '../../lib/cryptoDraft';
import { CoinList } from '../../components/store/CryptoPicker';
import { CryptoFlowShell } from '../../components/store/CryptoFlow';

/** Crypto step 1 — choose the coin. Needs the checkout draft for this package. */
export default function CryptoCoinPage() {
  const { t } = useTranslation();
  const { packageId: raw } = useParams<{ packageId: string }>();
  const location = useLocation();
  const { isSignedIn } = useAuth();
  const packageId = parsePackageId(raw);
  const draft = useMemo(() => (packageId ? loadDraft(packageId) : null), [packageId]);

  if (!packageId) return <Navigate to="/bots" replace />;
  if (!draft || (!draft.guest && !isSignedIn)) return <Navigate to={`/checkout/${packageId}`} replace />;

  // Highlight the coin the customer had before (back from the network or deposit page).
  const last = (location.state as { coin?: unknown } | null)?.coin;
  const base = `/checkout/${packageId}/crypto`;

  return (
    <CryptoFlowShell step={1} draft={draft}
      back={{ to: `/checkout/${packageId}`, label: t('cpay.back_checkout') }}
      title={t('cpay.coin_title')} sub={t('cpay.coin_sub')}>
      <CoinList current={typeof last === 'string' ? last : null} hrefFor={c => `${base}/${c.coin.toLowerCase()}`} />
    </CryptoFlowShell>
  );
}
