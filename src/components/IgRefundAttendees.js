// Refund attendees (Dec 2026). One careful flow instead of a refund link on every order: choose everyone or
// particular people, check the total, then type REFUND.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DashIcon } from './IgDashShell';
import { getRefundableTickets, refundTickets } from '../api/ticketService';
import { naira } from '../utils/ticketFees';
import '../styles/IgTickets.css';

const SHOW = 60;
const plural = (count, one, many) => `${count.toLocaleString()} ${count === 1 ? one : many}`;

function IgRefundAttendees({ preEventId, feePayer, onClose, onDone }) {
  const [data, setData] = useState(null);
  const [step, setStep] = useState('choose'); // choose | review
  const [mode, setMode] = useState(''); // everyone | some
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState(() => new Set());
  const [shown, setShown] = useState(SHOW);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const headingRef = useRef(null);

  const load = useCallback(async () => {
    try {
      setData(await getRefundableTickets(preEventId));
    } catch (err) {
      setError(err.response?.data?.error || 'The attendee list did not load. Close this and try again.');
    }
  }, [preEventId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape' && !busyRef.current) closeRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { headingRef.current?.focus(); }, [step]);

  const tickets = useMemo(() => data?.tickets || [], [data]);
  const matches = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return tickets;
    return tickets.filter((ticket) => {
      const text = `${ticket.guestName} ${ticket.buyerName} ${ticket.buyerEmail} ${ticket.reference} ${ticket.tierName}`.toLowerCase();
      return words.every((part) => text.includes(part));
    });
  }, [tickets, search]);
  const picked = mode === 'everyone' ? tickets : tickets.filter((ticket) => chosen.has(ticket.id));
  const amount = picked.reduce((sum, ticket) => sum + ticket.price, 0);
  const buyers = new Set(picked.map((ticket) => ticket.reference)).size;
  const tooMuch = data && amount > data.held;
  const everyoneTotal = tickets.reduce((sum, ticket) => sum + ticket.price, 0);

  const toggle = (id) => setChosen((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const submit = async (event) => {
    event.preventDefault();
    if (step === 'choose') {
      if (picked.length > 0 && !tooMuch) { setError(''); setWord(''); setStep('review'); }
      return;
    }
    if (word.trim().toUpperCase() !== 'REFUND') { setError('Type REFUND to confirm.'); return; }
    setBusy(true);
    setError('');
    try {
      onDone(await refundTickets(preEventId, {
        ...(mode === 'everyone' ? { everyone: true } : { ticketIds: picked.map((ticket) => ticket.id) }),
        amount,
        confirm: word
      }));
    } catch (err) {
      setBusy(false);
      setError(err.response?.data?.error || 'Could not refund these attendees. Please try again.');
      if (err.response?.data?.code === 'CHANGED') { setStep('choose'); setChosen(new Set()); load(); }
    }
  };

  const option = (value, title, text) => (
    <button type="button" role="radio" aria-checked={mode === value} className={`ig-tk-option${mode === value ? ' is-on' : ''}`} onClick={() => { setMode(value); setError(''); }}>
      <span className="ig-tk-dot" aria-hidden="true" />
      <span><strong>{title}</strong><span>{text}</span></span>
    </button>
  );

  let body;
  if (!data) {
    body = error ? null : <p className="ig-tk-note" role="status">Loading attendees…</p>;
  } else if (tickets.length === 0) {
    body = <p className="ig-tk-note">There is nobody to refund. {data.checkedIn > 0 ? 'People who have checked in can\'t be refunded.' : 'Nobody has a paid ticket right now.'}</p>;
  } else if (step === 'choose') {
    body = (
      <>
        <div className="ig-tk-payer" role="radiogroup" aria-label="Who to refund">
          {option('everyone', 'Everyone', `All ${plural(tickets.length, 'paid ticket', 'paid tickets')}, ${naira(everyoneTotal)}. Use this if the event is cancelled. Ticket sales pause too.`)}
          {option('some', 'Choose people', 'Search for names and tick who to refund.')}
        </div>
        {mode === 'some' && (
          <>
            <label className="ig-ae-search ig-tk-search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setShown(SHOW); }} placeholder="Search name, email or order number" aria-label="Search attendees" />
            </label>
            {matches.length === 0 ? <p className="ig-tk-note">Nobody matches "{search}".</p> : (
              <ul className="ig-tk-checks is-list">
                {matches.slice(0, shown).map((ticket) => (
                  <li key={ticket.id}>
                    <label>
                      <input type="checkbox" checked={chosen.has(ticket.id)} onChange={() => toggle(ticket.id)} />
                      <span>{ticket.guestName}<span>{ticket.tierName}{ticket.buyerName !== ticket.guestName ? `, bought by ${ticket.buyerName}` : `, ${ticket.buyerEmail}`}</span></span>
                      <b>{naira(ticket.price)}</b>
                    </label>
                  </li>
                ))}
                {matches.length > shown && <li><button type="button" className="ig-tk-refund" onClick={() => setShown((count) => count + SHOW)}>Show more ({(matches.length - shown).toLocaleString()} left)</button></li>}
              </ul>
            )}
          </>
        )}
        {data.checkedIn > 0 && <span className="ig-pd-hint">{plural(data.checkedIn, 'person has', 'people have')} checked in and can't be refunded.</span>}
        {tooMuch && (
          <p className="ig-tk-note is-warn" role="alert">
            These refunds come to {naira(amount)}, but we only hold {naira(data.held)} for this event because {naira(data.paid)} has been paid to you. <Link to="/help">Message us from Help</Link> and we'll sort it out with you.
          </p>
        )}
      </>
    );
  } else {
    body = (
      <>
        <dl className="ig-tk-review">
          <div><dt>Tickets</dt><dd>{mode === 'everyone' ? `Everyone, ${picked.length.toLocaleString()}` : picked.length.toLocaleString()}</dd></div>
          <div><dt>Buyers we'll email</dt><dd>{buyers.toLocaleString()}</dd></div>
          <div className="is-total"><dt>Total refund</dt><dd>{naira(amount)}</dd></div>
        </dl>
        {mode === 'some' && <p className="ig-tk-note">{picked.slice(0, 5).map((ticket) => ticket.guestName).join(', ')}{picked.length > 5 ? ` and ${(picked.length - 5).toLocaleString()} more` : ''}</p>}
        <ul className="ig-tk-facts">
          <li>Their QR tickets stop working straight away. This can't be undone.</li>
          <li>Buyers get their money in about 7 days.</li>
          <li>It comes out of your ticket money. {feePayer === 'guest' ? 'The ticket fee is not refunded.' : 'You still pay the ticket fee.'}</li>
          {mode === 'everyone' && <li>Ticket sales pause, so nobody new can buy.</li>}
        </ul>
        <div className="ig-st-field">
          <label htmlFor="ig-tk-word">Type REFUND to confirm</label>
          <input id="ig-tk-word" value={word} onChange={(event) => { setWord(event.target.value); setError(''); }} autoComplete="off" autoCapitalize="characters" spellCheck={false} disabled={busy} />
        </div>
      </>
    );
  }

  return (
    <div className="ig-db-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <form className="ig-db-dialog ig-pd-modal ig-tk-refunds" role="dialog" aria-modal="true" aria-labelledby="ig-tk-refund-title" onSubmit={submit} noValidate>
        <div className="ig-pd-modal-head">
          <span>
            <h2 id="ig-tk-refund-title" tabIndex={-1} ref={headingRef}>{step === 'choose' ? 'Refund attendees' : 'Check before you refund'}</h2>
            <p>{step === 'choose' ? 'Refunds take about 7 days to reach the buyer.' : 'Make sure this is right.'}</p>
          </span>
          <button type="button" className="ig-db-round-btn is-sm" aria-label="Close" onClick={onClose} disabled={busy}>{DashIcon.close}</button>
        </div>
        {body}
        {error && <span className="ig-st-error" role="alert">{error}</span>}
        <div className="ig-db-dialog-actions">
          {step === 'choose'
            ? <button type="button" className="ig-db-btn-ghost" onClick={onClose}>Cancel</button>
            : <button type="button" className="ig-db-btn-ghost" onClick={() => { setStep('choose'); setError(''); }} disabled={busy}>Back</button>}
          {step === 'choose'
            ? <button type="submit" className="ig-db-btn-ink" disabled={!data || picked.length === 0 || tooMuch}>{picked.length === 0 ? 'Continue' : `Continue with ${plural(picked.length, 'ticket', 'tickets')}`}</button>
            : <button type="submit" className="ig-db-btn-danger" disabled={busy || word.trim().toUpperCase() !== 'REFUND'}>{busy ? 'Refunding…' : `Refund ${naira(amount)}`}</button>}
        </div>
      </form>
    </div>
  );
}

export default IgRefundAttendees;
