import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, PasswordField, PhoneField } from '../../components/store/ui';
import { COUNTRIES, defaultCountry, detectCountryIso, localDigits, toE164, type Country } from '../../data/countries';
import { ApiError } from '../../lib/api';
import { accountApi } from '../../lib/accountApi';
import { useAuth } from '../../lib/auth';
import { date } from '../../lib/format';
import type { ApiUser, Lang, ProfileUpdate } from '../../lib/types';
import { Icon } from './icons';
import { KEYS, useProfile } from './model';
import { errorMessage, mutate } from './resource';
import { Avatar, Detail, ErrorState, PageHeader, Panel, Skeleton, useFlash } from './parts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[a-zA-Z0-9_]{3,30}$/;
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const AVATAR_MAX = 5 * 1024 * 1024;

const isGuestEmail = (e: string | null | undefined) => !!e && e.endsWith('@guest.temp');

/** "+966501234567" → Saudi Arabia + "501234567" (longest matching dial code; the visitor's own country wins ties). */
function splitPhone(phone: string | null | undefined): { country: Country; local: string } {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (!digits || !(phone ?? '').trim().startsWith('+')) return { country: defaultCountry(), local: phone ? localDigits(phone) : '' };
  const home = detectCountryIso();
  let best: Country | null = null;
  for (const c of COUNTRIES) {
    if (!digits.startsWith(c.dial)) continue;
    if (!best || c.dial.length > best.dial.length || (c.dial.length === best.dial.length && c.iso === home)) best = c;
  }
  return best ? { country: best, local: digits.slice(best.dial.length) } : { country: defaultCountry(), local: digits };
}

function useSaveUser() {
  const { setUser } = useAuth();
  return (u: ApiUser) => {
    mutate<ApiUser>(KEYS.profile, prev => ({ ...(prev ?? {}), ...u }));
    setUser(u);
  };
}

