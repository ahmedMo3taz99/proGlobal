export interface Country { iso: string; dial: string; en: string; ar: string; flag: string }

// ISO 3166-1 alpha-2 → international dial code (NANP territories share +1).
const DIALS = 'AF93 AX358 AL355 DZ213 AS1 AD376 AO244 AI1 AG1 AR54 AM374 AW297 AU61 AT43 AZ994 BS1 BH973 BD880 BB1 BY375 BE32 BZ501 BJ229 BM1 BT975 BO591 BA387 BW267 BR55 IO246 VG1 BN673 BG359 BF226 BI257 KH855 CM237 CA1 CV238 KY1 CF236 TD235 CL56 CN86 CO57 KM269 CG242 CD243 CK682 CR506 CI225 HR385 CU53 CW599 CY357 CZ420 DK45 DJ253 DM1 DO1 EC593 EG20 SV503 GQ240 ER291 EE372 SZ268 ET251 FK500 FO298 FJ679 FI358 FR33 GF594 PF689 GA241 GM220 GE995 DE49 GH233 GI350 GR30 GL299 GD1 GP590 GU1 GT502 GG44 GN224 GW245 GY592 HT509 HN504 HK852 HU36 IS354 IN91 ID62 IR98 IQ964 IE353 IM44 IL972 IT39 JM1 JP81 JE44 JO962 KZ7 KE254 KI686 XK383 KW965 KG996 LA856 LV371 LB961 LS266 LR231 LY218 LI423 LT370 LU352 MO853 MG261 MW265 MY60 MV960 ML223 MT356 MH692 MQ596 MR222 MU230 YT262 MX52 FM691 MD373 MC377 MN976 ME382 MS1 MA212 MZ258 MM95 NA264 NR674 NP977 NL31 NC687 NZ64 NI505 NE227 NG234 NU683 KP850 MK389 MP1 NO47 OM968 PK92 PW680 PS970 PA507 PG675 PY595 PE51 PH63 PL48 PT351 PR1 QA974 RE262 RO40 RU7 RW250 BL590 SH290 KN1 LC1 MF590 PM508 VC1 WS685 SM378 ST239 SA966 SN221 RS381 SC248 SL232 SG65 SX1 SK421 SI386 SB677 SO252 ZA27 KR82 SS211 ES34 LK94 SD249 SR597 SE46 CH41 SY963 TW886 TJ992 TZ255 TH66 TL670 TG228 TK690 TO676 TT1 TN216 TR90 TM993 TC1 TV688 UG256 UA380 AE971 GB44 US1 UY598 UZ998 VU678 VA39 VE58 VN84 VI1 WF681 EH212 YE967 ZM260 ZW263';

// The site's main audience first (in this order), then everyone else alphabetically.
const PRIORITY = ['AE', 'SA', 'KW', 'QA', 'BH', 'OM', 'EG', 'JO', 'IQ', 'LB', 'PS', 'SY', 'YE', 'LY', 'TN', 'DZ', 'MA', 'SD'];

function displayNames(lang: string): ((iso: string) => string) {
  try {
    const dn = new Intl.DisplayNames([lang], { type: 'region' });
    return iso => dn.of(iso) ?? iso;
  } catch {
    return iso => iso;
  }
}

