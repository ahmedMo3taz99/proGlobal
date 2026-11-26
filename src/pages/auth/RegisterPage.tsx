import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'motion/react';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { defaultCountry, toE164 } from '../../data/countries';
import { Alert, Button, Field, OtpField, PasswordField, PhoneField } from '../../components/store/ui';
import { safeNext } from '../../components/store/AccountButton';
import AuthFrame, { EMAIL_RE, phoneDigitsOk } from './AuthFrame';
import { useCountdown } from '../../lib/useCountdown';

const RESEND_SECONDS = 60;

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

  const [verificationId, setVerificationId] = useState('');
  const [code, setCode] = useState('');
  const [debugOtp, setDebugOtp] = useState<string | undefined>();
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useCountdown();

  const e164 = toE164(country.dial, phone);

  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  useEffect(() => { if (isSignedIn && !busy) navigate(next, { replace: true }); }, [isSignedIn, busy, next, navigate]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = t('auth.err_name');
    if (!EMAIL_RE.test(email.trim())) e.email = t('auth.err_email');
    if (!phoneDigitsOk(phone)) e.phone = t('auth.err_phone');
    if (password.length < 8) e.password = t('auth.err_password_len');
    return e;
  };

  const submitDetails = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    const e = validate();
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
        const known = ['name', 'email', 'phone', 'password'];
        if (Object.keys(err.fieldErrors).some(k => known.includes(k))) { setFormError(''); return; }
      }
      setFormError(err instanceof ApiError ? err.message : t('common.err_generic'));
    } finally {
      setBusy(false);
    }
  };

  const submitOtp = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    if (code.length !== 6) { setErrors({ code: t('auth.err_code') }); return; }
    setErrors({});
    setFormError('');
    setBusy(true);
    try {
      const res = await api.registerVerify(verificationId, code);
      signIn(res);
      navigate(next, { replace: true });
    } catch (err) {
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
      eyebrow={step === 'details' ? t('auth.register_eyebrow') : t('auth.otp_eyebrow')}
      title={step === 'details' ? t('auth.register_title') : t('auth.otp_title')}
      sub={step === 'details'
        ? t('auth.register_sub')
        : <>{t('auth.otp_sub')} <span dir="ltr" className="text-[#F0F0FF] font-semibold whitespace-nowrap">{e164}</span></>}
      footer={step === 'details'
        ? <>{t('auth.have_account')} <Link to={`/login${nextQs}`} className="text-[#C084FC] hover:text-[#F0F0FF] font-semibold transition-colors">{t('auth.sign_in')}</Link></>
        : undefined}>
      {/* Step indicator */}
      <ol className="flex items-center gap-2 mb-7" aria-label={t('auth.steps')}>
        {[t('auth.step_details'), t('auth.step_verify')].map((label, i) => {
          const active = (i === 0 && step === 'details') || (i === 1 && step === 'otp');
          const done = i === 0 && step === 'otp';
          return (
            <li key={label} className="flex items-center gap-2 flex-1" aria-current={active ? 'step' : undefined}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[10px] border transition-colors ${
                done ? 'bg-[#00E5FF]/10 border-[#00E5FF]/40 text-[#00E5FF]' : active ? 'bg-[#9333EA] border-[#9333EA] text-[#030303] font-bold' : 'border-[#1A1A2E] text-[#F0F0FF]/35'}`}>
                {done ? '✓' : i + 1}
              </span>
              <span className={`font-body text-[11px] ${active ? 'text-[#F0F0FF]/80' : 'text-[#F0F0FF]/35'}`}>{label}</span>
              {i === 0 && <span className="flex-1 h-px bg-[#1A1A2E]" />}
            </li>
          );
        })}
      </ol>

      <AnimatePresence mode="wait" initial={false}>
        {step === 'details' ? (
          <motion.form key="details" onSubmit={submitDetails} noValidate className="flex flex-col gap-4"
            initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.25 }}>
            <fieldset disabled={busy} className="contents">
              <Field label={t('auth.name')} autoComplete="name" required value={name}
                onChange={e => setName(e.target.value.slice(0, 120))} error={errors.name} />
              <Field label={t('auth.email')} type="email" autoComplete="email" dir="ltr" required value={email}
                onChange={e => setEmail(e.target.value)} error={errors.email} placeholder="name@example.com" />
              <PhoneField label={t('auth.phone_whatsapp')} country={country} onCountry={setCountry}
                value={phone} onChange={setPhone} error={errors.phone} required />
              <PasswordField label={t('auth.password')} autoComplete="new-password" required value={password}
                onChange={e => setPassword(e.target.value)} error={errors.password} hint={t('auth.password_hint')} />
            </fieldset>
            {formError && <Alert>{formError}</Alert>}
            <Button type="submit" loading={busy} className="w-full mt-1">
              {busy ? t('auth.sending_code') : t('auth.continue')}
            </Button>
          </motion.form>
        ) : (
          <motion.form key="otp" onSubmit={submitOtp} noValidate className="flex flex-col gap-5"
            initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.25 }}>
            <div className="flex items-center gap-3 rounded-xl border border-[#25D366]/25 bg-[#25D366]/5 px-4 py-3">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="#25D366" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.5-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" /></svg>
              <span className="font-body text-xs text-[#F0F0FF]/60 leading-relaxed">{t('auth.otp_whatsapp')}</span>
            </div>
            <OtpField label={t('auth.code')} value={code} onChange={setCode} error={errors.code} disabled={busy} />
            {debugOtp && <Alert tone="info">{t('auth.debug_otp')} <b dir="ltr" className="font-mono">{debugOtp}</b></Alert>}
            {info && !formError && <Alert tone="success">{info}</Alert>}
            {formError && <Alert>{formError}</Alert>}
            <Button type="submit" loading={busy} disabled={code.length !== 6} className="w-full">
              {busy ? t('auth.verifying') : t('auth.verify_create')}
            </Button>
            <div className="flex items-center justify-between gap-3 font-body text-xs">
              <button type="button" onClick={() => { setStep('details'); setFormError(''); }}
                className="text-[#F0F0FF]/45 hover:text-[#F0F0FF] transition-colors cursor-pointer">{t('auth.change_number')}</button>
              <button type="button" onClick={resend} disabled={cooldown > 0 || busy}
                className="text-[#C084FC] hover:text-[#F0F0FF] disabled:text-[#F0F0FF]/30 disabled:cursor-not-allowed transition-colors cursor-pointer">
                {cooldown > 0 ? t('auth.resend_in', { s: cooldown }) : t('auth.resend')}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </AuthFrame>
  );
}
