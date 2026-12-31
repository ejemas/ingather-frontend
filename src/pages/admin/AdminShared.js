// Small pieces the money pages of the admin share (Jan 2027): search, tabs, tables, dialogs, side panel.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { adminErrorMessage } from '../../api/adminApi';
import { AdminIcon } from './AdminIcons';
import { CodeBoxes } from './AdminAuthPages';

const LAGOS = 'Africa/Lagos';
const dayKey = (value) => new Date(value).toLocaleDateString('en-CA', { timeZone: LAGOS });
export const shortDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  // The year only when the date is far enough away to be unclear.
  const near = Math.abs(date.getTime() - Date.now()) < 200 * 86400000;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: LAGOS, ...(near ? {} : { year: 'numeric' }) });
};
// Today, Yesterday, or the date.
export const dayWord = (value) => {
  if (!value) return '';
  if (dayKey(value) === dayKey(new Date())) return 'Today';
  if (dayKey(value) === dayKey(new Date(Date.now() - 86400000))) return 'Yesterday';
  return shortDate(value);
};

// Waits until someone stops typing.
export function useSearch() {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  return { query, setQuery, search };
}

// Loads a list page by page. `fetchPage(page)` returns the response data; `key` changes when a filter does.
export function usePagedList(fetchPage, listKey, filterKey, fallback) {
  const [data, setData] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef(0);
  const page = useRef(1);
  const fetcher = useRef(fetchPage);
  fetcher.current = fetchPage;
  const load = useCallback(async (next = 1) => {
    request.current += 1;
    const id = request.current;
    setLoading(true);
    setError('');
    try {
      const { data: res } = await fetcher.current(next);
      if (id !== request.current) return;
      page.current = next;
      setData(res);
      setItems((before) => (next === 1 ? res[listKey] || [] : [...before, ...(res[listKey] || [])]));
    } catch (err) {
      if (id === request.current && err?.response?.status !== 401) setError(adminErrorMessage(err, fallback));
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [listKey, fallback]);
  useEffect(() => { load(1); }, [load, filterKey]);
  return { data, items, loading, error, reload: () => load(1), more: () => load(page.current + 1) };
}

export function PageHead({ title, text, children }) {
  return (
    <div className="ig-ad-pagehead">
      <div className="ig-ad-pagehead-text"><h1>{title}</h1><p>{text}</p></div>
      {children ? <div className="ig-ad-mo-actions">{children}</div> : null}
    </div>
  );
}

export function ErrorNote({ text, onRetry }) {
  return (
    <div className="ig-ad-notice is-red" role="alert"><AdminIcon name="warn" size={16} />
      <span>{text} {onRetry ? <button type="button" className="ig-ad-link ig-ad-link-orange" onClick={onRetry}>Try again</button> : null}</span>
    </div>
  );
}
export const DoneNote = ({ text }) => (text ? <div className="ig-ad-notice is-green" role="status"><AdminIcon name="check" size={16} /><span>{text}</span></div> : null);

export function Stat({ label, value, sub, tone = '' }) {
  return <div className={`ig-ad-po-stat ${tone}`}><span>{label}</span><strong>{value}</strong><span>{sub}</span></div>;
}

export function Tabs({ label, tabs, value, onPick }) {
  return (
    <div className="ig-ad-tabs" role="tablist" aria-label={label}>
      {tabs.map(([key, text, count]) => (
        <button key={key} type="button" role="tab" aria-selected={value === key} onClick={() => onPick(key)}>
          {text}{count == null ? null : <span>{Number(count).toLocaleString('en-US')}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, children }) {
  return (
    <div className="ig-ad-wl-tools">
      <label className="ig-ad-search">
        <AdminIcon name="search" size={16} />
        <input type="search" placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} aria-label={placeholder} />
      </label>
      {children ? <div className="ig-ad-tool-pair">{children}</div> : null}
    </div>
  );
}

// A plain table on wide screens. On phones each row becomes a card, with the column names beside the values.
//   cols: [label, { num, width, hideLabel }]   rows: [{ key, cells: [...], onOpen?, openLabel? }]   foot: [...]
export function Table({ label, cols, rows, foot, wide = false }) {
  return (
    <div className="ig-ad-tb-wrap" tabIndex={wide ? 0 : undefined} role={wide ? 'region' : undefined} aria-label={wide ? label : undefined}>
      <table className={`ig-ad-tb${wide ? ' is-wide' : ''}`} aria-label={label}>
        <thead><tr>{cols.map(([name, opt = {}], i) => <th key={name || i} scope="col" className={opt.num ? 'is-num' : undefined} style={opt.width ? { width: opt.width } : undefined}>{name || <span className="ig-ad-sr">Actions</span>}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              {row.cells.map((cell, i) => {
                const [name, opt = {}] = cols[i];
                const className = [opt.num ? 'is-num' : '', opt.oneLine ? 'is-line' : '', name ? '' : 'is-do'].filter(Boolean).join(' ') || undefined;
                return i === 0
                  ? <th key="first" scope="row">{row.onOpen ? <button type="button" className="ig-ad-tb-open" onClick={row.onOpen} aria-label={row.openLabel}>{cell}</button> : cell}</th>
                  : <td key={name || i} data-label={name} className={className}>{cell}</td>;
              })}
            </tr>
          ))}
        </tbody>
        {foot ? <tfoot><tr>{foot.map((cell, i) => (i === 0 ? <th key="first" scope="row">{cell}</th> : <td key={cols[i][0] || i} data-label={cols[i][0]} className={[cols[i][1]?.num ? 'is-num' : '', cell === '' ? 'is-empty' : ''].join(' ').trim() || undefined}>{cell}</td>))}</tr></tfoot> : null}
      </table>
    </div>
  );
}

export const Two = ({ top, sub, warn }) => <span className="ig-ad-tb-two"><strong>{top}</strong>{sub ? <span className={warn ? 'is-warn' : undefined}>{sub}</span> : null}</span>;

export function ListFoot({ shown, total, word, loading, onMore }) {
  if (!shown) return null;
  return (
    <div className="ig-ad-wl-foot">
      <span>Showing {shown.toLocaleString('en-US')} of {total.toLocaleString('en-US')} {word}.</span>
      {shown < total ? <button type="button" className="ig-ad-btn-2" disabled={loading} onClick={onMore}>{loading ? 'Loading…' : 'Show more'}</button> : null}
    </div>
  );
}

export function ExportButton({ run, name, onError }) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const response = await run();
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      const match = /filename="([^"]+)"/.exec(response.headers['content-disposition'] || '');
      link.href = url;
      link.download = match ? match[1] : `ingather-${name}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      onError('Could not export. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return <button type="button" className="ig-ad-btn-2" onClick={go} disabled={busy}><AdminIcon name="download" size={16} />{busy ? 'Exporting…' : 'Export CSV'}</button>;
}

export function CopyButton({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="ig-ad-sbtn" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); window.setTimeout(() => setDone(false), 1800); } catch (e) { setDone(false); }
    }}>{done ? 'Copied' : label}</button>
  );
}

// Escape closes, the page behind does not scroll, and focus goes back to where it was.
function useOverlay(onClose, busy) {
  const latest = useRef({ onClose, busy });
  latest.current = { onClose, busy };
  useEffect(() => {
    const before = document.activeElement;
    const onKey = (event) => { if (event.key === 'Escape' && !latest.current.busy) latest.current.onClose(); };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);
}

export function Dialog({ title, children, onClose, busy }) {
  useOverlay(onClose, busy);
  return (
    <div className="ig-ad-modal-wrap" role="presentation" onClick={() => !busy && onClose()}>
      <div className="ig-ad-modal ig-ad-in-modal" role="dialog" aria-modal="true" aria-labelledby="ig-ad-mo-title" onClick={(event) => event.stopPropagation()}>
        <div className="ig-ad-in-modal-head">
          <h2 id="ig-ad-mo-title">{title}</h2>
          <button type="button" className="ig-ad-icon-btn" aria-label="Close" onClick={onClose} disabled={busy}><AdminIcon name="close" size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Sheet({ title, sub, onClose, children, foot }) {
  useOverlay(onClose, false);
  const closeRef = useRef(null);
  useEffect(() => { closeRef.current?.focus(); }, []);
  return (
    <div className="ig-ad-panel-wrap" role="presentation" onClick={onClose}>
      <aside className="ig-ad-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <header className="ig-ad-sheet-head">
          <span className="ig-ad-sheet-title"><strong>{title}</strong><span>{sub}</span></span>
          <button type="button" className="ig-ad-x" aria-label="Close" onClick={onClose} ref={closeRef}><AdminIcon name="close" size={16} /></button>
        </header>
        <div className="ig-ad-sheet-body">{children}</div>
        {foot ? <footer className="ig-ad-sheet-foot ig-ad-mo-foot">{foot}</footer> : null}
      </aside>
    </div>
  );
}

export const Rows = ({ title, rows }) => (
  <section className="ig-ad-dl ig-ad-mo-dl">
    {title ? <h3>{title}</h3> : null}
    {rows.filter((row) => row && row[1] !== '' && row[1] != null).map(([label, value, total]) => (
      <div key={label} className={total ? 'is-total' : undefined}><span>{label}</span><strong>{value}</strong></div>
    ))}
  </section>
);

export function CodeField({ value, onChange, invalid }) {
  return (
    <span className="ig-ad-field" style={{ gap: 8 }}>
      Code from your authenticator app
      <CodeBoxes value={value} onChange={onChange} label="Code from your authenticator app" autoFocus={false} invalid={invalid} />
    </span>
  );
}

// Suspends an organiser. Used from Organisations and from Links.
export const SUSPEND_REASONS = [['fake', 'Fake or misleading event'], ['scam', 'Scam reported by a guest'], ['brand', 'Pretending to be another brand'], ['abuse', 'Abuse or spam'], ['other', 'Something else']];
export function SuspendDialog({ name, onClose, onSubmit }) {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    if (!reason) { setError('Choose a reason.'); return; }
    if (code.length !== 6) { setError('Type all 6 digits of the code.'); return; }
    setBusy(true);
    setError('');
    try { await onSubmit({ reason, note: note.trim(), code }); } catch (err) { setError(adminErrorMessage(err, 'Could not suspend them. Nothing changed.')); setCode(''); setBusy(false); }
  };
  return (
    <Dialog title={`Suspend ${name}?`} onClose={onClose} busy={busy}>
      <form className="ig-ad-in-form" onSubmit={submit} noValidate>
        <p>Use this for fake events, scams or abuse. You can undo it any time.</p>
        <ul className="ig-ad-mo-list">
          <li>They are signed out and can't sign in.</li>
          <li>Their event pages close, so no new RSVPs or ticket sales.</li>
          <li>Their payouts stop until you decide.</li>
          <li>Nothing is deleted. Guests keep their passes and tickets.</li>
        </ul>
        <label className="ig-ad-field">Reason
          <select className="ig-ad-input" value={reason} onChange={(event) => { setReason(event.target.value); setError(''); }}>
            <option value="">Choose a reason</option>
            {SUSPEND_REASONS.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
        </label>
        <label className="ig-ad-field">Note
          <input className="ig-ad-input" value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} placeholder="What happened? Only owners see this." />
        </label>
        <CodeField value={code} onChange={(value) => { setCode(value); setError(''); }} invalid={Boolean(error)} />
        {error ? <p className="ig-ad-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
        <div className="ig-ad-modal-actions">
          <button type="button" className="ig-ad-btn-2" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="ig-ad-btn is-red" disabled={busy}>{busy ? 'Suspending…' : 'Suspend organiser'}</button>
        </div>
      </form>
    </Dialog>
  );
}
