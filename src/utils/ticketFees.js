// The ticket fee, for showing amounts while an organiser types. The server works out what is really
// charged (backend/utils/ticketSales.js): 5% + ₦100, with no ₦100 on tickets up to ₦2,000.
export const MAX_TICKETS_PER_ORDER = 10;
export const MIN_TICKET_PRICE = 100;
export const MAX_TICKET_PRICE = 5000000;
export const MAX_TICKET_QUANTITY = 100000;

export const naira = (value) => `₦${Number(value || 0).toLocaleString('en-NG', { maximumFractionDigits: 0 })}`;

export const ticketFee = (price) => {
  const amount = Number(price) || 0;
  return amount <= 0 ? 0 : Math.round(amount * 0.05 + (amount > 2000 ? 100 : 0));
};

export const ticketAmounts = (price, feePayer = 'guest') => {
  const amount = Number(price) || 0;
  const fee = ticketFee(amount);
  return feePayer === 'organiser'
    ? { fee, guestPays: amount, organiserGets: amount - fee }
    : { fee, guestPays: amount + fee, organiserGets: amount };
};

export const hasPrice = (tier) => tier?.price !== undefined && tier?.price !== null && tier?.price !== '';

// Reads "5,000", "₦5000" or "5000". '' stays ''; anything else that isn't a whole number is NaN.
export const readWholeNumber = (value) => {
  const text = String(value ?? '').replace(/[₦,\s]/g, '');
  if (text === '') return '';
  return /^\d+$/.test(text) ? Number(text) : NaN;
};

// What is wrong with a price or quantity the organiser typed, or ''.
export const priceProblem = (value) => {
  const price = readWholeNumber(value);
  if (price === '') return 'Type a price, or 0 for a free ticket.';
  if (Number.isNaN(price)) return 'Use whole Naira, like 5000.';
  if (price > 0 && price < MIN_TICKET_PRICE) return `The lowest price is ${naira(MIN_TICKET_PRICE)}. Use 0 for free.`;
  if (price > MAX_TICKET_PRICE) return `The highest price is ${naira(MAX_TICKET_PRICE)}.`;
  return '';
};
export const quantityProblem = (value) => {
  const quantity = readWholeNumber(value);
  if (quantity === '' || Number.isNaN(quantity) || quantity < 1) return 'Type how many there are.';
  if (quantity > MAX_TICKET_QUANTITY) return `Up to ${MAX_TICKET_QUANTITY.toLocaleString('en-NG')}.`;
  return '';
};

const LAGOS = 'Africa/Lagos';
export const longDay = (value) => (value ? new Date(value).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: LAGOS }).replace(',', '') : '');
export const shortWhen = (value) => (value
  ? `${new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: LAGOS })}, ${new Date(value).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: LAGOS })}`
  : '');
