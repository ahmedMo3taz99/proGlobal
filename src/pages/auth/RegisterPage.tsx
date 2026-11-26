import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { defaultCountry, toE164 } from '../../data/countries';
import { Alert, Button, Field, PasswordField, PhoneField } from '../../components/store/ui';
import { safeNext } from '../../components/store/AccountButton';
import { useCountdown } from '../../lib/useCountdown';
import AuthFrame, { AuthError, EMAIL_RE, OtpBoxes, PasswordStrength, phoneDigitsOk, successDelay } from './AuthFrame';

const RESEND_SECONDS = 60;
const CODE_RE = /^\d{6}$/;

function Steps({ step }: { step: 'details' | 'otp' }) {
  const { t } = useTranslation();
  const labels = [t('auth.step_details'), t('auth.step_verify')];
  return (
    <ol className="flex items-center gap-3 mb-7" aria-label={t('auth.steps')}>
      {labels.map((label, i) => {
        const active = (i === 0 && step === 'details') || (i === 1 && step === 'otp');
        const done = i === 0 && step === 'otp';
        return (
          <li key={label} className="flex items-center gap-2.5 flex-1" aria-current={active ? 'step' : undefined}>
            <span className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-[11px] border transition-all duration-300 ${
              done ? 'bg-[#A57CFB]/10 border-[#A57CFB]/50 text-[#A57CFB]' : active ? 'bg-[#7D24F1] border-[#7D24F1] text-white shadow-[0_0_18px_rgba(125, 36, 241,0.6)]' : 'border-[#26232E] text-[#F5F3FA]/35'}`}>
              {done ? '✓' : i + 1}
            </span>
            <span className={`font-body text-xs ${active ? 'text-[#F5F3FA]/85' : 'text-[#F5F3FA]/40'}`}>{label}</span>
            {i === 0 && <span className="flex-1 h-px bg-gradient-to-r from-[#7D24F1]/50 to-[#26232E] rtl:bg-gradient-to-l" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

export default function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const { signIn, isSignedIn } = useAuth();

  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState(defaultCountry);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const done = useRef(false);

  const [verificationId, setVerificationId] = useState('');
  const [code, setCode] = useState('');
  const [debugOtp, setDebugOtp] = useState<string | undefined>();
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useCountdown();

  const e164 = toE164(country.dial, phone);

  useEffect(() => { if (isSignedIn && !done.current) navigate(next, { replace: true }); }, [isSignedIn, next, navigate]);

  const rules: Record<string, () => string> = {
    name: () => (name.trim().length < 2 ? t('auth.err_name') : ''),
    email: () => (EMAIL_RE.test(email.trim()) ? '' : t('auth.err_email')),
    phone: () => (phoneDigitsOk(phone) ? '' : t('auth.err_phone')),
    password: () => (password.length < 8 ? t('auth.err_password_len') : ''),
  };
  const blur = (field: string, value: string) => { if (value) setErrors(e => ({ ...e, [field]: rules[field]() })); };
  const clear = (field: string) => { if (errors[field]) setErrors(e => ({ ...e, [field]: '' })); };

  const submitDetails = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    const e: Record<string, string> = {};
    for (const [k, fn] of Object.entries(rules)) { const m = fn(); if (m) e[k] = m; }
    setErrors(e);
    setFormError('');
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const res = await api.register({
        name: name.trim(), email: email.trim().toLowerCase(), phone: e164,
        password, password_confirmation: password,
      });
      setVerificationId(res.verification_id);
      setDebugOtp(res.debug_otp);
      setCode('');
      setInfo('');
      setCooldown(RESEND_SECONDS);
      setStep('otp');
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'validation') {
        setErrors(err.fieldErrors);
        // Field-level messages are shown inline; keep the banner for anything else.
        if (Object.keys(err.fieldErrors).some(k => k in rules)) return;
      }
      setFormError(err instanceof ApiError ? err.message : t('common.err_generic'));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value: string) => {
    if (busy || success) return;
    if (!CODE_RE.test(value)) { setErrors({ code: t('auth.err_code') }); return; }
    setErrors({});
    setFormError('');
    setBusy(true);
    try {
      const res = await api.registerVerify(verificationId, value);
      done.current = true;
      signIn(res);
      setSuccess(t('auth.account_created'));
      window.setTimeout(() => navigate(next, { replace: true }), successDelay());
    } catch (err) {
      setCode('');
      setFormError(err instanceof ApiError ? err.message : t('common.err_generic'));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (cooldown > 0 || busy) return;
    setFormError('');
    setBusy(true);
    try {
      const res = await api.registerResend(e164);
      if (res.verification_id) setVerificationId(res.verification_id);
      setDebugOtp(res.debug_otp);
      setInfo(t('auth.code_resent'));
      setCode('');
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : t('common.err_generic'));
    } finally {
      setBusy(false);
    }
  };

  const nextQs = next !== '/account' ? `?next=${encodeURIComponent(next)}` : '';

  return (
    <AuthFrame
      stepKey={step} success={success}
      title={step === 'details' ? t('auth.register_title') : t('auth.otp_title')}
      sub={step === 'details'
        ? t('auth.register_sub')
        : <>{t('auth.otp_sub')} <span dir="ltr" className="text-[#F5F3FA] font-semibold whitespace-nowrap">{e164}</span></>}
      footer={step === 'details'
        ? <>{t('auth.have_account')} <Link to={`/login${nextQs}`} className="text-[#A57CFB] hover:text-[#F5F3FA] font-semibold transition-colors">{t('auth.sign_in')}</Link></>
        : undefined}>
      <Steps step={step} />

      {step === 'details' ? (
        <form onSubmit={submitDetails} noValidate className="flex flex-col gap-4">
          <fieldset disabled={busy} className="contents">
            <Field label={t('auth.name')} autoComplete="name" required autoFocus value={name}
              onChange={e => { setName(e.target.value.slice(0, 120)); clear('name'); }} onBlur={e => blur('name', e.target.value)}
              error={errors.name || undefined} />
            <Field label={t('auth.email')} type="email" autoComplete="email" dir="ltr" required value={email}
              onChange={e => { setEmail(e.target.value); clear('email'); }} onBlur={e => blur('email', e.target.value)}
              error={errors.email || undefined} placeholder="name@example.com" />
            <PhoneField label={t('auth.phone_whatsapp')} country={country} onCountry={setCountry}
              value={phone} onChange={v => { setPhone(v); clear('phone'); }} onBlur={() => blur('phone', phone)}
              error={errors.phone || undefined} required />
            <div>
              <PasswordField label={t('auth.password')} autoComplete="new-password" required value={password}
                onChange={e => { setPassword(e.target.value); clear('password'); }} onBlur={e => blur('password', e.target.value)}
                error={errors.password || undefined} hint={password ? undefined : t('auth.password_hint')} />
              <PasswordStrength password={password} />
            </div>
          </fieldset>
          <AuthError message={formError} />
          <Button type="submit" loading={busy} className="pg-pill w-full !rounded-2xl !py-4 !text-white text-[15px] mt-1">
            {busy ? t('auth.sending_code') : t('auth.continue')}
          </Button>
        </form>
      ) : (
        <form onSubmit={e => { e.preventDefault(); void verify(code); }} noValidate className="flex flex-col gap-5">
          <div className="flex items-center gap-3 rounded-2xl border border-[#25D366]/25 bg-[#25D366]/[0.06] px-4 py-3">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="#25D366" aria-hidden="true" className="shrink-0"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.5-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" /></svg>
            <span className="font-body text-xs text-[#F5F3FA]/65 leading-relaxed">{t('auth.otp_whatsapp')}</span>
          </div>
          <OtpBoxes label={t('auth.code')} value={code} onChange={v => { setCode(v); if (errors.code) setErrors({}); }}
            onComplete={v => void verify(v)} error={errors.code} disabled={busy} />
          {debugOtp && <Alert tone="info">{t('auth.debug_otp')} <b dir="ltr" className="font-mono">{debugOtp}</b></Alert>}
          {info && !formError && <Alert tone="success">{info}</Alert>}
          <AuthError message={formError} />
          <Button type="submit" loading={busy} disabled={!CODE_RE.test(code)} className="pg-pill w-full !rounded-2xl !py-4 !text-white text-[15px]">
            {busy ? t('auth.verifying') : t('auth.verify_create')}
          </Button>
          <div className="flex items-center justify-between gap-3 font-body text-xs">
            <button type="button" onClick={() => { setStep('details'); setFormError(''); }}
              className="text-[#F5F3FA]/50 hover:text-[#F5F3FA] transition-colors cursor-pointer">{t('auth.change_number')}</button>
            <button type="button" onClick={resend} disabled={cooldown > 0 || busy}
              className="tabular-nums text-[#A57CFB] hover:text-[#F5F3FA] disabled:text-[#F5F3FA]/35 disabled:cursor-not-allowed transition-colors cursor-pointer">
              {cooldown > 0 ? t('auth.resend_in', { s: cooldown }) : t('auth.resend')}
            </button>
          </div>
        </form>
      )}
    </AuthFrame>
  );
}
