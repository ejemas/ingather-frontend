// Admin Payouts (Dec 2026), owner only. Ingather works out who is owed what. The owner sends the money from
// Nomba, then marks it here. Nothing on this page moves money.
import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { adminData, adminErrorMessage } from '../../api/adminApi';
import { AdminIcon } from './AdminIcons';
import { longDay, naira, readWholeNumber, shortWhen } from '../../utils/ticketFees';

function Copy({ text, label }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="ig-ad-sbtn" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); window.setTimeout(() => setDone(false), 1800); } catch (e) { setDone(false); }
    }}>{done ? 'Copied' : label}</button>
  );
}

function Dialog({ title, children, onClose, busy }) {
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, busy]);
  return (
    <div className="ig-ad-modal-wrap" role="presentation" onClick={() => !busy && onClose()}>
      <div className="ig-ad-modal ig-ad-in-modal" role="dialog" aria-modal="true" aria-labelledby="ig-ad-po-title" onClick={(event) => event.stopPropagation()}>
        <div className="ig-ad-in-modal-head">
          <h2 id="ig-ad-po-title">{title}</h2>
          <button type="button" className="ig-ad-icon-btn" aria-label="Close" onClick={onClose} disabled={busy}><AdminIcon name="close" size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PayDialog({ row, onClose, onDone }) {
  const [charge, setCharge] = useState('');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const amount = readWholeNumber(charge) || 0;
  const send = row.amount - (Number.isNaN(amount) ? 0 : amount);
  const submit = async (event) => {
    event.preventDefault();
    if (Number.isNaN(readWholeNumber(charge))) { setError('Type the charge as a whole number, like 70.'); return; }
    setBusy(true);
    setError('');
    try {
      await adminData.payoutSent({ churchId: row.churchId, amount: row.amount, transferCharge: amount, reference: reference.trim(), accountNumber: row.bank.accountNumber });
      onDone(`${row.organiser} marked as paid. We've emailed them.`);
    } catch (err) {
      setError(adminErrorMessage(err, 'Could not save this payout. Please try again.'));
      setBusy(false);
    }
  };
  return (
    <Dialog title={`Pay ${row.organiser}`} onClose={onClose} busy={busy}>
      <form className="ig-ad-in-form" onSubmit={submit} noValidate>
        <ol className="ig-ad-po-steps">
          <li>
            <strong>Send this from your Nomba account</strong>
            <dl>
              <div><dt>Amount</dt><dd>{naira(send)}</dd><Copy text={String(send)} label="Copy" /></div>
              <div><dt>Account number</dt><dd>{row.bank.accountNumber}</dd><Copy text={row.bank.accountNumber} label="Copy" /></div>
              <div><dt>Bank</dt><dd>{row.bank.bankName}</dd></div>
              <div><dt>Name</dt><dd>{row.bank.accountName}</dd></div>
            </dl>
            <p className="ig-ad-small ig-ad-muted">Check that the name Nomba shows is the same before you send.</p>
          </li>
          <li>
            <strong>Then record it here</strong>
            <div className="ig-ad-in-dates is-two">
              <label className="ig-ad-field">Transfer charge (₦)
                <input className="ig-ad-input" inputMode="numeric" value={charge} onChange={(event) => { setCharge(event.target.value); setError(''); }} placeholder="0" />
              </label>
              <label className="ig-ad-field">Nomba reference
                <input className="ig-ad-input" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={120} placeholder="Optional" />
              </label>
            </div>
            <p className="ig-ad-small ig-ad-muted">The organiser pays the charge, so it comes off the amount above.</p>
          </li>
        </ol>
        {error ? <p className="ig-ad-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
        <div className="ig-ad-modal-actions">
          <button type="button" className="ig-ad-btn-2" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="ig-ad-btn" disabled={busy}>{busy ? 'Saving…' : `I've sent ${naira(send)}`}</button>
        </div>
      </form>
    </Dialog>
  );
}

function ConfirmDialog({ title, text, action, onClose, onConfirm, withReference }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');
  const go = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try { await onConfirm(reference.trim()); } catch (err) { setError(adminErrorMessage(err)); setBusy(false); }
  };
  return (
    <Dialog title={title} onClose={onClose} busy={busy}>
      <form className="ig-ad-in-form" onSubmit={go}>
        <p>{text}</p>
        {withReference ? <label className="ig-ad-field">Nomba reference<input className="ig-ad-input" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={120} placeholder="Optional" /></label> : null}
        {error ? <p className="ig-ad-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
        <div className="ig-ad-modal-actions">
          <button type="button" className="ig-ad-btn-2" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="ig-ad-btn" disabled={busy}>{busy ? 'Saving…' : action}</button>
        </div>
      </form>
    </Dialog>
  );
}

const eventWords = (events) => events.map((event) => `${event.title}: ${event.amount < 0 ? '-' : ''}${naira(Math.abs(event.amount))}${event.final ? ' (final)' : ''}`).join(', ');

export default function AdminPayouts() {
  const { reloadCounts } = useOutletContext() || {};
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [paying, setPaying] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try { setData((await adminData.payouts()).data); } catch (err) {
      if (err?.response?.status !== 401) setError(adminErrorMessage(err, 'Could not load payouts. Please try again.'));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const done = (message) => {
    setPaying(null);
    setConfirm(null);
    setNote(message);
    load();
    reloadCounts?.();
  };

  const head = (
    <div className="ig-ad-pagehead"><div className="ig-ad-pagehead-text">
      <h1>Payouts</h1>
      <p>What to send organisers for their ticket sales. You send it from Nomba, then mark it here.</p>
    </div></div>
  );
  if (error) return <>{head}<div className="ig-ad-notice is-red" role="alert"><AdminIcon name="warn" size={16} /><span>{error} <button type="button" className="ig-ad-link ig-ad-link-orange" onClick={load}>Try again</button></span></div></>;
  if (!data) return <>{head}<span className="ig-ad-skel" style={{ display: 'block', height: 260 }} /></>;
  if (!data.ready) return <>{head}<section className="ig-ad-panel"><p className="ig-ad-empty">Ticket sales are not switched on yet. Run the ticket sales SQL file in Supabase first.</p></section></>;

  const lastSunday = new Date(new Date(data.salesBefore).getTime() - 3600000);
  const stat = (label, value, sub, tone = '') => <div className={`ig-ad-po-stat ${tone}`}><span>{label}</span><strong>{value}</strong><span>{sub}</span></div>;
  const table = (rows, action) => (
    <div className="ig-ad-po-list">
      {rows.map((row) => (
        <div key={row.churchId} className="ig-ad-po-row">
          <span className="ig-ad-po-who"><strong>{row.organiser}</strong><span>{eventWords(row.events)}</span></span>
          <span className="ig-ad-po-bank">
            {row.bank ? <><span>{row.bank.bankName}, {row.bank.accountNumber}</span><span>{row.bank.accountName}{row.bank.confirmed ? '' : ' (typed by the organiser)'}</span></> : <span className="ig-ad-po-warn">No bank account yet</span>}
            {row.bank?.firstPayout ? <span className="ig-ad-po-warn">First payout to them. Call {row.phone || 'them'} to confirm the account before you pay.</span> : null}
            {row.bank?.changeWaiting ? <span className="ig-ad-po-warn">They asked to change this account. Pay this one until you approve the new one.</span> : null}
          </span>
          <strong className="ig-ad-po-amount">{naira(row.amount)}</strong>
          {action ? <span className="ig-ad-po-do">{action(row)}</span> : null}
        </div>
      ))}
    </div>
  );

  return (
    <>
      {head}
      {note ? <div className="ig-ad-notice is-green" role="status"><AdminIcon name="check" size={16} /><span>{note}</span></div> : null}
      <div className="ig-ad-po-stats">
        {stat('To pay now', naira(data.toPayTotal), data.toPay.length === 1 ? '1 organiser' : `${data.toPay.length} organisers`)}
        {stat('Refunds to send', naira(data.refundsTotal), data.refunds.length === 1 ? '1 buyer' : `${data.refunds.length} buyers`)}
        {stat('Held for organisers', naira(data.held), 'Keep this in Nomba', 'is-peach')}
        {stat('Ingather fees', naira(data.fees), "Before Nomba's charges", 'is-green')}
      </div>

      {data.bankChanges.length ? (
        <section className="ig-ad-panel ig-ad-po" aria-labelledby="ig-ad-po-bank">
          <h2 id="ig-ad-po-bank">Bank account changes to confirm</h2>
          <p className="ig-ad-muted ig-ad-small">Call the number saved with their first account. You can approve after 3 working days. Decline if you can't confirm it.</p>
          <div className="ig-ad-po-list">
            {data.bankChanges.map((change) => (
              <div key={change.id} className="ig-ad-po-row is-change">
                <span className="ig-ad-po-who"><strong>{change.organiser}</strong><span>{change.phone ? <>Call <a href={`tel:${change.phone}`}>{change.phone}</a></> : 'No phone number saved'}</span><span>{change.email}</span><span>Asked {shortWhen(change.askedAt)}</span></span>
                <span className="ig-ad-po-bank">
                  <span>New: {change.to.bankName}, {change.to.accountNumber}</span>
                  <span>{change.to.accountName}{change.to.confirmed ? ' (name confirmed by the bank)' : ' (typed by the organiser)'}</span>
                  <span>Now: {change.from.bankName}, {change.from.accountNumber}, {change.from.accountName}</span>
                </span>
                <span className="ig-ad-po-do">
                  {change.canApprove ? null : <span className="ig-ad-muted ig-ad-small">Can approve from {shortWhen(change.readyAt)}</span>}
                  <button type="button" className="ig-ad-btn-2" onClick={() => { setNote(''); setConfirm({
                    title: 'Decline this change?', text: `${change.organiser} keeps ${change.from.bankName}, ending ${change.from.accountNumber.slice(-4)}. We'll email them.`, action: 'Decline',
                    run: async () => { await adminData.bankChange(change.id, false); done(`Declined. ${change.organiser} keeps their current account.`); }
                  }); }}>Decline</button>
                  <button type="button" className="ig-ad-btn" disabled={!change.canApprove} onClick={() => { setNote(''); setConfirm({
                    title: 'Approve this account?', text: `Only approve if you called ${change.organiser} and they confirmed it was them. Their ticket money will go to ${change.to.bankName}, ${change.to.accountNumber}, ${change.to.accountName}.`, action: 'I called, approve it',
                    run: async () => { await adminData.bankChange(change.id, true); done(`Approved. ${change.organiser} is now paid into the new account.`); }
                  }); }}>Approve</button>
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="ig-ad-panel ig-ad-po" aria-labelledby="ig-ad-po-now">
        <h2 id="ig-ad-po-now">To pay now</h2>
        <p className="ig-ad-muted ig-ad-small">Tickets sold up to {longDay(lastSunday)}, 11:59 PM: 80% now, and the last 20% once an event is over.</p>
        {data.toPay.length ? table(data.toPay, (row) => <button type="button" className="ig-ad-btn" disabled={!row.bank} onClick={() => { setNote(''); setPaying(row); }}>Pay</button>) : <p className="ig-ad-empty">Nobody to pay right now.</p>}
      </section>

      <section className="ig-ad-panel ig-ad-po" aria-labelledby="ig-ad-po-refunds">
        <h2 id="ig-ad-po-refunds">Refunds to send</h2>
        <p className="ig-ad-muted ig-ad-small">Find each payment in Nomba by its order number and refund the amount shown. Buyers are told it takes about 7 days.</p>
        {data.refunds.length ? (
          <div className="ig-ad-po-list">
            {data.refunds.map((refund) => (
              <div key={refund.id} className="ig-ad-po-row">
                <span className="ig-ad-po-who"><strong>{refund.buyerName}</strong><span>{refund.buyerEmail}</span></span>
                <span className="ig-ad-po-bank">
                  <span>{refund.eventTitle}, {refund.organiser}</span>
                  <span>{refund.reference}, paid {naira(refund.orderTotal)} on {shortWhen(refund.paidAt)}</span>
                  {refund.nombaTransactionId ? <span>Nomba: {refund.nombaTransactionId}</span> : null}
                  <span className={new Date(refund.dueBy).getTime() < Date.now() ? 'ig-ad-po-warn' : ''}>Send by {longDay(refund.dueBy)}</span>
                  {refund.reason === 'sold_out' ? <span className="ig-ad-po-warn">Paid after the tickets sold out, so all of it goes back.</span> : null}
                </span>
                <strong className="ig-ad-po-amount">{naira(refund.amount)}</strong>
                <span className="ig-ad-po-do">
                  <Copy text={refund.reference} label="Copy order" />
                  <button type="button" className="ig-ad-btn-2" onClick={() => { setNote(''); setConfirm({
                    title: `Refund sent to ${refund.buyerName}?`, text: `Only confirm after you've sent ${naira(refund.amount)} from Nomba. We'll email ${refund.buyerEmail}.`, action: "I've sent it", withReference: true,
                    run: async (reference) => { await adminData.refundSent(refund.id, reference); done(`Refund to ${refund.buyerName} marked as sent.`); }
                  }); }}>Mark as sent</button>
                </span>
              </div>
            ))}
          </div>
        ) : <p className="ig-ad-empty">No refunds waiting.</p>}
      </section>

      <section className="ig-ad-panel ig-ad-po" aria-labelledby="ig-ad-po-next">
        <h2 id="ig-ad-po-next">Coming up on {longDay(data.payday)}</h2>
        <p className="ig-ad-muted ig-ad-small">So far this week, and anything still unpaid above. It keeps changing until Sunday night.</p>
        {data.next.length ? table(data.next) : <p className="ig-ad-empty">No ticket sales yet this week.</p>}
      </section>

      {data.recent.length ? (
        <section className="ig-ad-panel ig-ad-po" aria-labelledby="ig-ad-po-recent">
          <h2 id="ig-ad-po-recent">Recently paid</h2>
          <div className="ig-ad-po-list">
            {data.recent.map((payout) => (
              <div key={payout.id} className="ig-ad-po-row">
                <span className="ig-ad-po-who"><strong>{payout.organiser}</strong><span>{shortWhen(payout.sentAt)}{payout.sentBy ? `, by ${payout.sentBy}` : ''}</span></span>
                <span className="ig-ad-po-bank"><span>{payout.bankName}, ending {payout.accountEnding}</span>{payout.reference ? <span>{payout.reference}</span> : null}</span>
                <strong className="ig-ad-po-amount">{naira(payout.amount - payout.transferCharge)}</strong>
                <span className="ig-ad-po-do">
                  <button type="button" className="ig-ad-btn-2" onClick={() => { setNote(''); setConfirm({
                    title: 'Undo this payout?', text: `Only do this if you marked ${payout.organiser} by mistake and no money was sent. It goes back on the list to pay.`, action: 'Undo payout',
                    run: async () => { await adminData.payoutUndo(payout.id); done(`${payout.organiser} is back on the list.`); }
                  }); }}>Undo</button>
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {paying ? <PayDialog row={paying} onClose={() => setPaying(null)} onDone={done} /> : null}
      {confirm ? <ConfirmDialog {...confirm} onClose={() => setConfirm(null)} onConfirm={confirm.run} /> : null}
    </>
  );
}
