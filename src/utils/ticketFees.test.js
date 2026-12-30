import { naira, priceProblem, quantityProblem, readWholeNumber, ticketAmounts } from './ticketFees';

test('fees match the server: 5% + N100, no N100 up to N2,000', () => {
  expect(ticketAmounts(5000)).toEqual({ fee: 350, guestPays: 5350, organiserGets: 5000 });
  expect(ticketAmounts(5000, 'organiser')).toEqual({ fee: 350, guestPays: 5000, organiserGets: 4650 });
  expect(ticketAmounts(2000).fee).toBe(100);
  expect(ticketAmounts(3500).guestPays).toBe(3775);
  expect(ticketAmounts(0)).toEqual({ fee: 0, guestPays: 0, organiserGets: 0 });
});

test('typed prices are read the way people write them', () => {
  expect(readWholeNumber('₦5,000')).toBe(5000);
  expect(readWholeNumber('')).toBe('');
  expect(readWholeNumber('5k')).toBeNaN();
  expect(readWholeNumber('-5')).toBeNaN();
  expect(priceProblem('0')).toBe('');
  expect(priceProblem('50')).toMatch(/lowest/);
  expect(quantityProblem('0')).not.toBe('');
  expect(quantityProblem('300')).toBe('');
  expect(naira(26550)).toBe('₦26,550');
});
