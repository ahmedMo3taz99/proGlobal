import { useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { nextStepFor, rememberOrder, storeCryptoPayment } from '../../lib/checkout';
import { buildOrderBody, clearDraft, draftCountry, loadDraft, parsePackageId } from '../../lib/cryptoDraft';
import { COINS, networkShort, rememberOrderPackage } from '../../lib/cryptoNetworks';
import { findPackage, useCatalog } from '../../lib/catalog';
import { ltr, money } from '../../lib/format';
import { NetworkList } from '../../components/store/CryptoPicker';
import { CryptoFlowShell } from '../../components/store/CryptoFlow';
import { Alert, Button } from '../../components/store/ui';

/**
 * Crypto step 2 — choose the transfer network, then create the order (same body the
 * checkout always sent) and open the deposit screen.
 */
export default function CryptoNetworkPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { packageId: raw, coin: rawCoin } = useParams<{ packageId: string; coin: string }>();
  const { isSignedIn, user } = useAuth();
  const catalog = useCatalog();
  const packageId = parsePackageId(raw);
  // Only coins from our own list; anything else goes back to the coin page.
  const coin = COINS.find(c => c.coin.toLowerCase() === String(rawCoin ?? '').toLowerCase()) ?? null;
  const draft = useMemo(() => (packageId ? loadDraft(packageId) : null), [packageId]);

  const prefer = (location.state as { currency?: unknown } | null)?.currency;
  const [currency, setCurrency] = useState<string | null>(() => {
    if (!coin) return null;
    if (coin.networks.length === 1) return coin.networks[0].code; // one network: preselected
    return coin.networks.find(n => n.code === prefer)?.code ?? null;
  });
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!packageId) return <Navigate to="/bots" replace />;
  if (!draft || (!draft.guest && !isSignedIn)) return <Navigate to={`/checkout/${packageId}`} replace />;
  if (!coin) return <Navigate to={`/checkout/${packageId}/crypto`} replace />;

  const hit = catalog.status === 'ready' ? findPackage(catalog.bots, packageId) : null;
  const total = draft.coupon ? Math.max(0, draft.coupon.final_price) : hit?.plan.price ?? null;
  const net = coin.networks.find(n => n.code === currency) ?? null;
  const coinPage = `/checkout/${packageId}/crypto`;

  const getAddress = async () => {
    if (busy) return;
    if (!net) {
      setError(t('cpay.err_network', { coin: coin.coin }));
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"] input')?.focus());
      return;
    }
    const country = draft.guest ? draftCountry(draft.guest) : undefined;
    if (!isSignedIn && (!draft.guest || !country)) { navigate(`/checkout/${packageId}`, { replace: true }); return; }
    setBusy(true);
    setFormError('');
    try {
      const order = await api.createOrder(buildOrderBody({
        packageId, method: 'arrows', currency: net.code, couponCode: draft.coupon?.code ?? null,
        signedIn: isSignedIn, userName: user?.name,
        guest: draft.guest && country ? { name: draft.guest.name, phone: draft.guest.phone, dial: country.dial, email: draft.guest.email } : null,
      }));
      rememberOrder(order.order_id);
      clearDraft();
      const step = nextStepFor(order, net.code);
      if (step.kind === 'activated') navigate(`/payment/callback?status=success&order_id=${step.orderId}`);
      else if (step.kind === 'crypto') {
        // Payment details travel in router state + sessionStorage, never in the URL.
        storeCryptoPayment(step.payment);
        rememberOrderPackage(step.payment.orderId, packageId);
        navigate(`/payment/crypto?order_id=${step.payment.orderId}`, { state: { crypto: step.payment } });
      }
      else if (step.kind === 'redirect') { window.location.assign(step.url); return; }
      else setFormError(t('checkout.err_no_url'));
      setBusy(false);
    } catch (err) {
      setBusy(false);
      setFormError(err instanceof ApiError ? err.message : t('common.err_generic'));
    }
  };

  const amount = total !== null ? ltr(money(total)) : '';

  return (
    <CryptoFlowShell step={2} draft={draft} coin={coin.coin} network={net ? networkShort(net) : undefined}
      back={{ to: coinPage, label: t('cpay.change_coin') }}
      title={t('cpay.network_title', { coin: coin.coin })} sub={t('cpay.network_sub')}>
      <NetworkList coin={coin} value={currency} disabled={busy} error={error || undefined}
        onChange={c => { setCurrency(c); setError(''); }} />

      {formError && (
        <div className="mt-5">
          <Alert>
            {formError}{' '}
            <Link to={`/checkout/${packageId}`} className="underline underline-offset-2 text-lavender hover:text-ink">{t('cpay.edit_details')}</Link>
          </Alert>
        </div>
      )}

      <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3">
        <Link to={coinPage} state={{ coin: coin.coin }} className="pg-btn pg-btn--ghost pg-btn--lg sm:w-auto w-full">
          {t('cpay.change_coin')}
        </Link>
        <Button type="button" variant="light" size="lg" loading={busy} onClick={() => void getAddress()} className="w-full sm:flex-1">
          {busy ? t('checkout.redirecting') : t('cpay.get_address', { amount, coin: coin.coin })}
        </Button>
      </div>
      <p className="mt-4 text-[11px] text-muted/80 leading-relaxed">{t('cpay.address_note')}</p>
    </CryptoFlowShell>
  );
}
