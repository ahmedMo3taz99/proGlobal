import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { defaultCountry, toE164 } from '../../data/countries';
import { Alert, Button, OtpField, PasswordField, PhoneField } from '../../components/store/ui';
import AuthFrame, { phoneDigitsOk } from './AuthFrame';
import { useCountdown } from '../../lib/useCountdown';

type Step = 'phone' | 'code' | 'password';

// Phone-based reset (API: auth/forgot-password/send-code → verify-code → set-password).
export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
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
  const [cooldown, setCooldown] = useCountdown();
  const e164 = toE164(country.dial, phone);

  useEffect(() => { window.scrollTo(0, 0); }, [step]);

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

  const verify = (ev: FormEvent) => {
    ev.preventDefault();
    if (code.length !== 6) { setFieldError(t('auth.err_code')); return; }
    setFieldError('');
    void run(async () => {
      const res = await api.forgotVerify(e164, code);
      setResetToken(res.reset_token);
      setStep('password');
    });
  };

  const save = (ev: FormEvent) => {
    ev.preventDefault();
    if (password.length < 8) { setFieldError(t('auth.err_password_len')); return; }
    setFieldError('');
    void run(async () => {
      const res = await api.setPassword(resetToken, password);
      if (res?.token) { signIn({ token: res.token }); navigate('/account', { replace: true }); }
      else navigate('/login', { replace: true });
    });
  };

  const titles: Record<Step, [string, string]> = {
    phone: [t('auth.forgot_title'), t('auth.forgot_sub')],
    code: [t('auth.otp_title'), t('auth.otp_sub')],
    password: [t('auth.new_password_title'), t('auth.new_password_sub')],
  };

  return (
    <AuthFrame eyebrow={t('auth.forgot_eyebrow')} title={titles[step][0]}
      sub={<>{titles[step][1]}{step === 'code' && <> <span dir="ltr" className="text-[#F0F0FF] font-semibold whitespace-nowrap">{e164}</span></>}</>}
      footer={<Link to="/login" className="text-[#C084FC] hover:text-[#F0F0FF] font-semibold transition-colors">{t('auth.back_to_login')}</Link>}>
      {step === 'phone' && (
        <form onSubmit={sendCode} noValidate className="flex flex-col gap-5">
          <PhoneField label={t('auth.phone')} country={country} onCountry={setCountry} value={phone}
            onChange={setPhone} error={fieldError} required disabled={busy} />
          {error && <Alert>{error}</Alert>}
          <Button type="submit" loading={busy} className="w-full">{t('auth.send_code')}</Button>
        </form>
      )}
      {step === 'code' && (
        <form onSubmit={verify} noValidate className="flex flex-col gap-5">
          <OtpField label={t('auth.code')} value={code} onChange={setCode} error={fieldError} disabled={busy} />
          {debugOtp && <Alert tone="info">{t('auth.debug_otp')} <b dir="ltr" className="font-mono">{debugOtp}</b></Alert>}
          {error && <Alert>{error}</Alert>}
          <Button type="submit" loading={busy} disabled={code.length !== 6} className="w-full">{t('auth.verify')}</Button>
          <div className="flex items-center justify-between font-body text-xs">
            <button type="button" onClick={() => setStep('phone')} className="text-[#F0F0FF]/45 hover:text-[#F0F0FF] transition-colors cursor-pointer">{t('auth.change_number')}</button>
            <button type="button" onClick={() => sendCode()} disabled={cooldown > 0 || busy}
              className="text-[#C084FC] hover:text-[#F0F0FF] disabled:text-[#F0F0FF]/30 disabled:cursor-not-allowed transition-colors cursor-pointer">
              {cooldown > 0 ? t('auth.resend_in', { s: cooldown }) : t('auth.resend')}
            </button>
          </div>
        </form>
      )}
      {step === 'password' && (
        <form onSubmit={save} noValidate className="flex flex-col gap-5">
          <PasswordField label={t('auth.new_password')} autoComplete="new-password" value={password}
            onChange={e => setPassword(e.target.value)} error={fieldError} hint={t('auth.password_hint')} disabled={busy} autoFocus />
          {error && <Alert>{error}</Alert>}
          <Button type="submit" loading={busy} className="w-full">{t('auth.save_password')}</Button>
        </form>
      )}
    </AuthFrame>
  );
}
