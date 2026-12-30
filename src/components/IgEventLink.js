// Personalized link (Jan 2027): ingather.app/<name> for one RSVP or ticket page. Paid plans, and pages
// that sell tickets. The page's first link always keeps working.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { checkEventLink, getEventLink, saveEventLink } from '../api/preEventService';
import { PLAN_PRICES } from '../config/pricing';
import { getCityMode } from '../utils/cityMode';
import { naira } from '../utils/ticketFees';
import { useToast } from './Toast';
import { DashIcon } from './IgDashShell';
import '../styles/IgEventLink.css';

const MAX_NAME = 40;
const LinkIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 005.7 0l3.6-3.6a4 4 0 00-5.7-5.7L12.5 6" /><path d="M14 10a4 4 0 00-5.7 0l-3.6 3.6a4 4 0 005.7 5.7l1.1-1.1" /></svg>
);

// What the organiser types becomes a link as they type: "Lagos Summit" is lagos-summit.
export const tidyLinkName = (value) => String(value || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-/, '').slice(0, MAX_NAME);

const shortUrl = (url) => String(url || '').replace(/^https?:\/\//i, '');

function LinkDialog({ preEventId, info, currentUrl, onClose, onSaved, onUpgrade }) {
  const [name, setName] = useState(info.name || info.suggestion || '');
  // state: idle | checking | ok | bad
  const [check, setCheck] = useState({ state: 'idle', text: '' });
  const [saving, setSaving] = useState(false);
  const inputRef = useRef(null);
  const closeRef = useRef(null);
  const managing = Boolean(getCityMode());
  const unchanged = Boolean(info.name) && name === info.name;

  useEffect(() => {
    if (inputRef.current) { inputRef.current.focus(); inputRef.current.select(); } else closeRef.current?.focus();
  }, []);
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape' && !saving) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  // Ask the server a moment after typing stops.
  useEffect(() => {
    if (!info.available) return undefined;
    if (unchanged) { setCheck({ state: 'idle', text: 'This is your link now.' }); return undefined; }
    if (!name) { setCheck({ state: 'idle', text: 'Use letters, numbers and dashes.' }); return undefined; }
    let alive = true;
    setCheck({ state: 'checking', text: 'Checking…' });
    const timer = setTimeout(async () => {
      try {
        const result = await checkEventLink(preEventId, name);
        if (alive) setCheck(result.ok ? { state: 'ok', text: `ingather.app/${name} is available.` } : { state: 'bad', text: result.problem });
      } catch (error) {
        // The name is checked again when it is saved, so a failed check doesn't block the button.
        if (alive) setCheck({ state: 'idle', text: error.response?.data?.error || "We couldn't check this name. You can still try to save it." });
      }
    }, 350);
    return () => { alive = false; clearTimeout(timer); };
  }, [name, unchanged, info.available, preEventId]);

  const submit = async (event) => {
    event.preventDefault();
    if (saving || !name || unchanged || check.state === 'bad' || check.state === 'checking') return;
    setSaving(true);
    try {
      onSaved(await saveEventLink(preEventId, name));
    } catch (error) {
      setCheck({ state: 'bad', text: error.response?.data?.error || 'Could not save your link. Please try again.' });
      setSaving(false);
      inputRef.current?.focus();
    }
  };

  const Tag = info.available ? 'form' : 'div';
  return (
    <div className="ig-db-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <Tag className="ig-db-dialog ig-pd-modal ig-el" role="dialog" aria-modal="true" aria-labelledby="ig-el-title" {...(info.available ? { onSubmit: submit, noValidate: true } : {})}>
        <div className="ig-pd-modal-head">
          <span>
            <h2 id="ig-el-title">Personalize your link</h2>
            <p>A short name guests can remember and type.</p>
          </span>
          <button type="button" ref={closeRef} className="ig-db-round-btn is-sm" aria-label="Close" onClick={onClose} disabled={saving}>{DashIcon.close}</button>
        </div>

        {info.available ? (
          <>
            <div className="ig-el-field">
              <label htmlFor="ig-el-name">Your link</label>
              <div className={`ig-el-input is-${check.state}`}>
                <span aria-hidden="true">ingather.app/</span>
                <input
                  id="ig-el-name"
                  ref={inputRef}
                  value={name}
                  maxLength={MAX_NAME}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  aria-describedby="ig-el-note"
                  aria-invalid={check.state === 'bad'}
                  disabled={saving}
                  onChange={(event) => setName(tidyLinkName(event.target.value))}
                />
              </div>
              <small id="ig-el-note" className={`ig-el-note is-${check.state}`} role="status">{check.text}</small>
            </div>
            <p className="ig-el-safe"><strong>Your old link keeps working.</strong> Links, flyers and QR passes you already shared are not affected.</p>
            <div className="ig-db-dialog-actions">
              <button type="button" className="ig-db-btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
              <button type="submit" className="ig-db-btn-primary" disabled={saving || !name || unchanged || check.state === 'bad' || check.state === 'checking'}>{saving ? 'Saving…' : 'Save link'}</button>
            </div>
          </>
        ) : (
          <>
            <dl className="ig-el-compare">
              <div><dt>Your link now</dt><dd>{shortUrl(currentUrl)}</dd></div>
              <div><dt>With a paid plan</dt><dd className="is-new">ingather.app/<b>{info.suggestion || 'your-event'}</b></dd></div>
            </dl>
            <p className="ig-el-text">
              {info.canUpgrade && !managing
                ? `Personalized links come with every paid plan. A Single event plan is ${naira(PLAN_PRICES.single)}, one payment.`
                : managing
                  ? "Personalized links come with every paid plan. Plans for this city are bought from your HQ's Plans & billing page."
                  : 'Personalized links come with every paid plan. Your HQ activates plans for this city. Ask your HQ to cover this event.'}
            </p>
            <div className="ig-db-dialog-actions">
              <button type="button" className="ig-db-btn-ghost" onClick={onClose}>{info.canUpgrade && !managing ? 'Not now' : 'Close'}</button>
              {info.canUpgrade && !managing && <button type="button" className="ig-db-btn-primary" onClick={onUpgrade}>Upgrade event</button>}
            </div>
          </>
        )}
      </Tag>
    </div>
  );
}

// refreshKey: change it to ask again whether this page can have a link (for example when it starts selling tickets).
function IgEventLink({ preEventId, currentUrl, refreshKey, onSaved, onUpgrade }) {
  const toast = useToast();
  const [info, setInfo] = useState(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    let alive = true;
    getEventLink(preEventId).then((data) => { if (alive) setInfo(data?.ready ? data : null); }).catch(() => { if (alive) setInfo(null); });
    return () => { alive = false; };
  }, [preEventId, refreshKey]);

  if (!info) return null;
  return (
    <>
      <button type="button" className="ig-st-pill ig-pd-pill" onClick={() => setOpen(true)}><LinkIcon />{info.name ? 'Edit link' : 'Personalize link'}</button>
      {open && (
        <LinkDialog
          preEventId={preEventId}
          info={info}
          currentUrl={currentUrl}
          onClose={close}
          onUpgrade={() => { setOpen(false); onUpgrade(); }}
          onSaved={(saved) => {
            setInfo((prev) => ({ ...prev, name: saved.name }));
            setOpen(false);
            onSaved(saved);
            toast.success('Link saved. Your old link still works.');
          }}
        />
      )}
    </>
  );
}

export default IgEventLink;
