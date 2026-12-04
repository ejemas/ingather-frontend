import { attendanceName, buildCsv, flattenCityExport, guestStatus, HQ_COLUMNS, safeFileName } from './rsvpExport';

test('CSV quotes commas and stops answers being read as formulas', () => {
  const columns = [{ header: 'Name', value: (r) => r.name }, { header: 'Answer', value: (r) => r.answer }];
  const csv = buildCsv(columns, [{ name: 'Ada, Eze', answer: '=SUM(A1)' }, { name: 'Tola', answer: 'He said "hi"' }]);
  expect(csv).toBe('Name,Answer\r\n"Ada, Eze",\'=SUM(A1)\r\nTola,"He said ""hi"""');
});

test('guest status follows check-in first, then QR', () => {
  expect(guestStatus({ status: 'checked_in' })).toBe('Checked in');
  expect(guestStatus({ status: 'pre_registered', checkinQrSentAt: '2026-12-01' })).toBe('QR sent');
  expect(guestStatus({ status: 'pre_registered', qrSent: true })).toBe('QR sent');
  expect(guestStatus({ status: 'pre_registered' })).toBe('Not sent');
});

test('attendance and file names read cleanly', () => {
  expect(attendanceName('virtual')).toBe('Online');
  expect(attendanceName('physical')).toBe('In person');
  expect(attendanceName(null)).toBe('');
  expect(safeFileName('Intercity Hangout · Warri!')).toBe('Intercity-Hangout-Warri');
});

test('HQ export puts city and event on every guest row', () => {
  const rows = flattenCityExport({
    cities: [
      { cityName: 'Oyo', pages: [{ title: 'Hangout Oyo', eventDate: '2026-12-19', rsvps: [{ fullName: 'Ada', status: 'pre_registered' }] }] },
      { cityName: 'Benin', pages: [] }
    ]
  });
  expect(rows).toHaveLength(1);
  expect(HQ_COLUMNS[0].value(rows[0])).toBe('Oyo');
  expect(HQ_COLUMNS[1].value(rows[0])).toBe('Hangout Oyo');
});
