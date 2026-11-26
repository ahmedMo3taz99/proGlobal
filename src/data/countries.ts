export interface Country { iso: string; dial: string; en: string; ar: string; flag: string }

// MENA first (the site's main audience), then the rest alphabetically.
export const COUNTRIES: Country[] = [
  { iso: 'SA', dial: '966', en: 'Saudi Arabia', ar: 'السعودية', flag: '🇸🇦' },
  { iso: 'AE', dial: '971', en: 'United Arab Emirates', ar: 'الإمارات', flag: '🇦🇪' },
  { iso: 'EG', dial: '20', en: 'Egypt', ar: 'مصر', flag: '🇪🇬' },
  { iso: 'KW', dial: '965', en: 'Kuwait', ar: 'الكويت', flag: '🇰🇼' },
  { iso: 'QA', dial: '974', en: 'Qatar', ar: 'قطر', flag: '🇶🇦' },
  { iso: 'BH', dial: '973', en: 'Bahrain', ar: 'البحرين', flag: '🇧🇭' },
  { iso: 'OM', dial: '968', en: 'Oman', ar: 'عُمان', flag: '🇴🇲' },
  { iso: 'JO', dial: '962', en: 'Jordan', ar: 'الأردن', flag: '🇯🇴' },
  { iso: 'IQ', dial: '964', en: 'Iraq', ar: 'العراق', flag: '🇮🇶' },
  { iso: 'LB', dial: '961', en: 'Lebanon', ar: 'لبنان', flag: '🇱🇧' },
  { iso: 'PS', dial: '970', en: 'Palestine', ar: 'فلسطين', flag: '🇵🇸' },
  { iso: 'SY', dial: '963', en: 'Syria', ar: 'سوريا', flag: '🇸🇾' },
  { iso: 'YE', dial: '967', en: 'Yemen', ar: 'اليمن', flag: '🇾🇪' },
  { iso: 'LY', dial: '218', en: 'Libya', ar: 'ليبيا', flag: '🇱🇾' },
  { iso: 'TN', dial: '216', en: 'Tunisia', ar: 'تونس', flag: '🇹🇳' },
  { iso: 'DZ', dial: '213', en: 'Algeria', ar: 'الجزائر', flag: '🇩🇿' },
  { iso: 'MA', dial: '212', en: 'Morocco', ar: 'المغرب', flag: '🇲🇦' },
  { iso: 'SD', dial: '249', en: 'Sudan', ar: 'السودان', flag: '🇸🇩' },
  { iso: 'AU', dial: '61', en: 'Australia', ar: 'أستراليا', flag: '🇦🇺' },
  { iso: 'AT', dial: '43', en: 'Austria', ar: 'النمسا', flag: '🇦🇹' },
  { iso: 'BE', dial: '32', en: 'Belgium', ar: 'بلجيكا', flag: '🇧🇪' },
  { iso: 'BR', dial: '55', en: 'Brazil', ar: 'البرازيل', flag: '🇧🇷' },
  { iso: 'CA', dial: '1', en: 'Canada', ar: 'كندا', flag: '🇨🇦' },
  { iso: 'CN', dial: '86', en: 'China', ar: 'الصين', flag: '🇨🇳' },
  { iso: 'DK', dial: '45', en: 'Denmark', ar: 'الدنمارك', flag: '🇩🇰' },
  { iso: 'FR', dial: '33', en: 'France', ar: 'فرنسا', flag: '🇫🇷' },
  { iso: 'DE', dial: '49', en: 'Germany', ar: 'ألمانيا', flag: '🇩🇪' },
  { iso: 'GR', dial: '30', en: 'Greece', ar: 'اليونان', flag: '🇬🇷' },
  { iso: 'IN', dial: '91', en: 'India', ar: 'الهند', flag: '🇮🇳' },
  { iso: 'ID', dial: '62', en: 'Indonesia', ar: 'إندونيسيا', flag: '🇮🇩' },
  { iso: 'IE', dial: '353', en: 'Ireland', ar: 'أيرلندا', flag: '🇮🇪' },
  { iso: 'IT', dial: '39', en: 'Italy', ar: 'إيطاليا', flag: '🇮🇹' },
  { iso: 'MY', dial: '60', en: 'Malaysia', ar: 'ماليزيا', flag: '🇲🇾' },
  { iso: 'NL', dial: '31', en: 'Netherlands', ar: 'هولندا', flag: '🇳🇱' },
  { iso: 'NG', dial: '234', en: 'Nigeria', ar: 'نيجيريا', flag: '🇳🇬' },
  { iso: 'NO', dial: '47', en: 'Norway', ar: 'النرويج', flag: '🇳🇴' },
  { iso: 'PK', dial: '92', en: 'Pakistan', ar: 'باكستان', flag: '🇵🇰' },
  { iso: 'PL', dial: '48', en: 'Poland', ar: 'بولندا', flag: '🇵🇱' },
  { iso: 'PT', dial: '351', en: 'Portugal', ar: 'البرتغال', flag: '🇵🇹' },
  { iso: 'RU', dial: '7', en: 'Russia', ar: 'روسيا', flag: '🇷🇺' },
  { iso: 'SG', dial: '65', en: 'Singapore', ar: 'سنغافورة', flag: '🇸🇬' },
  { iso: 'ZA', dial: '27', en: 'South Africa', ar: 'جنوب أفريقيا', flag: '🇿🇦' },
  { iso: 'ES', dial: '34', en: 'Spain', ar: 'إسبانيا', flag: '🇪🇸' },
  { iso: 'SE', dial: '46', en: 'Sweden', ar: 'السويد', flag: '🇸🇪' },
  { iso: 'CH', dial: '41', en: 'Switzerland', ar: 'سويسرا', flag: '🇨🇭' },
  { iso: 'TR', dial: '90', en: 'Turkey', ar: 'تركيا', flag: '🇹🇷' },
  { iso: 'GB', dial: '44', en: 'United Kingdom', ar: 'المملكة المتحدة', flag: '🇬🇧' },
  { iso: 'US', dial: '1', en: 'United States', ar: 'الولايات المتحدة', flag: '🇺🇸' },
];

// Browser regions we trust as the default; everyone else starts on the UAE.
const REGION_DEFAULTS = new Set(['SA', 'AE', 'KW', 'QA', 'BH', 'OM', 'EG', 'JO', 'GB', 'US']);

export function defaultCountry(): Country {
  const uae = COUNTRIES.find(c => c.iso === 'AE') as Country;
  try {
    const region = navigator.language.split('-')[1]?.toUpperCase();
    if (region && REGION_DEFAULTS.has(region)) return COUNTRIES.find(c => c.iso === region) ?? uae;
  } catch { /* ignore */ }
  return uae;
}

/** Digits of a local number without trunk zeros: "050 123 4567" → "501234567". */
export function localDigits(local: string): string {
  return local.replace(/\D/g, '').replace(/^0+/, '');
}

/** "+966501234567" from a dial code and a local number. */
export function toE164(dial: string, local: string): string {
  return `+${dial}${localDigits(local)}`;
}