export default function ProfilePage() {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  const profile = useProfile();
  const me = profile.data;

  return (
    <>
      <PageHeader title={t('dashboard.profile.title')} sub={t('dashboard.profile.sub')} />
      {profile.loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6" role="status" aria-label={t('dashboard.common.loading')}>
          <Skeleton className="h-80 !rounded-card" /><Skeleton className="h-96 !rounded-card" />
        </div>
      ) : profile.error || !me ? (
        <Panel><ErrorState message={errorMessage(profile.error, '')} onRetry={profile.reload} /></Panel>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-6 items-start">
          <div className="flex flex-col gap-6 lg:sticky lg:top-24">
            <IdentityCard me={me} />
            <Panel title={t('dashboard.profile.account_info')} bodyClass="px-5 sm:px-6 pb-4 pt-2">
              <dl>
                <Detail label={t('dashboard.profile.account_id')} ltr>#{me.id}</Detail>
                {me.created_at && <Detail label={t('dashboard.profile.member_since')}>{date(me.created_at, lang)}</Detail>}
                {me.email && !isGuestEmail(me.email) && (
                  <Detail label={t('dashboard.profile.email_status')}>
                    <span className={`inline-flex items-center gap-1.5 ${me.email_verified_at ? 'text-success' : 'text-muted'}`}>
                      <Icon name={me.email_verified_at ? 'check' : 'info'} size={14} />
                      {me.email_verified_at ? t('dashboard.profile.verified') : t('dashboard.profile.not_verified')}
                    </span>
                  </Detail>
                )}
              </dl>
            </Panel>
          </div>
          <div className="flex flex-col gap-6 min-w-0">
            <PersonalForm me={me} />
            <UsernameForm me={me} />
            <PasswordForm />
          </div>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------- identity + avatar

function IdentityCard({ me }: { me: ApiUser }) {
  const { t } = useTranslation();
  const save = useSaveUser();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useFlash();

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setError(''); setOk('');
    if (!AVATAR_TYPES.includes(f.type)) { setError(t('dashboard.profile.avatar_err_type')); return; }
    if (f.size > AVATAR_MAX) { setError(t('dashboard.profile.avatar_err_size')); return; }
    setPreview(URL.createObjectURL(f));
    setBusy(true);
    try {
      const res = await accountApi.updateAvatar(f);
      save({ ...me, ...(res?.user ?? {}), avatar: res?.avatar ?? res?.user?.avatar ?? me.avatar });
      setPreview(null);
      setOk(t('dashboard.profile.avatar_saved'));
    } catch (e) {
      setPreview(null);
      setError(e instanceof ApiError ? (e.fieldErrors.avatar ?? e.message) : t('common.err_generic'));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <section className="pg-glow-card overflow-hidden" aria-label={t('dashboard.profile.avatar')}>
      <div className="absolute inset-x-0 top-0 h-28 pg-violet-wash" aria-hidden="true" />
      <div className="relative flex flex-col items-center text-center px-6 pt-8 pb-6">
        <div className="relative">
          <Avatar name={me.name} src={preview ?? me.avatar} size={112} className={busy ? 'opacity-60' : ''} />
          {busy && <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true"><Icon name="refresh" size={22} className="animate-spin text-ink" /></span>}
          <button type="button" onClick={() => input.current?.click()} disabled={busy}
            aria-label={t('dashboard.profile.avatar_change')}
            className="absolute bottom-0.5 end-0.5 w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center border-2 border-card shadow-[0_6px_20px_-6px_rgba(125,36,241,0.9)] hover:bg-[#8B3BF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-60">
            <Icon name="camera" size={16} />
          </button>
          <input ref={input} type="file" accept={AVATAR_TYPES.join(',')} className="sr-only" tabIndex={-1} aria-hidden="true"
            onChange={e => pick(e.target.files?.[0])} />
        </div>
        <p className="mt-4 text-lg font-medium text-ink break-words max-w-full">{me.name}</p>
        {me.username && <p className="text-xs text-lavender mt-0.5" dir="ltr">@{me.username}</p>}
        <div className="mt-2 flex flex-col gap-0.5 text-xs text-muted">
          {me.email && !isGuestEmail(me.email) && <bdi dir="ltr" className="break-all">{me.email}</bdi>}
          {me.phone && <bdi dir="ltr">{me.phone}</bdi>}
        </div>
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="pg-btn pg-btn--ghost pg-btn--sm mt-5">
          <Icon name="camera" size={15} />{t('dashboard.profile.avatar_change')}
        </button>
        <p className="mt-2 text-[11px] text-muted/80">{t('dashboard.profile.avatar_hint')}</p>
        <div aria-live="polite" className="w-full">
          {error && <div className="mt-4 text-start"><Alert>{error}</Alert></div>}
          {ok && <div className="mt-4 text-start"><Alert tone="success">{ok}</Alert></div>}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- personal info

function PersonalForm({ me }: { me: ApiUser }) {
  const { t } = useTranslation();
  const save = useSaveUser();
  const initialPhone = splitPhone(me.phone);
  const [name, setName] = useState(me.name ?? '');
  const [email, setEmail] = useState(isGuestEmail(me.email) ? '' : me.email ?? '');
  const [country, setCountry] = useState<Country>(initialPhone.country);
  const [phone, setPhone] = useState(initialPhone.local);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useFlash();

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    setFormError(''); setOk('');
    const e: Record<string, string> = {};
    const n = name.trim();
    const em = email.trim().toLowerCase();
    const digits = localDigits(phone);
    if (!n) e.name = t('dashboard.profile.err_required');
    if (em && !EMAIL_RE.test(em)) e.email = t('dashboard.profile.err_email');
    if (!em && me.email && !isGuestEmail(me.email)) e.email = t('dashboard.profile.err_required');
    if (!digits) e.phone = t('dashboard.profile.err_required');
    else if (digits.length < 6 || digits.length > 14) e.phone = t('dashboard.profile.err_phone');
    setErrors(e);
    if (Object.keys(e).length) return;

    // Only send what changed ("sometimes" rules on the API).
    const body: ProfileUpdate = {};
    if (n !== me.name) body.name = n;
    if (em && em !== (me.email ?? '').toLowerCase()) body.email = em;
    const e164 = toE164(country.dial, phone);
    if (e164 !== (me.phone ?? '')) body.phone = e164;
    if (!Object.keys(body).length) { setOk(t('dashboard.profile.no_changes')); return; }

    setBusy(true);
    try {
      const res = await accountApi.updateProfile(body);
      save({ ...me, ...body, ...(res?.user ?? {}) });
      setOk(t('dashboard.profile.saved'));
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'validation') setErrors(err.fieldErrors);
      else setFormError(err instanceof ApiError ? err.message : t('common.err_generic'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title={t('dashboard.profile.personal')}>
      <p className="text-xs text-muted -mt-2 mb-5">{t('dashboard.profile.personal_sub')}</p>
      <form onSubmit={submit} noValidate className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label={t('dashboard.profile.name')} value={name} onChange={e => setName(e.target.value)} autoComplete="name" maxLength={255}
          required error={errors.name} className="md:col-span-2" />
        <Field label={t('dashboard.profile.email')} type="email" dir="ltr" value={email} onChange={e => setEmail(e.target.value)}
          autoComplete="email" inputMode="email" maxLength={255} error={errors.email} />
        <div>
          <PhoneField label={t('dashboard.profile.phone')} country={country} onCountry={setCountry} value={phone} onChange={setPhone}
            error={errors.phone} required />
          {!errors.phone && <p className="mt-1.5 text-xs text-muted/80">{t('dashboard.profile.phone_hint')}</p>}
        </div>
        <div className="md:col-span-2 flex flex-col-reverse sm:flex-row sm:items-center gap-3" aria-live="polite">
          <Button type="submit" loading={busy}>{t('dashboard.profile.save')}</Button>
          {ok && <p className="text-sm text-success inline-flex items-center gap-1.5"><Icon name="check" size={16} />{ok}</p>}
        </div>
        {formError && <div className="md:col-span-2"><Alert>{formError}</Alert></div>}
      </form>
    </Panel>
  );
}

// ---------------------------------------------------------------- username

function UsernameForm({ me }: { me: ApiUser }) {
  const { t } = useTranslation();
  const save = useSaveUser();
  const [value, setValue] = useState(me.username ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useFlash();

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    setOk('');
    const v = value.trim();
    if (!USERNAME_RE.test(v)) { setError(t('dashboard.profile.err_username')); return; }
    if (v === me.username) { setError(''); setOk(t('dashboard.profile.no_changes')); return; }
    setError(''); setBusy(true);
    try {
      const res = await accountApi.updateUsername(v);
      save({ ...me, username: v, ...(res?.user ?? {}) });
      setOk(t('dashboard.profile.username_saved'));
    } catch (err) {
      setError(err instanceof ApiError ? (err.fieldErrors.username ?? err.message) : t('common.err_generic'));
    } finally { setBusy(false); }
  };

  return (
    <Panel title={t('dashboard.profile.username')}>
      <form onSubmit={submit} noValidate className="flex flex-col sm:flex-row sm:items-start gap-3">
        <Field label={t('dashboard.profile.username')} className="flex-1 [&_label]:sr-only" dir="ltr" value={value}
          onChange={e => setValue(e.target.value.replace(/\s/g, ''))} autoComplete="username" maxLength={30}
          error={error} hint={t('dashboard.profile.username_sub')} placeholder="your_name" />
        <Button type="submit" variant="outline" loading={busy} className="sm:mt-0.5">{t('dashboard.profile.username_save')}</Button>
      </form>
      <div aria-live="polite">{ok && <p className="mt-3 text-sm text-success inline-flex items-center gap-1.5"><Icon name="check" size={16} />{ok}</p>}</div>
    </Panel>
  );
}

// ---------------------------------------------------------------- password

function PasswordForm() {
  const { t } = useTranslation();
  const [oldP, setOldP] = useState('');
  const [newP, setNewP] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useFlash(5000);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    setFormError(''); setOk('');
    const e: Record<string, string> = {};
    if (!oldP) e.old_password = t('dashboard.profile.err_required');
    else if (oldP.length < 8) e.old_password = t('dashboard.profile.err_min8');
    if (newP.length < 8) e.new_password = t('dashboard.profile.err_min8');
    else if (newP === oldP) e.new_password = t('dashboard.profile.err_same');
    if (confirm !== newP) e.new_password_confirmation = t('dashboard.profile.err_match');
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await accountApi.updatePassword(oldP, newP);
      setOldP(''); setNewP(''); setConfirm('');
      setOk(t('dashboard.profile.password_saved'));
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'validation') setErrors(err.fieldErrors);
      // The API answers these two with HTTP 400 and an Arabic-only message: map them to the field.
      else if (err instanceof ApiError && err.status === 400 && /القديمة غير صحيحة/.test(err.message)) setErrors({ old_password: t('dashboard.profile.err_old_wrong') });
      else if (err instanceof ApiError && err.status === 400 && /نفس كلمة المرور/.test(err.message)) setErrors({ new_password: t('dashboard.profile.err_same') });
      else setFormError(err instanceof ApiError ? err.message : t('common.err_generic'));
    } finally { setBusy(false); }
  };

  return (
    <Panel title={t('dashboard.profile.password')}>
      <p className="text-xs text-muted -mt-2 mb-5">{t('dashboard.profile.password_sub')}</p>
      <form onSubmit={submit} noValidate className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <PasswordField label={t('dashboard.profile.old_password')} value={oldP} onChange={e => setOldP(e.target.value)}
          autoComplete="current-password" error={errors.old_password} className="md:col-span-2" />
        <PasswordField label={t('dashboard.profile.new_password')} value={newP} onChange={e => setNewP(e.target.value)}
          autoComplete="new-password" error={errors.new_password} />
        <PasswordField label={t('dashboard.profile.confirm_password')} value={confirm} onChange={e => setConfirm(e.target.value)}
          autoComplete="new-password" error={errors.new_password_confirmation} />
        <div className="md:col-span-2 flex flex-col-reverse sm:flex-row sm:items-center gap-3" aria-live="polite">
          <Button type="submit" variant="outline" loading={busy}><Icon name="lock" size={16} />{t('dashboard.profile.password_save')}</Button>
          {ok && <p className="text-sm text-success inline-flex items-center gap-1.5"><Icon name="check" size={16} />{ok}</p>}
        </div>
        {formError && <div className="md:col-span-2"><Alert>{formError}</Alert></div>}
      </form>
    </Panel>
  );
}
