// Ticket types on RSVP pages (Nov 2026). The same fixed palette as the server (backend/utils/ticketTiers.js).
export const TICKET_TIER_COLORS = {
  gold: { bg: '#F6E7B8', fg: '#7A5200', label: 'Gold' },
  black: { bg: '#1F1B18', fg: '#FFFFFF', label: 'Black' },
  orange: { bg: '#FDE3D3', fg: '#B23F05', label: 'Orange' },
  blue: { bg: '#DCEAFE', fg: '#1D4E9E', label: 'Blue' },
  green: { bg: '#D9F2E1', fg: '#166534', label: 'Green' },
  purple: { bg: '#EDE4FE', fg: '#5B2BB5', label: 'Purple' },
  red: { bg: '#FDE0E0', fg: '#A61B1B', label: 'Red' },
  grey: { bg: '#ECEBE9', fg: '#3F3A36', label: 'Grey' }
};

export const TICKET_TIER_COLOR_KEYS = Object.keys(TICKET_TIER_COLORS);
export const MAX_TICKET_TIERS = 20;
export const MAX_TICKET_TIER_NAME = 60;
export const MAX_TICKET_TIER_NOTE = 140;

const HEX = /^#[0-9A-Fa-f]{6}$/;

// Badge colours for a type: from a colour key, or from { bg, fg } sent by the server.
export const tierStyle = (tier) => {
  if (!tier) return undefined;
  if (HEX.test(String(tier.bg || '')) && HEX.test(String(tier.fg || ''))) return { background: tier.bg, color: tier.fg };
  const palette = TICKET_TIER_COLORS[tier.color] || TICKET_TIER_COLORS.grey;
  return { background: palette.bg, color: palette.fg };
};

// The page's type for a guest's stored name (matched without caring about capitals), or a grey stand-in.
export const findTier = (tiers, name) => {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const key = clean.toLowerCase();
  return (tiers || []).find((tier) => String(tier.name).toLowerCase() === key) || { id: '', name: clean, color: 'grey', note: '' };
};
