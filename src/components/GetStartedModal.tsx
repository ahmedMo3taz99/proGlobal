import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface Props { isOpen: boolean; onClose: () => void; }

interface FormErrors { name?: string; email?: string; phone?: string; country?: string; }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d\s\-(). ]{8,20}$/;

// No trim here: this runs on every keystroke, and trimming would swallow the space in "John Smith".
function sanitize(s: string) { return s.replace(/[<>"'`]/g, '').slice(0, 300); }

const emptyForm = { name: '', email: '', phone: '', country: '', experience: '', interests: [] as string[] };

export default function GetStartedModal({ isOpen, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const submittingRef = useRef(false);
  const attemptRef = useRef<{ payload: string; id: string } | null>(null);
  const companyRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const interests = ['int_robot'];

  useEffect(() => {
    if (!isOpen) return;
    setSubmitted(false);
    setSubmitError('');
    attemptRef.current = null;
    setForm(emptyForm);
    setErrors({});
    setTouched({});
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !submittingRef.current) onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [isOpen, onClose]);

  const validate = (f: typeof emptyForm): FormErrors => {
    const e: FormErrors = {};
    if (f.name.trim().length < 2) e.name = t('modal.err_name');
    if (!EMAIL_RE.test(f.email.trim())) e.email = t('modal.err_email');
    if (f.phone.trim() && !PHONE_RE.test(f.phone.trim())) e.phone = t('modal.err_phone');
    if (!f.country.trim()) e.country = t('modal.err_country');
    return e;
  };

  const setField = (field: string, value: string) => {
    const next = { ...form, [field]: sanitize(value) };
    setForm(next);
    if (touched[field]) setErrors(validate(next));
  };

  const handleBlur = (field: string) => {
    setTouched(p => ({ ...p, [field]: true }));
    setErrors(validate(form));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setTouched({ name: true, email: true, phone: true, country: true });
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    const data = {
      ...form,
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      country: form.country.trim(),
      language: i18n.language === 'ar' ? 'ar' : 'en',
      source: window.location.pathname,
      company: companyRef.current?.value || '',
    };
    const serialized = JSON.stringify(data);
    if (attemptRef.current?.payload !== serialized) {
      attemptRef.current = { payload: serialized, id: crypto.randomUUID() };
    }
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError('');
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch('/api/register.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, requestId: attemptRef.current.id }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        setSubmitError(t(response.status === 429 ? 'modal.err_rate' : 'modal.err_submit'));
        return;
      }
      setSubmitted(true);
    } catch {
      setSubmitError(t('modal.err_submit'));
    } finally {
      window.clearTimeout(timeout);
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const toggleInterest = (key: string) => setForm(f => ({
    ...f, interests: f.interests.includes(key) ? f.interests.filter(i => i !== key) : [...f.interests, key]
  }));

  const base = 'bg-[#050309] border rounded-xl px-4 py-3 text-[#F5F3FA] font-body text-base sm:text-sm placeholder:text-[#F5F3FA]/25 focus:outline-none transition-colors w-full';
  const ok  = 'border-[#26232E] focus:border-[#7D24F1]/50';
  const err = 'border-[#FF4D6D]/60 focus:border-[#FF4D6D]';

  const fieldClass = (f: string) => `${base} ${touched[f] && errors[f as keyof FormErrors] ? err : ok}`;

  return (
    <>
      {isOpen && (
        <div className="pg-fade-in fixed inset-0 z-[100] flex items-center justify-center px-3 sm:px-4">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => { if (!submittingRef.current) onClose(); }}/>
          <div role="dialog" aria-modal="true" aria-label={t('modal.title')}
            className="pg-pop-in relative z-10 bg-surface border border-white/10 rounded-2xl p-6 sm:rounded-[28px] sm:p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-[0_30px_80px_-20px_rgba(125,36,241,0.45)]">

            <button onClick={() => { if (!submittingRef.current) onClose(); }} aria-label={t('modal.close')}
              className="absolute top-5 end-5 w-8 h-8 rounded-full bg-[#26232E] flex items-center justify-center hover:bg-[#7D24F1]/20 transition-colors cursor-pointer">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#F5F3FA" strokeWidth="2.5" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12"/>
              </svg>
            </button>

            {!submitted ? (
              <>
                <div className="mb-7">
                  <h2 className="font-display font-bold text-xl sm:text-2xl text-[#F5F3FA] mb-2">{t('modal.title')}</h2>
                  <p className="font-body text-[#F5F3FA]/50 text-sm">{t('modal.sub')}</p>
                </div>
                <form onSubmit={handleSubmit} noValidate aria-busy={submitting} className="flex flex-col gap-4">
                  <div className="hidden" aria-hidden="true">
                    <input ref={companyRef} name="company" tabIndex={-1} autoComplete="off" />
                  </div>
                  <fieldset disabled={submitting} className="contents">

                  <div>
                    <input required type="text" placeholder={t('modal.name')}
                      value={form.name} onChange={e => setField('name', e.target.value)}
                      onBlur={() => handleBlur('name')} className={fieldClass('name')}/>
                    {touched.name && errors.name && <p className="mt-1 font-body text-[11px] text-[#FF4D6D]">{errors.name}</p>}
                  </div>

                  <div>
                    <input required type="email" placeholder={t('modal.email')}
                      value={form.email} onChange={e => setField('email', e.target.value)}
                      onBlur={() => handleBlur('email')} className={fieldClass('email')}/>
                    {touched.email && errors.email && <p className="mt-1 font-body text-[11px] text-[#FF4D6D]">{errors.email}</p>}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <input type="tel" placeholder={t('modal.phone')}
                        value={form.phone} onChange={e => setField('phone', e.target.value)}
                        onBlur={() => handleBlur('phone')} className={fieldClass('phone')}/>
                      {touched.phone && errors.phone && <p className="mt-1 font-body text-[11px] text-[#FF4D6D]">{errors.phone}</p>}
                    </div>
                    <div>
                      <input required type="text" placeholder={t('modal.country')}
                        value={form.country} onChange={e => setField('country', e.target.value)}
                        onBlur={() => handleBlur('country')} className={fieldClass('country')}/>
                      {touched.country && errors.country && <p className="mt-1 font-body text-[11px] text-[#FF4D6D]">{errors.country}</p>}
                    </div>
                  </div>

                  <select value={form.experience} onChange={e => setForm(f => ({...f, experience: e.target.value}))}
                    className={`${base} ${ok} appearance-none cursor-pointer`}>
                    <option value="">{t('modal.experience')}</option>
                    {['beginner','intermediate','advanced','professional'].map(k => (
                      <option key={k} value={k}>{t(`modal.exp_${k}`)}</option>
                    ))}
                  </select>

                  <div>
                    <p className="font-body text-[10px] text-[#F5F3FA]/40 uppercase tracking-wider mb-3">{t('modal.interest')}</p>
                    <div className="flex flex-wrap gap-2">
                      {interests.map(key => (
                        <button type="button" key={key} aria-pressed={form.interests.includes(key)}
                          onClick={() => toggleInterest(key)}
                          className={`font-body text-[10px] sm:text-xs px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full border transition-all duration-200 cursor-pointer ${
                            form.interests.includes(key)
                              ? 'bg-[#7D24F1]/15 border-[#7D24F1]/50 text-[#7D24F1]'
                              : 'border-[#26232E] text-[#F5F3FA]/40 hover:border-[#7D24F1]/30'
                          }`}>
                          {t(`modal.${key}`)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {submitError && <p role="alert" className="font-body text-sm text-[#FF4D6D]">{submitError}</p>}
                  <button type="submit" disabled={submitting}
                    className="pg-btn pg-btn--light pg-btn--lg mt-2">
                    {t(submitting ? 'modal.submitting' : 'modal.submit')}
                  </button>
                  </fieldset>
                </form>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-16 h-16 rounded-full bg-[#7D24F1]/15 border border-[#7D24F1]/30 flex items-center justify-center mb-6">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#7D24F1" strokeWidth="2.5" strokeLinecap="round">
                    <path d="M20 6L9 17l-5-5"/>
                  </svg>
                </div>
                <h3 className="font-display font-bold text-2xl text-[#F5F3FA] mb-3">{t('modal.success_title')}</h3>
                <p className="font-body text-[#F5F3FA]/50 text-sm leading-relaxed max-w-xs">{t('modal.success_sub')}</p>
                <button onClick={() => { if (!submittingRef.current) onClose(); }}
                  className="mt-8 border border-[#26232E] text-[#F5F3FA]/50 font-body text-sm px-6 py-2.5 rounded-full hover:border-[#7D24F1]/40 transition-colors cursor-pointer">
                  {t('modal.close')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
