import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { defaultCountry, toE164 } from '../../data/countries';
import { Alert, Button, PasswordField, PhoneField } from '../../components/store/ui';
import { safeNext } from '../../components/store/AccountButton';
import { useCountdown } from '../../lib/useCountdown';
import AuthFrame, { AuthError, OtpBoxes, PasswordStrength, phoneDigitsOk, successDelay } from './AuthFrame';

type Step = 'phone' | 'code' | 'password';
const CODE_RE = /^\d{6}$/;

// Phone-based reset (API: auth/forgot-password/send-code → verify-code → set-password).
export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const { signIn } = useAuth();

  const [step, setStep] = useState<Step>('phone');
  const [country, setCountry] = useState(defaultCountry);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [debugOtp, setDebugOtp] = useState<string | undefined>();
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [cooldown, setCooldown] = useCountdown();
  const e164 = toE164(country.dial, phone);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setError('');
    setBusy(true);
    try { await fn(); }
    catch (err) { setError(err instanceof ApiError ? err.message : t('common.err_generic')); }
    finally { setBusy(false); }
  };

  const sendCode = (ev?: FormEvent) => {
    ev?.preventDefault();
    if (!phoneDigitsOk(phone)) { setFieldError(t('auth.err_phone')); return; }
    setFieldError('');
    void run(async () => {
      const res = await api.forgotSend(e164);
      setDebugOtp(res.debug_otp);
      setCode('');
      setCooldown(60);
      setStep('code');
    });
  };

  const verify = (value: string) => {
    if (!CODE_RE.test(value)) { setFieldError(t('auth.err_code')); return; }
    setFieldError('');
    void run(async () => {
      try {
        const res = await api.forgotVerify(e164, value);
        setResetToken(res.reset_token);
        setStep('password');
      } catch (err) { setCode(''); throw err; }
    });
  };

  const save = (ev: FormEvent) => {
    ev.preventDefault();
    if (password.length < 8) { setFieldError(t('auth.err_password_len')); return; }
    setFieldError('');
    void run(async () => {
      const res = await api.setPassword(resetToken, password);
      if (res?.token) {
        signIn({ token: res.token });
        setSuccess(t('auth.password_updated'));
        window.setTimeout(() => navigate(next, { replace: true }), successDelay());
      } else {
        setSuccess(t('auth.password_updated'));
        window.setTimeout(() => navigate('/login', { replace: true }), successDelay());
      }
    });
  };

  const titles: Record<Step, [string, string]> = {
    phone: [t('auth.forgot_title'), t('auth.forgot_sub')],
    code: [t('auth.otp_title'), t('auth.otp_sub')],
    password: [t('auth.new_password_title'), t('auth.new_password_sub')],
  };
  const stepIndex = ['phone', 'code', 'password'].indexOf(step);

  return (
    <AuthFrame stepKey={step} success={success} title={titles[step][0]}
      sub={<>{titles[step][1]}{step === 'code' && <> <span dir="ltr" className="text-[#F0F0FF] font-semibold whitespace-nowrap">{e164}</span></>}</>}
      footer={<Link to="/login" className="text-[#C084FC] hover:text-[#F0F0FF] font-semibold transition-colors">{t('auth.back_to_login')}</Link>}>
      {/* Three-segment progress */}
      <div className="grid grid-cols-3 gap-1.5 mb-7" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={stepIndex + 1} aria-label={t('auth.steps')}>
        {[0, 1, 2].map(i => (
          <span key={i} className={`h-1 rounded-full transition-colors duration-500 ${i <= stepIndex ? 'bg-gradient-to-r from-[#9333EA] to-[#00E5FF]' : 'bg-[#1A1A2E]'}`} />
        ))}
      </div>

      {step === 'phone' && (
        <form onSubmit={sendCode} noValidate className="flex flex-col gap-5">
          <PhoneField label={t('auth.phone')} country={country} onCountry={setCountry} value={phone}
            onChange={v => { setPhone(v); setFieldError(''); }} error={fieldError || undefined} required disabled={busy} />
          <AuthError message={error} />
          <Button type="submit" loading={busy} className="pg-pill w-full !rounded-2xl !py-4 !text-white text-[15px]">{t('auth.send_code')}</Button>
        </form>
      )}
      {step === 'code' && (
        <form onSubmit={e => { e.preventDefault(); verify(code); }} noValidate className="flex flex-col gap-5">
          <OtpBoxes label={t('auth.code')} value={code} onChange={v => { setCode(v); setFieldError(''); }}
            onComplete={verify} error={fieldError || undefined} disabled={busy} />
          {debugOtp && <Alert tone="info">{t('auth.debug_otp')} <b dir="ltr" className="font-mono">{debugOtp}</b></Alert>}
          <AuthError message={error} />
          <Button type="submit" loading={busy} disabled={!CODE_RE.test(code)} className="pg-pill w-full !rounded-2xl !py-4 !text-white text-[15px]">{t('auth.verify')}</Button>
          <div className="flex items-center justify-between font-body text-xs">
            <button type="button" onClick={() => { setStep('phone'); setError(''); }} className="text-[#F0F0FF]/50 hover:text-[#F0F0FF] transition-colors cursor-pointer">{t('auth.change_number')}</button>
            <button type="button" onClick={() => sendCode()} disabled={cooldown > 0 || busy}
              className="tabular-nums text-[#C084FC] hover:text-[#F0F0FF] disabled:text-[#F0F0FF]/35 disabled:cursor-not-allowed transition-colors cursor-pointer">
              {cooldown > 0 ? t('auth.resend_in', { s: cooldown }) : t('auth.resend')}
            </button>
          </div>
        </form>
      )}
      {step === 'password' && (
        <form onSubmit={save} noValidate className="flex flex-col gap-5">
          <div>
            <PasswordField label={t('auth.new_password')} autoComplete="new-password" value={password}
              onChange={e => { setPassword(e.target.value); setFieldError(''); }} error={fieldError || undefined}
              hint={password ? undefined : t('auth.password_hint')} disabled={busy} autoFocus />
            <PasswordStrength password={password} />
          </div>
          <AuthError message={error} />
          <Button type="submit" loading={busy} className="pg-pill w-full !rounded-2xl !py-4 !text-white text-[15px]">{t('auth.save_password')}</Button>
        </form>
      )}
    </AuthFrame>
  );
}
