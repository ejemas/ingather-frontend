// Exports (Dec 2026): branded PDF reports and CSV files, built in the browser from data the dashboard
// already has. Used by a pre-event's dashboard (RSVP report), HQ's Cities page (cities report) and a
// live event's dashboard (event report). Nothing here talks to the server.
//
// The PDFs follow the Ingather design: the logo on a white page, a title with chips, stat cards
// (the first one dark), an orange bar chart, breakdown cards and a short "what to do next" note,
// then the list pages as a table with a dark heading row and grid lines.

const INK = [17, 17, 17];
const HEAD = [7, 11, 26];
const HEAD_LINE = [42, 47, 62];
const TEXT = [63, 63, 63];
const TEXT2 = [90, 90, 90];
const MUTED = [107, 107, 107];
const FAINT = [138, 138, 138];
const LINE = [236, 236, 234];
const GRID = [226, 229, 235];
const ZEBRA = [245, 248, 251];
const SUNK = [244, 244, 243];
const ORANGE = [232, 89, 12];
const ORANGE_DEEP = [200, 75, 7];
const PEACH = [255, 241, 231];
const PEACH2 = [255, 248, 243];
const PEACH_LINE = [250, 212, 187];
const PEACH_INK = [90, 58, 38];
const BAR = [246, 199, 166];
const GREEN = [31, 138, 76];
const GREEN_BG = [233, 246, 238];
const GOLD = [212, 162, 76];
const GOLD_BG = [251, 241, 220];
const GOLD_INK = [138, 97, 24];
const WHITE = [255, 255, 255];
const DARK_SUB = [207, 202, 197];
const DARK_NOTE = [246, 169, 121];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TAGLINE = 'Ingather · Great events. Better managed.';

/* ---------------- Shared formatting ---------------- */

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const clock = (d) => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;

export const exportDate = (value) => {
  const d = toDate(value);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : '';
};

export const exportDateTime = (value) => {
  const d = toDate(value);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${clock(d)}` : '';
};

const dayLabel = (value) => {
  const d = toDate(value);
  return d ? `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : '';
};

// "18:30" -> "6:30 PM"
const hhmmLabel = (value) => {
  const [h, m] = String(value || '').split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return String(value || '');
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const share = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const pct = (part, whole) => `${share(part, whole)}%`;

export const safeFileName = (value) => String(value || 'report')
  .replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'report';

// The PDF's built-in font only has Western characters; anything else would print as junk.
const SWAPS = { '‘': "'", '’': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '₦': 'NGN ' };
const pdfText = (value) => String(value === null || value === undefined ? '' : value)
  .split('')
  .map((ch) => (SWAPS[ch] !== undefined ? SWAPS[ch] : ch))
  .join('')
  .split('')
  .filter((ch) => {
    const code = ch.charCodeAt(0);
    return code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 126) || (code >= 160 && code <= 255);
  })
  .join('');

/* ---------------- Guest fields ---------------- */

export const SOURCE_NAMES = { public: 'RSVP page', import: 'Uploaded', manual: 'Added by hand', legacy: 'RSVP page' };

const hasQr = (rsvp) => Boolean(rsvp.qrSent || rsvp.checkinQrLastSentAt || rsvp.checkinQrSentAt);

export const guestStatus = (rsvp) => {
  if (rsvp.status === 'checked_in') return 'Checked in';
  if (hasQr(rsvp)) return 'QR sent';
  return 'Not sent';
};

export const attendanceName = (mode) => (mode === 'virtual' ? 'Online' : mode === 'physical' ? 'In person' : '');

// Coloured pills in the list tables (the same colours as the dashboard).
const PILLS = {
  'Checked in': { fill: GREEN_BG, text: GREEN },
  'QR sent': { fill: PEACH, text: ORANGE_DEEP },
  'Not sent': { fill: SUNK, text: TEXT2 },
  'Pre-Registered': { fill: PEACH, text: ORANGE_DEEP },
  'Walk-In': { fill: SUNK, text: TEXT2 },
  Manual: { fill: SUNK, text: TEXT2 },
  Proxy: { fill: SUNK, text: TEXT2 },
  Yes: { fill: GREEN_BG, text: GREEN },
  Gifted: { fill: GREEN_BG, text: GREEN },
  Selected: { fill: PEACH, text: ORANGE_DEEP },
  Pending: { fill: PEACH, text: ORANGE_DEEP }
};
const PILL_HEADERS = new Set(['status', 'registration', 'first-timer', 'winner', 'gifted', 'gift']);

/* ---------------- CSV ---------------- */

