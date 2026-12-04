// Export window (Dec 2026, "report first"): what the PDF holds, a PDF/CSV switch, which guests to
// include, and the file that will download. Used by RSVP pages, HQ's Cities page and live events.
import React, { useEffect, useState } from 'react';

const CloseIcon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;
const DownloadIcon = (size) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11" /><path d="m7 10 5 5 5-5" /><path d="M5 20h14" /></svg>;
const DocIcon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h4" /></svg>;
const GridIcon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M4 10h16M4 15h16M10 4v16" /></svg>;
const CheckIcon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>;

const BAR_HEIGHTS = [40, 20, 60, 45, 90, 30, 55];

// A small picture of the PDF's first page.
const ReportThumb = () => (
  <div className="ig-ex-thumb" aria-hidden="true">
    <div className="ig-ex-thumb-head"><span className="is-logo" /><span className="is-tag" /></div>
    <span className="ig-ex-thumb-title" />
    <div className="ig-ex-thumb-stats"><span className="is-dark" /><span /><span /><span /></div>
    <div className="ig-ex-thumb-chart">{BAR_HEIGHTS.map((h, i) => <span key={i} className={h === 90 ? 'is-peak' : ''} style={{ height: `${h}%` }} />)}</div>
    <div className="ig-ex-thumb-blocks"><span /><span /></div>
    <div className="ig-ex-thumb-lines"><span /><span /></div>
  </div>
);

const fmt = (n) => Number(n || 0).toLocaleString('en-US');

// meta: the line under the title. reportItems: [[bold, rest]] for "What's in the report".
// scopes: [{ key, label, sub?, count? }]. fileName(format, scope) and pages(scope) describe the download.
// disabled: true, or disabled(format) to turn off one format only.
function IgExportModal({ title, meta, reportItems = [], csvNote, scopeLegend = 'Which guests', scopes = [], fileName, pages, busy, disabled, onClose, onDownload }) {
  const [format, setFormat] = useState('pdf');
  const [scope, setScope] = useState(scopes[0]?.key || 'all');

  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, busy]);

  const isPdf = format === 'pdf';
  const name = fileName ? fileName(format, scope) : '';
  const pageCount = isPdf && pages ? pages(scope) : 0;
  const blocked = typeof disabled === 'function' ? disabled(format) : Boolean(disabled);

  return (
    <div className="ig-db-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <div className="ig-db-dialog ig-ex-modal" role="dialog" aria-modal="true" aria-labelledby="ig-ex-title">
        <div className="ig-ex-head">
          <span className="ig-ex-head-icon" aria-hidden="true">{DownloadIcon(20)}</span>
          <span className="ig-ex-head-text">
            <h2 id="ig-ex-title">{title}</h2>
            {meta && <p>{meta}</p>}
          </span>
          <button type="button" className="ig-db-round-btn is-sm" aria-label="Close" onClick={onClose} disabled={busy}>{CloseIcon}</button>
        </div>

        <div className="ig-ex-well">
          {isPdf ? <ReportThumb /> : (
            <div className="ig-ex-thumb is-csv" aria-hidden="true">
              <div className="ig-ex-thumb-sheet">{Array.from({ length: 24 }, (_, i) => <span key={i} className={i < 3 ? 'is-head' : ''} />)}</div>
            </div>
          )}
          <div className="ig-ex-well-text">
            <p>{isPdf ? "What's in the report" : "What's in the file"}</p>
            {isPdf ? (
              <ul>
                {reportItems.map(([strong, rest]) => (
                  <li key={strong}>{CheckIcon}<span><strong>{strong}:</strong> {rest}</span></li>
                ))}
              </ul>
            ) : (
              <ul>
                <li>{CheckIcon}<span>{csvNote}</span></li>
                <li>{CheckIcon}<span>Opens in Excel, Google Sheets or Numbers</span></li>
              </ul>
            )}
          </div>
        </div>

        <fieldset className="ig-ex-fieldset">
          <legend>Format</legend>
          <div className="ig-ex-switch" role="radiogroup" aria-label="Format">
            <button type="button" role="radio" aria-checked={isPdf} className={isPdf ? 'is-on' : ''} onClick={() => setFormat('pdf')} disabled={busy}>{DocIcon}<span>PDF report</span></button>
            <button type="button" role="radio" aria-checked={!isPdf} className={!isPdf ? 'is-on' : ''} onClick={() => setFormat('csv')} disabled={busy}>{GridIcon}<span>Spreadsheet (CSV)</span></button>
          </div>
        </fieldset>

        {scopes.length > 0 && (
          <fieldset className="ig-ex-fieldset">
            <legend>{scopeLegend}</legend>
            <div className="ig-ex-scopes" role="radiogroup" aria-label={scopeLegend}>
              {scopes.map((item) => (
                <button key={item.key} type="button" role="radio" aria-checked={scope === item.key} className={scope === item.key ? 'is-on' : ''} onClick={() => setScope(item.key)} disabled={busy}>
                  <span className="ig-ex-radio" aria-hidden="true" />
                  <span className="ig-ex-scope-text">
                    <span>{item.label}</span>
                    {item.sub && <span>{item.sub}</span>}
                  </span>
                  {item.count !== undefined && <em>{fmt(item.count)}</em>}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className="ig-ex-foot">
          <div className="ig-ex-file">
            <span className={`ig-ex-file-chip is-${format}`} aria-hidden="true">{isPdf ? 'PDF' : 'CSV'}</span>
            <span className="ig-ex-file-text">
              <span title={name}>{name}</span>
              <span>{isPdf ? (pageCount ? `About ${fmt(pageCount)} ${pageCount === 1 ? 'page' : 'pages'} · A4` : 'A4 report') : 'Spreadsheet file'}</span>
            </span>
          </div>
          <div className="ig-ex-actions">
            <button type="button" className="ig-db-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="button" className="ig-ex-download" onClick={() => onDownload(format, scope)} disabled={busy || blocked}>
              {DownloadIcon(16)}{busy ? 'Preparing…' : isPdf ? 'Download PDF' : 'Download CSV'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default IgExportModal;