function flagOf(iso: string): string {
  return String.fromCodePoint(...iso.split('').map(ch => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

function buildCountries(): Country[] {
  const en = displayNames('en');
  const ar = displayNames('ar');
  const all = DIALS.split(' ').map(tok => {
    const iso = tok.slice(0, 2);
    return { iso, dial: tok.slice(2), en: en(iso), ar: ar(iso), flag: flagOf(iso) };
  });
  const rank = (c: Country) => { const i = PRIORITY.indexOf(c.iso); return i === -1 ? PRIORITY.length : i; };
  return all.sort((a, b) => rank(a) - rank(b) || a.en.localeCompare(b.en));
}

export const COUNTRIES: Country[] = buildCountries();

// IANA time zone → country. The device time zone follows where the visitor is
// (unlike the browser language), needs no network call and sends nothing anywhere.
const TZ: Record<string, string> = {
  'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Kuwait': 'KW', 'Asia/Qatar': 'QA', 'Asia/Bahrain': 'BH',
  'Asia/Muscat': 'OM', 'Africa/Cairo': 'EG', 'Asia/Amman': 'JO', 'Asia/Baghdad': 'IQ', 'Asia/Beirut': 'LB',
  'Asia/Gaza': 'PS', 'Asia/Hebron': 'PS', 'Asia/Damascus': 'SY', 'Asia/Aden': 'YE', 'Africa/Tripoli': 'LY',
  'Africa/Tunis': 'TN', 'Africa/Algiers': 'DZ', 'Africa/Casablanca': 'MA', 'Africa/El_Aaiun': 'MA',
  'Africa/Khartoum': 'SD', 'Africa/Juba': 'SS', 'Africa/Nouakchott': 'MR', 'Africa/Djibouti': 'DJ',
  'Africa/Mogadishu': 'SO', 'Indian/Comoro': 'KM', 'Asia/Tehran': 'IR', 'Europe/Istanbul': 'TR', 'Asia/Istanbul': 'TR',
  'Asia/Nicosia': 'CY', 'Europe/Nicosia': 'CY', 'Asia/Jerusalem': 'IL', 'Asia/Tel_Aviv': 'IL',
  'Asia/Karachi': 'PK', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Dhaka': 'BD', 'Asia/Kathmandu': 'NP',
  'Asia/Colombo': 'LK', 'Indian/Maldives': 'MV', 'Asia/Kabul': 'AF', 'Asia/Tashkent': 'UZ', 'Asia/Almaty': 'KZ',
  'Asia/Bishkek': 'KG', 'Asia/Dushanbe': 'TJ', 'Asia/Ashgabat': 'TM', 'Asia/Baku': 'AZ', 'Asia/Tbilisi': 'GE',
  'Asia/Yerevan': 'AM', 'Asia/Shanghai': 'CN', 'Asia/Hong_Kong': 'HK', 'Asia/Macau': 'MO', 'Asia/Taipei': 'TW',
  'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY', 'Asia/Jakarta': 'ID',
  'Asia/Makassar': 'ID', 'Asia/Jayapura': 'ID', 'Asia/Manila': 'PH', 'Asia/Bangkok': 'TH', 'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Saigon': 'VN', 'Asia/Phnom_Penh': 'KH', 'Asia/Vientiane': 'LA', 'Asia/Yangon': 'MM', 'Asia/Brunei': 'BN',
  'Asia/Ulaanbaatar': 'MN',
  'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES',
  'Europe/Lisbon': 'PT', 'Europe/Rome': 'IT', 'Europe/Amsterdam': 'NL', 'Europe/Brussels': 'BE', 'Europe/Luxembourg': 'LU',
  'Europe/Zurich': 'CH', 'Europe/Vienna': 'AT', 'Europe/Stockholm': 'SE', 'Europe/Oslo': 'NO', 'Europe/Copenhagen': 'DK',
  'Europe/Helsinki': 'FI', 'Europe/Warsaw': 'PL', 'Europe/Prague': 'CZ', 'Europe/Bratislava': 'SK', 'Europe/Budapest': 'HU',
  'Europe/Bucharest': 'RO', 'Europe/Sofia': 'BG', 'Europe/Athens': 'GR', 'Europe/Belgrade': 'RS', 'Europe/Zagreb': 'HR',
  'Europe/Ljubljana': 'SI', 'Europe/Sarajevo': 'BA', 'Europe/Skopje': 'MK', 'Europe/Tirane': 'AL', 'Europe/Podgorica': 'ME',
  'Europe/Kiev': 'UA', 'Europe/Kyiv': 'UA', 'Europe/Minsk': 'BY', 'Europe/Chisinau': 'MD', 'Europe/Vilnius': 'LT',
  'Europe/Riga': 'LV', 'Europe/Tallinn': 'EE', 'Europe/Moscow': 'RU', 'Europe/Malta': 'MT', 'Atlantic/Reykjavik': 'IS',
  'Europe/Monaco': 'MC', 'Europe/Andorra': 'AD',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Phoenix': 'US',
  'America/Los_Angeles': 'US', 'America/Anchorage': 'US', 'Pacific/Honolulu': 'US', 'America/Detroit': 'US',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA', 'America/Winnipeg': 'CA',
  'America/Halifax': 'CA', 'America/Mexico_City': 'MX', 'America/Bogota': 'CO', 'America/Lima': 'PE',
  'America/Santiago': 'CL', 'America/Argentina/Buenos_Aires': 'AR', 'America/Buenos_Aires': 'AR',
  'America/Sao_Paulo': 'BR', 'America/Caracas': 'VE', 'America/Montevideo': 'UY', 'America/Asuncion': 'PY',
  'America/La_Paz': 'BO', 'America/Guayaquil': 'EC', 'America/Panama': 'PA', 'America/Costa_Rica': 'CR',
  'America/Guatemala': 'GT', 'America/Santo_Domingo': 'DO', 'America/Havana': 'CU', 'America/Jamaica': 'JM',
  'America/Puerto_Rico': 'PR',
  'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Australia/Brisbane': 'AU', 'Australia/Perth': 'AU',
  'Australia/Adelaide': 'AU', 'Pacific/Auckland': 'NZ',
  'Africa/Lagos': 'NG', 'Africa/Accra': 'GH', 'Africa/Nairobi': 'KE', 'Africa/Addis_Ababa': 'ET',
  'Africa/Johannesburg': 'ZA', 'Africa/Dar_es_Salaam': 'TZ', 'Africa/Kampala': 'UG', 'Africa/Kigali': 'RW',
  'Africa/Dakar': 'SN', 'Africa/Abidjan': 'CI', 'Africa/Douala': 'CM', 'Africa/Luanda': 'AO', 'Africa/Harare': 'ZW',
  'Africa/Lusaka': 'ZM', 'Africa/Maputo': 'MZ', 'Indian/Mauritius': 'MU',
};

const UAE = 'AE';

/** Country of the visitor from the device time zone; the UAE when unknown. */
export function detectCountryIso(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TZ[tz]) return TZ[tz];
    if (tz && /^America\/(Indiana|Kentucky|North_Dakota)\//.test(tz)) return 'US';
    if (tz?.startsWith('Australia/')) return 'AU';
  } catch { /* old browser */ }
  return UAE;
}

export function countryByIso(iso: string): Country | undefined {
  return COUNTRIES.find(c => c.iso === iso);
}

export function defaultCountry(): Country {
  return countryByIso(detectCountryIso()) ?? (countryByIso(UAE) as Country);
}

/** Match on Arabic/English name, ISO code or dial code ("+971", "971"). */
export function matchesCountry(c: Country, query: string): boolean {
  const q = query.trim().toLowerCase().replace(/^\+/, '');
  if (!q) return true;
  return c.en.toLowerCase().includes(q) || c.ar.includes(q) || c.iso.toLowerCase() === q || c.dial.startsWith(q);
}

/** Digits of a local number without trunk zeros: "050 123 4567" → "501234567". */
export function localDigits(local: string): string {
  return local.replace(/\D/g, '').replace(/^0+/, '');
}

/** "+966501234567" from a dial code and a local number. */
export function toE164(dial: string, local: string): string {
  return `+${dial}${localDigits(local)}`;
}

// Countries that share a dial code: the one a bare "+code" means.
const DIAL_DEFAULT: Record<string, string> = {
  '1': 'US', '7': 'RU', '44': 'GB', '971': 'AE', '358': 'FI', '590': 'GP', '262': 'RE', '39': 'IT', '61': 'AU', '47': 'NO', '212': 'MA',
};

/** Country whose dial code is the longest prefix of an international number's digits ("971501234567" → AE). */
export function countryForDigits(digits: string): Country | null {
  let best: Country | null = null;
  for (const c of COUNTRIES) {
    if (!digits.startsWith(c.dial)) continue;
    if (!best || c.dial.length > best.dial.length || (c.dial.length === best.dial.length && DIAL_DEFAULT[c.dial] === c.iso)) best = c;
  }
  return best;
}

/**
 * Normalises what was typed or pasted into a phone field with a country picker.
 * "+971 50 123 4567" / "00971501234567" → { country: AE, local: "501234567" }.
 * A local number that repeats the selected country's code ("971501234567" with AE
 * selected) loses it once. An incomplete code while typing ("+9") keeps its "+".
 */
export function splitInternational(raw: string, selected: Country): { country: Country | null; local: string } {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  const intl = trimmed.startsWith('+') || trimmed.startsWith('00');
  if (intl) {
    const d = trimmed.startsWith('00') ? digits.slice(2) : digits;
    // ITU dial codes are prefix-free, so the first full code typed is the country.
    const c = d ? countryForDigits(d) : null;
    if (c) return { country: c, local: d.slice(c.dial.length) };
    return { country: null, local: `+${d}` };
  }
  if (digits.length > 10 && digits.startsWith(selected.dial)) {
    return { country: null, local: digits.slice(selected.dial.length) };
  }
  return { country: null, local: raw };
}