const csvCell = (value) => {
  let text = value === null || value === undefined ? '' : String(value);
  // Stops a spreadsheet from treating a guest's answer as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

// columns: [{ header, value: (row) => string }]
export const buildCsv = (columns, rows) => [
  columns.map((column) => column.header),
  ...rows.map((row) => columns.map((column) => column.value(row)))
].map((line) => line.map(csvCell).join(',')).join('\r\n');

export const downloadCsv = (text, fileName) => {
  // The leading mark helps Excel read names with accents correctly.
  const blob = new Blob([`﻿${text}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// Roughly how many pages a report has: one summary page, then about 15 guests a page.
export const estimatePages = (rowCount) => 1 + Math.max(1, Math.ceil((rowCount || 0) / 15));

/* ---------------- Counting helpers ---------------- */

const countBy = (rows, keyOf) => {
  const counts = new Map();
  rows.forEach((row) => {
    const key = keyOf(row);
    if (!key) return;
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
};

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Daily RSVP counts from the first RSVP to the last one (at most the last 21 days), gaps filled with 0.
const dailyCounts = (rows) => {
  const dates = rows.map((row) => toDate(row.createdAt)).filter(Boolean);
  if (dates.length === 0) return [];
  const last = new Date(Math.max(...dates.map((d) => d.getTime())));
  const first = new Date(Math.min(...dates.map((d) => d.getTime())));
  const start = new Date(last.getFullYear(), last.getMonth(), last.getDate());
  start.setDate(start.getDate() - 20);
  const from = first > start ? new Date(first.getFullYear(), first.getMonth(), first.getDate()) : start;
  const counts = new Map();
  dates.forEach((d) => counts.set(dayKey(d), (counts.get(dayKey(d)) || 0) + 1));
  const days = [];
  for (const d = new Date(from); d <= last; d.setDate(d.getDate() + 1)) {
    days.push({ label: `${d.getDate()} ${MONTHS[d.getMonth()]}`, count: counts.get(dayKey(d)) || 0 });
  }
  return days;
};

/* ---------------- PDF set-up ---------------- */

const loadPdf = async () => {
  const { jsPDF } = await import('jspdf');
  const autoTableModule = await import('jspdf-autotable');
  const autoTable = autoTableModule.default || autoTableModule.autoTable;
  if (typeof autoTable !== 'function') throw new Error('The PDF table tool did not load. Please try again.');
  return { jsPDF, autoTable };
};

// The Ingather logo from the site's own files. If it can't load, the report prints the name instead.
const loadLogo = async () => {
  try {
    const response = await fetch('/ingather-logo.png', { cache: 'force-cache' });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!/^image\/png/.test(blob.type || '')) return null;
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    return null;
  }
};

const LOGO_RATIO = 600 / 148;
const M = 16; // page margin (mm)

const makeKit = (doc, logo) => {
  const W = () => doc.internal.pageSize.getWidth();
  const H = () => doc.internal.pageSize.getHeight();
  const font = (style = 'normal', size = 10, color = INK) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const text = (value, x, y, options) => doc.text(pdfText(value), x, y, options);
  const width = (value) => doc.getTextWidth(pdfText(value));
  const drawLogo = (x, y, h) => {
    if (logo) {
      try { doc.addImage(logo, 'PNG', x, y, h * LOGO_RATIO, h); return; } catch (error) { /* fall back to the name */ }
    }
    font('bold', h * 2.4, ORANGE);
    text('Ingather', x, y + h * 0.8);
  };
  // A rounded pill with text; returns its width. Set the font before measuring with width().
  const pill = (label, x, y, { fill, stroke, color, size = 7.5, bold = true, h = 5.6, padX = 2.6 }) => {
    font(bold ? 'bold' : 'normal', size, color);
    const w = width(label) + padX * 2;
    doc.setFillColor(...fill);
    if (stroke) { doc.setDrawColor(...stroke); doc.setLineWidth(0.25); }
    doc.roundedRect(x, y, w, h, h / 2, h / 2, stroke ? 'FD' : 'F');
    font(bold ? 'bold' : 'normal', size, color);
    text(label, x + padX, y + h / 2 + size * 0.13);
    return w;
  };
  const card = (x, y, w, h, { fill = WHITE, stroke = LINE, r = 4 } = {}) => {
    doc.setFillColor(...fill);
    doc.setDrawColor(...stroke);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, w, h, r, r, 'FD');
  };
  return { W, H, font, text, width, drawLogo, pill, card };
};

/* ---------------- Summary page parts ---------------- */

// Logo, report tag, generated time, then the org line, title and chips. Returns the y below it.
const drawTitleBlock = (doc, kit, { tag, generatedAt, orgLine, title, chips }) => {
  const { W, font, text, width, drawLogo, pill } = kit;
  drawLogo(M, 13, 6.2);
  font('normal', 7.5, MUTED);
  const gen = `Generated ${exportDateTime(generatedAt)}`;
  const genW = width(gen);
  text(gen, W() - M, 17.6, { align: 'right' });
  font('bold', 7.5, ORANGE_DEEP);
  const tagW = width(tag) + 5.2;
  pill(tag, W() - M - genW - 3 - tagW, 13.4, { fill: PEACH, stroke: PEACH_LINE, color: ORANGE_DEEP });

  let y = 31;
  if (orgLine) { font('bold', 8.5, MUTED); text(orgLine, M, y); y += 8; }
  font('bold', 21, INK);
  const lines = doc.splitTextToSize(pdfText(title), W() - M * 2).slice(0, 2);
  doc.text(lines, M, y);
  y += lines.length * 8 + 1;

  let x = M;
  chips.filter((chip) => chip && chip.label).forEach((chip) => {
    font(chip.bold ? 'bold' : 'normal', 7.8, chip.color || TEXT);
    const w = width(chip.label) + 6;
    if (x + w > W() - M) { x = M; y += 8; }
    pill(chip.label, x, y, { fill: chip.fill || WHITE, stroke: chip.stroke || LINE, color: chip.color || TEXT, bold: Boolean(chip.bold), size: 7.8, h: 6.4, padX: 3 });
    x += w + 2;
  });
  y += 12;
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(M, y, W() - M, y);
  return y + 6;
};

// Four stat cards: the first dark, a highlighted one in soft orange.
const drawStatCards = (doc, kit, cards, y) => {
  const { W, font, text, card } = kit;
  const gap = 3;
  const w = (W() - M * 2 - gap * (cards.length - 1)) / cards.length;
  const h = 27;
  cards.forEach((c, i) => {
    const x = M + i * (w + gap);
    const dark = i === 0;
    const warm = !dark && c.highlight;
    card(x, y, w, h, { fill: dark ? INK : warm ? PEACH2 : WHITE, stroke: dark ? INK : warm ? PEACH_LINE : LINE, r: 4.5 });
    font('normal', 8, dark ? DARK_SUB : warm ? PEACH_INK : TEXT2);
    text(c.label, x + 4.5, y + 7.2, { maxWidth: w - 8 });
    font('bold', 20, dark ? WHITE : warm ? ORANGE_DEEP : INK);
    text(c.value, x + 4.5, y + 17);
    if (c.note) {
      font('normal', 7, dark ? DARK_NOTE : warm ? PEACH_INK : MUTED);
      text(c.note, x + 4.5, y + 23, { maxWidth: w - 8 });
    }
  });
  return y + h + 5;
};

// Bars in a bordered card, with the count above every bar and the busiest one in orange.
const drawBarChart = (doc, kit, { title, subtitle, peak, bars, footnote }, y) => {
  const { W, font, text, width, pill, card } = kit;
  const h = footnote ? 66 : 60;
  card(M, y, W() - M * 2, h, { r: 4.5 });
  font('bold', 10.5, INK);
  text(title, M + 5, y + 8.5);
  font('normal', 7.5, MUTED);
  text(subtitle, M + 5, y + 13);
  if (peak) {
    font('bold', 7.2, ORANGE_DEEP);
    pill(peak, W() - M - 5 - width(peak) - 5.2, y + 5.2, { fill: PEACH2, stroke: PEACH_LINE, color: ORANGE_DEEP, size: 7.2 });
  }
  const chartX = M + 7;
  const chartW = W() - M * 2 - 14;
  const chartTop = y + 20;
  const chartH = 28;
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(chartX, chartTop + chartH, chartX + chartW, chartTop + chartH);
  if (!bars.length) {
    font('normal', 8, MUTED);
    text('Nothing to show yet', chartX, chartTop + chartH / 2);
    return y + h + 5;
  }
  const max = Math.max(1, ...bars.map((b) => b.count));
  const peakIndex = bars.findIndex((b) => b.count === max && max > 0);
  const slot = chartW / bars.length;
  const barW = Math.min(10, slot * 0.66);
  const labelEvery = Math.ceil(bars.length / 7);
  bars.forEach((bar, i) => {
    const barH = (bar.count / max) * (chartH - 5);
    const x = chartX + i * slot + (slot - barW) / 2;
    const isPeak = i === peakIndex;
    if (bar.count > 0) {
      doc.setFillColor(...(isPeak ? ORANGE : BAR));
      doc.roundedRect(x, chartTop + chartH - barH, barW, Math.max(barH, 0.9), 1.2, 1.2, 'F');
      // Square off the bottom corners so bars stand on the axis.
      doc.rect(x, chartTop + chartH - Math.min(barH, 1.2), barW, Math.min(barH, 1.2), 'F');
    }
    if (bars.length <= 31) {
      font('bold', 6.6, isPeak ? ORANGE_DEEP : TEXT);
      text(String(bar.count), x + barW / 2, chartTop + chartH - barH - 1.4, { align: 'center' });
    }
    if (i % labelEvery === 0 || i === bars.length - 1) {
      font('normal', 6.6, FAINT);
      text(bar.label, x + barW / 2, chartTop + chartH + 4.4, { align: 'center' });
    }
  });
  if (footnote) {
    font('normal', 6.8, MUTED);
    text(footnote, chartX, chartTop + chartH + 10);
  }
  return y + h + 5;
};

// Breakdown cards, two per row. A block is { title, total, rows: [[label, count]], kind }.
const blockHeight = (block) => {
  if (block.kind === 'split') return block.rows.length > 2 ? 32 : 27;
  if (block.kind === 'sponsor') return 30;
  return 15 + Math.max(1, block.rows.length) * 8.4;
};

const SPLIT_COLORS = [ORANGE, INK, [226, 226, 224], BAR, ORANGE_DEEP];

const drawBlock = (doc, kit, block, x, y, w, h) => {
  const { font, text, width, card, pill } = kit;
  card(x, y, w, h, { r: 4.5 });
  if (block.gold) {
    doc.setFillColor(...GOLD);
    doc.rect(x + 3, y + 0.2, w - 6, 0.9, 'F');
  }
  font('bold', 9.5, INK);
  text(block.title, x + 5, y + 8);
  const innerW = w - 10;
  if (block.kind === 'sponsor') {
    if (block.badge) {
      font('bold', 7, GOLD_INK);
      pill(block.badge, x + w - 5 - width(block.badge) - 5.2, y + 3.6, { fill: GOLD_BG, color: GOLD_INK, size: 7 });
    }
    font('bold', 18, INK);
    const vw = width(block.value);
    text(block.value, x + 5, y + 19.5);
    font('normal', 8, MUTED);
    text(block.valueNote, x + 5 + vw + 3, y + 19.5);
    font('normal', 8, TEXT);
    text(block.line, x + 5, y + 26.5, { maxWidth: innerW });
    return;
  }
  if (!block.rows.length) {
    font('normal', 8, MUTED);
    text(block.emptyText || 'No answers yet', x + 5, y + 16);
    return;
  }
  if (block.kind === 'split') {
    const total = block.total || block.rows.reduce((sum, [, n]) => sum + n, 0);
    let bx = x + 5;
    block.rows.forEach(([, count], i) => {
      const segW = total > 0 ? innerW * (count / total) : 0;
      if (segW <= 0) return;
      doc.setFillColor(...SPLIT_COLORS[i % SPLIT_COLORS.length]);
      doc.rect(bx, y + 12, Math.max(segW - 0.6, 0.4), 3.2, 'F');
      bx += segW;
    });
    let lx = x + 5;
    let ly = y + 22.4;
    block.rows.forEach(([label, count], i) => {
      const num = `${fmt(count)} · ${pct(count, total)}`;
      font('normal', 7.8, TEXT);
      const l = `${label} `;
      const lw = width(l);
      font('bold', 7.8, INK);
      const nw = width(num);
      if (lx > x + 5 && lx + 3.4 + lw + nw > x + w - 4) { lx = x + 5; ly += 5; }
      doc.setFillColor(...SPLIT_COLORS[i % SPLIT_COLORS.length]);
      doc.circle(lx + 1.2, ly - 1, 1.1, 'F');
      font('normal', 7.8, TEXT);
      text(l, lx + 3.4, ly);
      font('bold', 7.8, INK);
      text(num, lx + 3.4 + lw, ly);
      lx += 3.4 + lw + nw + 6;
    });
    return;
  }
  let ry = y + 14.5;
  block.rows.forEach(([label, count], i) => {
    font('normal', 8, TEXT);
    text(label, x + 5, ry + 1, { maxWidth: innerW - 30 });
    font('normal', 8, MUTED);
    const p = `  ·  ${pct(count, block.total)}`;
    const pw = width(p);
    text(p, x + w - 5, ry + 1, { align: 'right' });
    font('bold', 8, INK);
    text(fmt(count), x + w - 5 - pw, ry + 1, { align: 'right' });
    doc.setFillColor(...SUNK);
    doc.roundedRect(x + 5, ry + 2.6, innerW, 1.8, 0.9, 0.9, 'F');
    doc.setFillColor(...(i === 0 ? ORANGE : BAR));
    doc.roundedRect(x + 5, ry + 2.6, Math.max(1.8, innerW * (block.total > 0 ? count / block.total : 0)), 1.8, 0.9, 0.9, 'F');
    ry += 8.4;
  });
};

// Long lists keep their top four and fold the rest into "Others", so a card never pushes the page over.
const trimRows = (block) => {
  if (block.kind || block.rows.length <= 5) return block;
  const others = block.rows.slice(4).reduce((sum, [, n]) => sum + n, 0);
  return { ...block, rows: [...block.rows.slice(0, 4), ['Others', others]] };
};

const drawBlocks = (doc, kit, allBlocks, y) => {
  const { W, H } = kit;
  const blocks = allBlocks.map(trimRows);
  const gap = 3;
  const w = (W() - M * 2 - gap) / 2;
  let cursor = y;
  for (let i = 0; i < blocks.length; i += 2) {
    const pair = blocks.slice(i, i + 2);
    const rowH = Math.max(...pair.map(blockHeight));
    if (cursor + rowH > H() - 44) break; // the summary and its note stay on one page
    const top = cursor;
    pair.forEach((block, j) => drawBlock(doc, kit, block, M + j * (w + gap), top, w, rowH));
    cursor += rowH + gap;
  }
  return cursor + 2;
};

// The soft orange "what to do next" note: a bold first sentence, then the rest.
const drawNote = (doc, kit, { strong, rest }, y) => {
  const { W, H, font, text } = kit;
  if (!strong) return y;
  const innerW = W() - M * 2 - 20;
  font('bold', 8.4, INK);
  const boldLines = doc.splitTextToSize(pdfText(strong), innerW);
  font('normal', 8.4, PEACH_INK);
  const restLines = rest ? doc.splitTextToSize(pdfText(rest), innerW) : [];
  const h = Math.max(16, 8 + (boldLines.length + restLines.length) * 4.2);
  if (y + h > H() - 16) return y;
  kit.card(M, y, W() - M * 2, h, { fill: PEACH2, stroke: PEACH_LINE, r: 4.5 });
  doc.setFillColor(...ORANGE);
  doc.circle(M + 8, y + 7.6, 3.1, 'F');
  doc.setDrawColor(...WHITE);
  doc.setLineWidth(0.55);
  doc.line(M + 8, y + 7.1, M + 8, y + 9.5);
  doc.setFillColor(...WHITE);
  doc.circle(M + 8, y + 5.8, 0.4, 'F');
  let ty = y + 7.4;
  font('bold', 8.4, INK);
  boldLines.forEach((line) => { text(line, M + 14, ty); ty += 4.2; });
  font('normal', 8.4, PEACH_INK);
  restLines.forEach((line) => { text(line, M + 14, ty); ty += 4.2; });
  return y + h + 4;
};

/* ---------------- List pages ---------------- */

const drawListHeader = (doc, kit, { context, title, note, counts }) => {
  const { W, font, text, width, drawLogo, pill } = kit;
  const logoW = 5 * LOGO_RATIO;
  drawLogo(14, 11, 5);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(14 + logoW + 4, 11, 14 + logoW + 4, 16);
  font('normal', 8, MUTED);
  text(context, 14 + logoW + 8, 15, { maxWidth: W() / 2 });
  font('bold', 15, INK);
  text(title, 14, 28);
  font('normal', 8.5, MUTED);
  text(note, 14, 33.5);
  let x = W() - 14;
  [...(counts || [])].reverse().forEach((c) => {
    font('bold', 7.5, c.color);
    const w = width(c.label) + 5.2;
    x -= w;
    pill(c.label, x, 25, { fill: c.fill, color: c.color });
    x -= 2;
  });
};

// The dark-heading grid table. Every cell stays on one line; columns that don't fit the page width
// continue on the next page, repeating # and the name. Status words show as coloured pills.
const drawListTable = (doc, kit, autoTable, { columns, rows, groups, emptyText, header }) => {
  const body = [];
  const groupRows = new Set();
  const pushRows = (list, startNumber) => list.forEach((row, index) => {
    body.push([String(startNumber + index), ...columns.map((column) => pdfText(column.value(row) || '-'))]);
  });
  if (groups) {
    let n = 1;
    groups.forEach((group) => {
      if (!group.rows.length) return;
      groupRows.add(body.length);
      body.push([{ content: pdfText(group.label), colSpan: columns.length + 1 }]);
      pushRows(group.rows, n);
      n += group.rows.length;
    });
  } else {
    pushRows(rows, 1);
  }
  const pillCols = new Set();
  columns.forEach((column, i) => { if (PILL_HEADERS.has(String(column.header).toLowerCase())) pillCols.add(i + 1); });
  const nameCol = columns.findIndex((column) => column.header === 'Name');
  const statusCol = columns.findIndex((column) => ['status', 'registration'].includes(String(column.header).toLowerCase()));
  // When columns run past the page width, #, Name and Status repeat on every page so no page is
  // left without them.
  const repeat = [0, ...(nameCol >= 0 ? [nameCol + 1] : []), ...(statusCol >= 0 ? [statusCol + 1] : [])];
  // Tables with many columns get slightly smaller text so more of them fit on one page width.
  const wide = columns.length > 10;
  doc.addPage('a4', 'landscape');
  header();
  autoTable(doc, {
    startY: 39,
    head: [['#', ...columns.map((column) => pdfText(column.header))]],
    body: body.length ? body : [[{ content: pdfText(emptyText), colSpan: columns.length + 1 }]],
    margin: { left: 14, right: 14, top: 39, bottom: 18 },
    theme: 'grid',
    horizontalPageBreak: true,
    horizontalPageBreakRepeat: repeat,
    styles: {
      font: 'helvetica',
      fontSize: wide ? 6.7 : 7.4,
      cellPadding: { top: 2.5, bottom: 2.5, left: wide ? 2.1 : 2.6, right: wide ? 2.1 : 2.6 },
      overflow: 'visible',
      cellWidth: 'wrap',
      valign: 'middle',
      lineColor: GRID,
      lineWidth: 0.2,
      textColor: TEXT,
      minCellHeight: 8.4
    },
    headStyles: { fillColor: HEAD, textColor: WHITE, fontStyle: 'bold', lineColor: HEAD_LINE, fontSize: wide ? 6.6 : 7.2 },
    bodyStyles: { fillColor: WHITE },
    alternateRowStyles: { fillColor: ZEBRA },
    didParseCell: (data) => {
      if (data.section !== 'body') return;
      if (groupRows.has(data.row.index)) {
        data.cell.styles.fillColor = PEACH2;
        data.cell.styles.textColor = ORANGE_DEEP;
        data.cell.styles.fontStyle = 'bold';
        return;
      }
      if (data.column.index === 0) data.cell.styles.textColor = FAINT;
      if (nameCol >= 0 && data.column.index === nameCol + 1) { data.cell.styles.fontStyle = 'bold'; data.cell.styles.textColor = INK; }
      const raw = String(data.cell.raw ?? '');
      if (raw === '-') data.cell.styles.textColor = FAINT;
      if (pillCols.has(data.column.index) && PILLS[raw]) {
        // The word is drawn again inside a pill after the cell; this copy only sizes the column.
        data.cell.styles.textColor = data.row.index % 2 === 1 ? ZEBRA : WHITE;
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.cellPadding = { top: 2.5, bottom: 2.5, left: 5, right: 5 };
      }
    },
    didDrawCell: (data) => {
      if (data.section !== 'body' || groupRows.has(data.row.index)) return;
      const raw = String(data.cell.raw ?? '');
      if (!pillCols.has(data.column.index) || !PILLS[raw]) return;
      const style = PILLS[raw];
      kit.font('bold', 7, style.text);
      const w = kit.width(raw) + 5;
      const h = 4.8;
      const x = data.cell.x + 2.6;
      const y = data.cell.y + (data.cell.height - h) / 2;
      doc.setFillColor(...style.fill);
      doc.roundedRect(x, y, w, h, h / 2, h / 2, 'F');
      kit.font('bold', 7, style.text);
      kit.text(raw, x + 2.5, y + h / 2 + 0.95);
    },
    willDrawPage: (data) => { if (data.pageNumber > 1) header(); }
  });
};

const addFooters = (doc, kit) => {
  const total = doc.internal.getNumberOfPages();
  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page);
    const { W, H, font, text } = kit;
    const y = H() - 9;
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(14, y - 4.5, W() - 14, y - 4.5);
    font('normal', 7.5, MUTED);
    text(TAGLINE, 14, y);
    text(`Page ${page} of ${total}`, W() - 14, y, { align: 'right' });
  }
};

/* ---------------- RSVP report (a pre-event page) ---------------- */

// preEvent: { title, eventDate, venue, isOpen }, orgName, rows (all RSVPs), listRows (the guests to
// list), listNote, columns: [{ header, value }]
export const downloadPreEventPdf = async ({ preEvent, orgName, rows, listRows, listNote, columns, tierNames = [] }) => {
  const [{ jsPDF, autoTable }, logo] = await Promise.all([loadPdf(), loadLogo()]);
  const doc = new jsPDF('p', 'mm', 'a4');
  const kit = makeKit(doc, logo);
  const generatedAt = new Date();
  const total = rows.length;
  const checkedIn = rows.filter((r) => r.status === 'checked_in').length;
  const qrSent = rows.filter(hasQr).length;
  const toSend = rows.filter((r) => r.status !== 'checked_in' && !hasQr(r)).length;
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const lastWeek = rows.filter((r) => (toDate(r.createdAt)?.getTime() || 0) >= weekAgo).length;
  const start = toDate(preEvent.eventDate);

  let y = drawTitleBlock(doc, kit, {
    tag: 'RSVP report',
    generatedAt,
    orgLine: orgName,
    title: preEvent.title || 'RSVP page',
    chips: [
      { label: dayLabel(preEvent.eventDate) },
      { label: start ? clock(start) : '' },
      { label: preEvent.venue },
      preEvent.isOpen === false
        ? { label: 'RSVPs closed', fill: SUNK, stroke: SUNK, color: TEXT2, bold: true }
        : { label: 'RSVPs open', fill: PEACH2, stroke: PEACH_LINE, color: ORANGE_DEEP, bold: true }
    ]
  });
  y = drawStatCards(doc, kit, [
    { label: 'Total RSVPs', value: fmt(total), note: lastWeek > 0 ? `+${fmt(lastWeek)} in the last 7 days` : 'Everyone who registered' },
    { label: 'Checked in', value: fmt(checkedIn), note: total ? `${pct(checkedIn, total)} of RSVPs` : 'At the door' },
    { label: 'QR passes sent', value: fmt(qrSent), note: total ? `${pct(qrSent, total)} of RSVPs` : 'By email' },
    { label: 'Still to send', value: fmt(toSend), note: 'Not checked in, no QR pass yet', highlight: toSend > 0 }
  ], y);

  const days = dailyCounts(rows);
  const peakDay = days.reduce((best, d) => (d.count > (best?.count || 0) ? d : best), null);
  y = drawBarChart(doc, kit, {
    title: 'RSVPs Over Time',
    subtitle: days.length ? `Daily RSVPs, ${days[0].label} to ${days[days.length - 1].label}` : 'No RSVPs yet',
    peak: peakDay && peakDay.count > 0 ? `Peak: ${fmt(peakDay.count)} on ${peakDay.label}` : '',
    bars: days
  }, y);

  const blocks = [];
  if (tierNames.length || rows.some((r) => r.ticketTier)) blocks.push({ title: 'Ticket Types', total, rows: countBy(rows, (r) => r.ticketTier || 'No ticket type') });
  if (rows.some((r) => r.attendanceMode)) blocks.push({ title: 'Attendance', kind: 'split', total, rows: countBy(rows, (r) => attendanceName(r.attendanceMode) || 'Not said') });
  if (rows.some((r) => r.sex)) blocks.push({ title: 'Gender', kind: 'split', total, rows: countBy(rows, (r) => r.sex || 'Not said') });
  const joined = countBy(rows, (r) => (r.ticketPrice != null ? 'Bought online' : SOURCE_NAMES[r.registrationSource] || 'RSVP page'));
  blocks.push({ title: 'How Guests Joined', total, rows: joined, emptyText: 'No RSVPs yet' });
  y = drawBlocks(doc, kit, blocks, y);

  const topJoin = joined[0];
  const joinLine = topJoin && total ? `Most guests (${pct(topJoin[1], total)}) joined via ${topJoin[0] === 'RSVP page' ? 'the RSVP page' : topJoin[0].toLowerCase()}.` : '';
  drawNote(doc, kit, toSend > 0
    ? { strong: `${fmt(toSend)} ${toSend === 1 ? 'guest has' : 'guests have'} no QR pass yet.`, rest: `Send their passes from the RSVP Attendees list so check-in at the door is quick. ${joinLine}` }
    : total > 0
      ? { strong: 'Every guest has a QR pass or is checked in.', rest: joinLine }
      : { strong: 'No RSVPs yet.', rest: 'Share your RSVP link to start getting registrations.' }, y);

  const header = () => drawListHeader(doc, kit, {
    context: [preEvent.title, dayLabel(preEvent.eventDate)].filter(Boolean).join(' · '),
    title: 'Guest list',
    note: listNote,
    counts: [
      { label: `${fmt(listRows.filter((r) => r.status === 'checked_in').length)} checked in`, fill: GREEN_BG, color: GREEN },
      { label: `${fmt(listRows.filter((r) => r.status !== 'checked_in' && hasQr(r)).length)} QR sent`, fill: PEACH, color: ORANGE_DEEP },
      { label: `${fmt(listRows.filter((r) => r.status !== 'checked_in' && !hasQr(r)).length)} not sent`, fill: SUNK, color: TEXT2 }
    ]
  });
  drawListTable(doc, kit, autoTable, { columns, rows: listRows, emptyText: 'No guests to show.', header });

  addFooters(doc, kit);
  doc.save(`${safeFileName(preEvent.title)}-RSVP-report.pdf`);
};

/* ---------------- Live event report ---------------- */

// event: { title, date, startTime, endTime, phase }, orgName,
// stats: { total, formsSubmitted, firstTimers, male, female, collect, hasFirstTimerField },
// slots: [{ time: '18:00', scans }], attendees (all), listRows (the ones to list), listNote, columns,
// sponsors: { count, clicks, top: { name, clicks } }, sourceOf(attendee) -> 'Pre-Registered' | 'Walk-In' | ...,
// words: { singular, plural } (the template's word for attendees)
export const downloadLiveEventPdf = async ({ event, orgName, stats, slots, attendees, listRows, listNote, columns, sponsors, sourceOf, words }) => {
  const [{ jsPDF, autoTable }, logo] = await Promise.all([loadPdf(), loadLogo()]);
  const doc = new jsPDF('p', 'mm', 'a4');
  const kit = makeKit(doc, logo);
  const generatedAt = new Date();
  const total = Number(stats.total || 0);
  const pluralLower = String(words?.plural || 'Attendees').toLowerCase();
  const eventDay = event.date ? dayLabel(`${String(event.date).slice(0, 10)}T12:00:00`) : '';
  const fromRsvp = attendees.filter((a) => sourceOf(a) === 'Pre-Registered').length;
  const online = attendees.filter((a) => a.attendanceMode === 'virtual').length;
  const phaseChip = event.phase === 'live'
    ? { label: 'Live', fill: PEACH, stroke: PEACH_LINE, color: ORANGE_DEEP, bold: true }
    : event.phase === 'upcoming'
      ? { label: 'Not started', fill: SUNK, stroke: SUNK, color: TEXT2, bold: true }
      : { label: 'Ended', fill: SUNK, stroke: SUNK, color: TEXT2, bold: true };

  let y = drawTitleBlock(doc, kit, {
    tag: 'Event report',
    generatedAt,
    orgLine: orgName,
    title: event.title || 'Event',
    chips: [
      { label: eventDay },
      { label: event.startTime && event.endTime ? `${hhmmLabel(event.startTime)} to ${hhmmLabel(event.endTime)}` : '' },
      phaseChip
    ]
  });

  const extra = [];
  if (stats.collect) extra.push({ label: 'Forms Submitted', value: fmt(stats.formsSubmitted), note: total ? `${pct(stats.formsSubmitted, total)} of check-ins` : 'With form details' });
  if (fromRsvp > 0) extra.push({ label: 'Came from RSVPs', value: fmt(fromRsvp), note: `${pct(fromRsvp, total)} of attendance` });
  if (stats.hasFirstTimerField || stats.firstTimers > 0) extra.push({ label: 'First-Timers', value: fmt(stats.firstTimers), note: `${pct(stats.firstTimers, total)} of attendance`, highlight: true });
  if (online > 0) extra.push({ label: 'Online', value: fmt(online), note: `${pct(online, total)} joined online` });
  if (sponsors?.count > 0) extra.push({ label: 'Sponsor Clicks', value: fmt(sponsors.clicks), note: `${fmt(sponsors.count)} ${sponsors.count === 1 ? 'sponsor' : 'sponsors'}` });
  if (stats.male + stats.female > 0) {
    extra.push({ label: 'Female', value: fmt(stats.female), note: `${pct(stats.female, total)} of attendance` });
    extra.push({ label: 'Male', value: fmt(stats.male), note: `${pct(stats.male, total)} of attendance` });
  }
  const cards = [{ label: 'Total Attendance', value: fmt(total), note: event.phase === 'live' ? 'Checked in so far' : 'Checked in at the door' }, ...extra.slice(0, 3)];
  y = drawStatCards(doc, kit, cards, y);

  const bars = (slots || []).map((slot) => ({ label: hhmmLabel(slot.time), count: Number(slot.scans || 0) }));
  const peakIndex = bars.reduce((best, b, i) => (b.count > (bars[best]?.count || 0) ? i : best), 0);
  const peakBar = bars[peakIndex];
  const slotEnd = (i) => {
    const [h, m] = String(slots[i]?.time || '00:00').split(':').map(Number);
    const mins = h * 60 + m + 30;
    return hhmmLabel(`${Math.floor(mins / 60) % 24}:${String(mins % 60).padStart(2, '0')}`);
  };
  y = drawBarChart(doc, kit, {
    title: 'Attendance Over Time',
    subtitle: 'Check-ins every 30 minutes',
    peak: peakBar && peakBar.count > 0 ? `Busiest: ${peakBar.label} to ${slotEnd(peakIndex)} · ${fmt(peakBar.count)}` : '',
    bars,
    footnote: bars.length ? 'Each bar is one 30-minute slot. The number above it is how many guests were scanned in during that slot.' : ''
  }, y);

  const blocks = [];
  if (attendees.length) {
    blocks.push({ title: 'How They Checked In', total: attendees.length, rows: countBy(attendees, sourceOf) });
    if (attendees.some((a) => a.attendanceMode)) blocks.push({ title: 'Attendance', kind: 'split', total: attendees.length, rows: countBy(attendees, (a) => (a.attendanceMode === 'virtual' ? 'Online' : 'In person')) });
  }
  if (stats.male + stats.female > 0) {
    const notSaid = stats.collect ? Math.max(0, total - stats.male - stats.female) : 0;
    blocks.push({ title: 'Gender', kind: 'split', total: stats.male + stats.female + notSaid, rows: [['Female', stats.female], ['Male', stats.male], ['Not said', notSaid]].filter(([, n]) => n > 0) });
  }
  if (sponsors?.count > 0) {
    blocks.push({
      title: 'Sponsor Engagement',
      kind: 'sponsor',
      gold: true,
      badge: `${fmt(sponsors.count)} ${sponsors.count === 1 ? 'sponsor' : 'sponsors'}`,
      value: fmt(sponsors.clicks),
      valueNote: 'link clicks from guests',
      line: sponsors.top?.name ? `Top sponsor: ${sponsors.top.name} · ${fmt(sponsors.top.clicks)} clicks` : 'Clicks on your sponsor links',
      rows: []
    });
  }
  y = drawBlocks(doc, kit, blocks, y);

  if (peakBar && peakBar.count > 0) {
    drawNote(doc, kit, {
      strong: `Most guests arrived between ${peakBar.label} and ${slotEnd(peakIndex)} (${fmt(peakBar.count)} check-ins).`,
      rest: stats.firstTimers > 0
        ? `Put more ushers at the door for that time next time. ${fmt(stats.firstTimers)} first-timers came: their details are in the ${pluralLower} list, ready for a follow-up message.`
        : 'Put more ushers at the door for that time next time.'
    }, y);
  } else {
    drawNote(doc, kit, { strong: total > 0 ? `${fmt(total)} ${pluralLower} checked in.` : `No ${pluralLower} checked in yet.`, rest: '' }, y);
  }

  const header = () => drawListHeader(doc, kit, {
    context: [event.title, eventDay].filter(Boolean).join(' · '),
    title: `${words?.singular || 'Attendee'} list`,
    note: listNote,
    counts: listRows.length ? [
      { label: `${fmt(listRows.filter((a) => sourceOf(a) === 'Pre-Registered').length)} from RSVPs`, fill: PEACH, color: ORANGE_DEEP },
      { label: `${fmt(listRows.filter((a) => sourceOf(a) !== 'Pre-Registered').length)} walk-ins`, fill: SUNK, color: TEXT2 },
      ...(listRows.some((a) => a.firstTimer) ? [{ label: `${fmt(listRows.filter((a) => a.firstTimer).length)} first-timers`, fill: GREEN_BG, color: GREEN }] : [])
    ] : []
  });
  drawListTable(doc, kit, autoTable, {
    columns,
    rows: listRows,
    emptyText: stats.collect ? `No ${pluralLower} to show.` : 'This event counted guests without collecting their details.',
    header
  });

  addFooters(doc, kit);
  doc.save(`${safeFileName(event.title)}-Event-report.pdf`);
};

/* ---------------- HQ cities report ---------------- */

export const HQ_COLUMNS = [
  { header: 'City', value: (r) => r.cityName },
  { header: 'Event', value: (r) => r.pageTitle },
  { header: 'Name', value: (r) => r.fullName },
  { header: 'Email', value: (r) => r.emailAddress },
  { header: 'Phone', value: (r) => r.phoneNumber },
  { header: 'Gender', value: (r) => r.sex },
  { header: 'Ticket type', value: (r) => r.ticketTier },
  { header: 'Attendance', value: (r) => attendanceName(r.attendanceMode) },
  { header: 'Joined via', value: (r) => (r.ticketPrice != null ? 'Bought online' : SOURCE_NAMES[r.registrationSource] || 'RSVP page') },
  { header: 'RSVP date', value: (r) => exportDateTime(r.createdAt) },
  { header: 'Status', value: (r) => guestStatus(r) }
];

// Flattens the /api/cities/export payload into one row per guest, with city and event on each row.
export const flattenCityExport = (data) => {
  const rows = [];
  (data?.cities || []).forEach((city) => (city.pages || []).forEach((page) => (page.rsvps || []).forEach((rsvp) => {
    rows.push({ ...rsvp, cityName: city.cityName, pageTitle: page.title, eventDate: page.eventDate });
  })));
  return rows;
};

export const downloadCitiesPdf = async ({ data, rangeLabel }) => {
  const [{ jsPDF, autoTable }, logo] = await Promise.all([loadPdf(), loadLogo()]);
  const doc = new jsPDF('p', 'mm', 'a4');
  const kit = makeKit(doc, logo);
  const generatedAt = new Date();
  const rows = flattenCityExport(data);
  const cities = data?.cities || [];
  const pages = cities.reduce((sum, city) => sum + (city.pages || []).length, 0);
  const total = rows.length;
  const checkedIn = rows.filter((r) => r.status === 'checked_in').length;
  const qrSent = rows.filter(hasQr).length;
  const toSend = rows.filter((r) => r.status !== 'checked_in' && !hasQr(r)).length;
  const { W, font, text } = kit;

  let y = drawTitleBlock(doc, kit, {
    tag: 'Cities report',
    generatedAt,
    orgLine: data?.hqName,
    title: 'Every city, one report',
    chips: [
      { label: rangeLabel },
      { label: `${fmt(cities.length)} ${cities.length === 1 ? 'city' : 'cities'}` },
      { label: `${fmt(pages)} RSVP ${pages === 1 ? 'page' : 'pages'}` }
    ]
  });
  y = drawStatCards(doc, kit, [
    { label: 'Total RSVPs', value: fmt(total), note: 'Across every city' },
    { label: 'Checked in', value: fmt(checkedIn), note: total ? `${pct(checkedIn, total)} of RSVPs` : 'At the door' },
    { label: 'QR passes sent', value: fmt(qrSent), note: total ? `${pct(qrSent, total)} of RSVPs` : 'By email' },
    { label: 'Still to send', value: fmt(toSend), note: 'Not checked in, no QR pass yet', highlight: toSend > 0 }
  ], y);

  // RSVPs by city: one bar per city, biggest first; the darker part is checked in.
  const byCity = cities
    .map((city) => {
      const cityRows = rows.filter((r) => r.cityName === city.cityName);
      return { name: city.cityName, count: cityRows.length, checkedIn: cityRows.filter((r) => r.status === 'checked_in').length };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 14);
  const rowH = 8;
  const panelH = 18 + Math.max(1, byCity.length) * rowH;
  kit.card(M, y, W() - M * 2, panelH, { r: 4.5 });
  font('bold', 10.5, INK);
  text('RSVPs by City', M + 5, y + 8.5);
  font('normal', 7.5, MUTED);
  text('The darker part of each bar is guests already checked in', M + 5, y + 13);
  const max = Math.max(1, ...byCity.map((c) => c.count));
  const labelW = 36;
  const barX = M + 5 + labelW;
  const barW = W() - M * 2 - 10 - labelW - 30;
  let ry = y + 19;
  byCity.forEach((city) => {
    font('bold', 8.2, INK);
    text(city.name, M + 5, ry + 3, { maxWidth: labelW - 3 });
    doc.setFillColor(...SUNK);
    doc.roundedRect(barX, ry, barW, 4, 2, 2, 'F');
    if (city.count > 0) {
      doc.setFillColor(...BAR);
      doc.roundedRect(barX, ry, Math.max(4, barW * (city.count / max)), 4, 2, 2, 'F');
      if (city.checkedIn > 0) {
        doc.setFillColor(...ORANGE);
        doc.roundedRect(barX, ry, Math.max(4, barW * (city.checkedIn / max)), 4, 2, 2, 'F');
      }
    }
    font('bold', 8.2, INK);
    text(fmt(city.count), W() - M - 5, ry + 3.2, { align: 'right' });
    font('normal', 7, MUTED);
    text(`${fmt(city.checkedIn)} in`, W() - M - 16, ry + 3.2, { align: 'right' });
    ry += rowH;
  });
  if (!byCity.length) { font('normal', 8, MUTED); text('No cities yet', M + 5, ry + 3); }
  y += panelH + 5;

  drawNote(doc, kit, toSend > 0
    ? { strong: `${fmt(toSend)} ${toSend === 1 ? 'guest' : 'guests'} across your cities ${toSend === 1 ? 'has' : 'have'} no QR pass yet.`, rest: 'Each city lead can send them from their RSVP Attendees list.' }
    : { strong: total ? 'Every guest has a QR pass or is checked in.' : 'No RSVPs yet in your cities.', rest: '' }, y);

  // Guest list grouped by city. The City column stays so a page that starts mid-city still says which
  // city each guest is in; the Event column only shows when a city has more than one RSVP page.
  const manyPages = cities.some((city) => (city.pages || []).length > 1);
  const listColumns = HQ_COLUMNS.filter((column) => manyPages || column.header !== 'Event');
  const header = () => drawListHeader(doc, kit, {
    context: `${data?.hqName || 'Your HQ'} · ${rangeLabel}`,
    title: 'Guest list by city',
    note: data?.truncated
      ? `Showing the first ${fmt(data.maxRows)} RSVPs. Export one city's page from its dashboard for the rest.`
      : `${fmt(total)} ${total === 1 ? 'RSVP' : 'RSVPs'}`,
    counts: []
  });
  drawListTable(doc, kit, autoTable, {
    columns: listColumns,
    groups: cities.map((city) => {
      const cityRows = rows.filter((r) => r.cityName === city.cityName);
      return { label: `${city.cityName}  ·  ${fmt(cityRows.length)} ${cityRows.length === 1 ? 'RSVP' : 'RSVPs'}`, rows: cityRows };
    }),
    emptyText: 'No guests yet.',
    header
  });

  addFooters(doc, kit);
  doc.save(`${safeFileName(data?.hqName)}-Cities-report.pdf`);
};
