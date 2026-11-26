import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { defaultCountry, toE164 } from '../../data/countries';
import { Button, Field, PasswordField, PhoneField } from '../../components/store/ui';
import { safeNext } from '../../components/store/AccountButton';
import { SIGNUP_ENABLED } from '../../lib/store';
import AuthFrame, { AuthError, EMAIL_RE, phoneDigitsOk, successDelay } from './AuthFrame';

type Mode = 'phone' | 'email';

export default function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const { signIn, isSignedIn } = useAuth();

  const [mode, setMode] = useState<Mode>('phone');
  const [country, setCountry] = useState(defaultCountry);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const done = useRef(false);

  // Already signed in when arriving: go straight on.
  useEffect(() => { if (isSignedIn && !done.current) navigate(next, { replace: true }); }, [isSignedIn, next, navigate]);

  const checkIdentifier = () =>
    mode === 'phone'
      ? (phoneDigitsOk(phone) ? '' : t('auth.err_phone'))
      : (EMAIL_RE.test(email.trim()) ? '' : t('auth.err_email'));

  const blurIdentifier = () => {
    if (!(mode === 'phone' ? phone : email)) return;
    setErrors(e => ({ ...e, identifier: checkIdentifier() }));
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy || success) return;
    const e: Record<string, string> = {};
    const idErr = checkIdentifier();
    if (idErr) e.identifier = idErr;
    if (!password) e.password = t('auth.err_password_required');
    setErrors(e);
    setFormError('');
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const identifier = mode === 'phone' ? toE164(country.dial, phone) : email.trim().toLowerCase();
      const res = await api.login(identifier, password);
      done.current = true;
      signIn(res);
      setSuccess(t('auth.welcome_back', { name: res.user?.name?.split(' ')[0] ?? '' }));
      window.setTimeout(() => navigate(next, { replace: true }), successDelay());
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'validation') setErrors(err.fieldErrors);
      setFormError(err instanceof ApiError ? err.message : t('common.err_generic'));
    } finally {
      setBusy(false);
    }
  };

  const nextQs = next !== '/dashboard' ? `?next=${encodeURIComponent(next)}` : '';
  const tabs: [Mode, string][] = [['phone', t('auth.phone')], ['email', t('auth.email')]];

  return (
    <AuthFrame title={t('auth.login_title')} sub={t('auth.login_sub')} success={success}
      footer={SIGNUP_ENABLED
        ? <>{t('auth.no_account')} <Link to={`/register${nextQs}`} className="text-lavender hover:text-ink font-medium transition-colors">{t('auth.create_account')}</Link></>
        // No WhatsApp sender yet: accounts are created by the first purchase.
        : <span className="block max-w-sm mx-auto leading-relaxed">{t('auth.auto_account')}</span>}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        {/* Phone / email switch with a sliding highlight (CSS transform, mirrors in RTL). */}
        <div role="tablist" aria-label={t('auth.sign_in_with')} className="relative grid grid-cols-2 p-1 rounded-full bg-surface border border-white/10">
          <span aria-hidden="true"
            className={`absolute top-1 bottom-1 start-1 w-[calc(50%-4px)] rounded-full bg-primary shadow-[0_8px_24px_-10px_rgba(125,36,241,0.9),inset_0_0_0_1px_rgba(255,255,255,0.14)] transition-transform duration-300 ease-out ${mode === 'email' ? 'translate-x-full rtl:-translate-x-full' : ''}`} />
          {tabs.map(([m, label]) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m}
              onClick={() => { setMode(m); setErrors({}); setFormError(''); }}
              className={`relative z-10 rounded-full py-2.5 text-sm font-medium transition-colors duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60 ${mode === m ? 'text-white' : 'text-muted hover:text-ink'}`}>
              {label}
            </button>
          ))}
        </div>

        <fieldset disabled={busy} className="contents">
          {mode === 'phone' ? (
            <PhoneField label={t('auth.phone')} country={country} onCountry={setCountry}
              value={phone} onChange={v => { setPhone(v); if (errors.identifier) setErrors(e => ({ ...e, identifier: '' })); }}
              onBlur={blurIdentifier} error={errors.identifier || undefined} required />
          ) : (
            <Field label={t('auth.email')} type="email" autoComplete="email" dir="ltr" required autoFocus
              value={email} onChange={e => { setEmail(e.target.value); if (errors.identifier) setErrors(x => ({ ...x, identifier: '' })); }}
              onBlur={blurIdentifier} error={errors.identifier || undefined} placeholder="name@example.com" />
          )}
          <div>
            <PasswordField label={t('auth.password')} autoComplete="current-password" required
              value={password} onChange={e => { setPassword(e.target.value); if (errors.password) setErrors(x => ({ ...x, password: '' })); }}
              error={errors.password || undefined} />
            {SIGNUP_ENABLED && (
              <div className="mt-2.5 text-end">
                <Link to="/forgot-password" className="text-xs text-muted hover:text-lavender transition-colors">{t('auth.forgot')}</Link>
              </div>
            )}
          </div>
        </fieldset>

        <AuthError message={formError} />

        <Button type="submit" loading={busy} variant="light" size="lg" className="w-full mt-1">
          {busy ? t('auth.signing_in') : t('auth.sign_in')}
        </Button>
      </form>
    </AuthFrame>
  );
}
