import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { defaultCountry, toE164 } from '../../data/countries';
import { Alert, Button, Field, PasswordField, PhoneField } from '../../components/store/ui';
import { safeNext } from '../../components/store/AccountButton';
import AuthFrame, { EMAIL_RE, phoneDigitsOk } from './AuthFrame';
import { SIGNUP_ENABLED } from '../../lib/store';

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

  useEffect(() => { window.scrollTo(0, 0); }, []);
  useEffect(() => { if (isSignedIn && !busy) navigate(next, { replace: true }); }, [isSignedIn, busy, next, navigate]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (mode === 'phone' && !phoneDigitsOk(phone)) e.identifier = t('auth.err_phone');
    if (mode === 'email' && !EMAIL_RE.test(email.trim())) e.identifier = t('auth.err_email');
    if (!password) e.password = t('auth.err_password_required');
    return e;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    const e = validate();
    setErrors(e);
    setFormError('');
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const identifier = mode === 'phone' ? toE164(country.dial, phone) : email.trim().toLowerCase();
      const res = await api.login(identifier, password);
      signIn(res);
      navigate(next, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'validation') setErrors(err.fieldErrors);
      setFormError(err instanceof ApiError ? err.message : t('common.err_generic'));
    } finally {
      setBusy(false);
    }
  };

  const tab = (m: Mode, label: string) => (
    <button type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setErrors({}); }}
      className={`flex-1 rounded-lg py-2 font-body text-xs font-semibold tracking-wide transition-all duration-300 cursor-pointer ${
        mode === m ? 'bg-[#9333EA]/15 text-[#E9D5FF] shadow-[inset_0_0_0_1px_rgba(147,51,234,0.45)]' : 'text-[#F0F0FF]/45 hover:text-[#F0F0FF]/80'}`}>
      {label}
    </button>
  );

  const nextQs = next !== '/account' ? `?next=${encodeURIComponent(next)}` : '';

  return (
    <AuthFrame eyebrow={t('auth.login_eyebrow')} title={t('auth.login_title')} sub={t('auth.login_sub')}
      footer={SIGNUP_ENABLED
        ? <>{t('auth.no_account')} <Link to={`/register${nextQs}`} className="text-[#C084FC] hover:text-[#F0F0FF] font-semibold transition-colors">{t('auth.create_account')}</Link></>
        // No WhatsApp sender yet: accounts are created by the first purchase.
        : <span className="block max-w-sm mx-auto leading-relaxed">{t('auth.auto_account')}</span>}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <div role="tablist" aria-label={t('auth.sign_in_with')} className="flex gap-1 p-1 rounded-xl bg-[#030303] border border-[#1A1A2E]">
          {tab('phone', t('auth.phone'))}
          {tab('email', t('auth.email'))}
        </div>

        <fieldset disabled={busy} className="contents">
          {mode === 'phone' ? (
            <PhoneField label={t('auth.phone')} country={country} onCountry={setCountry}
              value={phone} onChange={setPhone} error={errors.identifier} required />
          ) : (
            <Field label={t('auth.email')} type="email" autoComplete="email" dir="ltr" required
              value={email} onChange={e => setEmail(e.target.value)} error={errors.identifier} placeholder="name@example.com" />
          )}
          <div>
            <PasswordField label={t('auth.password')} autoComplete="current-password" required
              value={password} onChange={e => setPassword(e.target.value)} error={errors.password} />
            {SIGNUP_ENABLED && (
              <div className="mt-2 text-end">
                <Link to="/forgot-password" className="font-body text-xs text-[#F0F0FF]/45 hover:text-[#C084FC] transition-colors">{t('auth.forgot')}</Link>
              </div>
            )}
          </div>
        </fieldset>

        {formError && <Alert>{formError}</Alert>}

        <Button type="submit" loading={busy} className="w-full mt-1">
          {busy ? t('auth.signing_in') : t('auth.sign_in')}
        </Button>
      </form>
    </AuthFrame>
  );
}
