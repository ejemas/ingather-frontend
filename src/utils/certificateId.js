// Intern certificate IDs, e.g. ING-7KQ4-X9M2 (the same rules as backend/utils/certificateCode.js).
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "ing 7kq4 x9m2" -> "ING-7KQ4-X9M2", or null when it cannot be an ID.
export const normalizeCertificateId = (value) => {
  let text = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (text.length === 11 && text.startsWith('ING')) text = text.slice(3);
  if (text.length !== 8) return null;
  for (const ch of text) {
    if (!ALPHABET.includes(ch)) return null;
  }
  return `ING-${text.slice(0, 4)}-${text.slice(4)}`;
};

// The public site the verify link points to. The admin dashboard may run on another address,
// so links always use the main site outside local testing.
export const publicSiteUrl = () => {
  if (process.env.REACT_APP_PUBLIC_SITE_URL) return process.env.REACT_APP_PUBLIC_SITE_URL.replace(/\/+$/, '');
  const { origin, hostname } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return origin;
  return 'https://ingather.app';
};

export const verifyUrl = (code) => `${publicSiteUrl()}/verify${code ? `/${code}` : ''}`;

// "2026-11-25" -> "25 Nov 2026" (no time zone shifts).
export const certificateDate = (value) => {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  return `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
};

export const certificatePeriod = (start, end) => {
  const from = certificateDate(start);
  const to = certificateDate(end);
  if (from && to) return `${from} to ${to}`;
  if (from) return `From ${from}`;
  if (to) return `Until ${to}`;
  return '';
};
