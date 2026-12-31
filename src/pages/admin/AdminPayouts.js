// Admin Payouts (Dec 2026), owner only. Ingather works out who is owed what. The owner sends the money from
// Nomba, then marks it here. Nothing on this page moves money.
import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { adminData, adminErrorMessage } from '../../api/adminApi';
import { AdminIcon } from './AdminIcons';
import { ErrorNote, ExportButton, ListFoot, PageHead, SearchBox, Table, Tabs, Two, shortDate, usePagedList, useSearch } from './AdminShared';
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

// The sum behind one payout, line by line.
function Working({ row }) {
  const { sums } = row;
  const manyEvents = new Set(row.lines.map((line) => line.event)).size > 1;
  const minus = (value) => `−${naira(value)}`;
  const line = (label, value, total) => <div key={label} className={total ? 'is-total' : undefined}><dt>{label}</dt><dd>{value}</dd></div>;
  return (
    <dl className="ig-ad-mo-sum">
      {row.lines.map((item) => line(`${item.count} ${item.type} at ${naira(item.each)}${manyEvents ? `, ${item.event}` : ''}`, naira(item.total)))}
      {line('Guests paid', naira(sums.guestsPaid), true)}
      {line('Our fee', minus(sums.fees))}
      {sums.refunds ? line('Refunds', minus(sums.refunds)) : null}
      {line('Their money', naira(sums.theirs), true)}
      {sums.kept ? line('Kept until the event ends', minus(sums.kept)) : null}
      {sums.paid ? line('Already paid', minus(sums.paid)) : null}
      {line('Pay now', naira(row.amount), true)}
    </dl>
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
            <strong>Check how we got here</strong>
            <Working row={row} />
          </li>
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

const TAB_KEYS = ['pay', 'refunds', 'reminders'];

// Refunds already sent, with search.
function SentRefunds({ version }) {
  const { query, setQuery, search } = useSearch();
  const list = usePagedList((page) => adminData.refunds({ q: search || undefined, page }), 'refunds', `${search}|${version}`, 'Could not load refunds. Please try again.');
  return (
    <section className="ig-ad-panel ig-ad-wl" aria-labelledby="ig-ad-po-sent">
      <div className="ig-ad-panel-head"><span><h2 id="ig-ad-po-sent">Refunded</h2><small>Everyone you have already sent money back to</small></span></div>
      <SearchBox value={query} onChange={setQuery} placeholder="Search buyer, email, event or order number" />
      {list.error ? <ErrorNote text={list.error} onRetry={list.reload} /> : null}
      {list.items.length ? (
        <Table label="Refunds sent" cols={[['Buyer', { width: '23%' }], ['Event', { width: '24%' }], ['Order'], ['Why'], ['Sent'], ['Amount', { num: true }]]}
          rows={list.items.map((item) => ({ key: item.id, cells: [<Two key="b" top={item.buyerName} sub={item.buyerEmail} />, <Two key="e" top={item.eventTitle} sub={item.organiser} />, item.reference, item.why,
            <Two key="s" top={shortDate(item.sentAt)} sub={[item.sentBy ? `by ${item.sentBy}` : '', item.sentReference].filter(Boolean).join(', ')} />, naira(item.amount)] }))}
          foot={[search ? 'Total for this search' : 'Total refunded', '', '', '', '', naira(list.data?.amount)]} />
      ) : list.loading ? <span className="ig-ad-skel" style={{ display: 'block', height: 140 }} />
        : list.error ? null : <p className="ig-ad-empty">{search ? `No refund matches “${search}”.` : 'No refunds sent yet.'}</p>}
      <ListFoot shown={list.items.length} total={list.data?.total || 0} word="refunds" loading={list.loading} onMore={list.more} />
    </section>
  );
}

const REMINDERS = [
  ['coming', 'Money coming on Monday', 'Friday, 10:00 AM. Shows the organiser how much to expect and which account it goes to.'],
  ['no_bank', 'Bank account missing', "Friday, 10:00 AM. Asks them to add an account before Sunday so they don't miss Monday."],
  ['event_close', 'Event is close', '3 days before the event, 10:00 AM. Tells them which Monday the last 20% will be paid.'],
  ['owner', 'Reminder to owners', 'Monday, 8:00 AM. Who to pay, how much each, and any refunds waiting. Every owner gets it.']
];

function Reminders() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    setError('');
    try { setData((await adminData.reminders()).data); } catch (err) { if (err?.response?.status !== 401) setError(adminErrorMessage(err, 'Could not load reminders. Please try again.')); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const flip = async (kind) => {
    setBusy(kind);
    setNote(null);
    try { const { data: res } = await adminData.reminderSetting(kind, !data.settings[kind]); setData((now) => ({ ...now, settings: res.settings })); }
    catch (err) { setNote({ bad: true, text: adminErrorMessage(err) }); } finally { setBusy(''); }
  };
  const send = async (item) => {
    setBusy(`send-${item.churchId}`);
    setNote(null);
    try { await adminData.reminderSend(item.churchId); setNote({ text: `Reminder sent to ${item.organiser}. They won't get it again for this payout.` }); await load(); }
    catch (err) { setNote({ bad: true, text: adminErrorMessage(err) }); await load(); } finally { setBusy(''); }
  };
  if (error) return <ErrorNote text={error} onRetry={load} />;
  if (!data) return <span className="ig-ad-skel" style={{ display: 'block', height: 320 }} />;
  if (!data.ready) return null;
  const monday = longDay(data.payday);
  return (
    <>
      {note ? (note.bad ? <ErrorNote text={note.text} /> : <div className="ig-ad-notice is-green" role="status"><AdminIcon name="check" size={16} /><span>{note.text}</span></div>) : null}
      <section className="ig-ad-panel gap-10" aria-labelledby="ig-ad-po-auto">
        <div className="ig-ad-panel-head"><span><h2 id="ig-ad-po-auto">Automatic reminders</h2><small>They go out by email on their own. Turn any of them off here.</small></span></div>
        <div className="ig-ad-mo-switches">
          {REMINDERS.map(([kind, title, text]) => (
            <div key={kind}>
              <span><strong id={`ig-ad-sw-${kind}`}>{title}</strong><span>{text}</span></span>
              <button type="button" role="switch" className="ig-ad-mo-switch" aria-checked={data.settings[kind]} aria-labelledby={`ig-ad-sw-${kind}`} disabled={busy === kind} onClick={() => flip(kind)}><span /></button>
            </div>
          ))}
        </div>
      </section>
      <section className="ig-ad-panel" aria-labelledby="ig-ad-po-out">
        <div className="ig-ad-panel-head"><span><h2 id="ig-ad-po-out">{data.sendPassed ? `For the payout on ${monday}` : `Going out ${longDay(data.sendAt)}`}</h2>
          <small>{data.sendPassed ? '' : `For the payout on ${monday}. `}Amounts are sales so far and can change until Sunday night.</small></span></div>
        {data.list.length ? (
          <Table label="Payout reminders" cols={[['Organiser', { width: '24%' }], ['Event', { width: '26%' }], ['So far', { num: true }], ['Email they get'], ['', {}]]}
            rows={data.list.map((item) => ({ key: item.churchId, cells: [<Two key="o" top={item.organiser} />,
              item.events.length === 1 ? <Two key="e" top={item.events[0].title} sub={longDay(item.events[0].date)} /> : `${item.events.length} events`, naira(item.amount),
              item.kind === 'no_bank' ? <span key="k" className="ig-ad-po-warn">Bank account missing</span> : 'Money coming on Monday',
              item.status === 'sent' ? <span key="s" className="ig-ad-muted ig-ad-small">Sent {shortWhen(item.sentAt)}</span>
                : <button key="s" type="button" className="ig-ad-sbtn" disabled={Boolean(busy) || item.status === 'sending'} onClick={() => send(item)} aria-label={`Send ${item.organiser} their reminder now`}>{busy === `send-${item.churchId}` ? 'Sending…' : 'Send now'}</button>] }))}
            foot={['Total', '', naira(data.total), '', '']} />
        ) : <p className="ig-ad-empty">No organiser has money coming on {monday} yet.</p>}
      </section>
    </>
  );
}

export default function AdminPayouts() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TAB_KEYS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'pay';
  const [version, setVersion] = useState(0);
  const [exportError, setExportError] = useState('');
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
    setVersion((now) => now + 1);
    load();
    reloadCounts?.();
  };

  const head = (
    <PageHead title="Payouts" text={{ pay: 'What to send each organiser. You send it from Nomba, then mark it here.', refunds: 'Every ticket refund, waiting and sent.', reminders: 'Emails that tell organisers their money is coming.' }[tab]}>
      {tab === 'pay' ? <ExportButton key="p" run={adminData.payoutsExport} name="payouts" onError={setExportError} /> : null}
      {tab === 'refunds' ? <ExportButton key="r" run={adminData.refundsExport} name="refunds" onError={setExportError} /> : null}
    </PageHead>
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
      <Tabs label="Payouts" value={tab} onPick={(key) => { setNote(''); setSearchParams(key === 'pay' ? {} : { tab: key }, { replace: true }); }}
        tabs={[['pay', 'To pay', data.toPay.length], ['refunds', 'Refunds', data.refunds.length], ['reminders', 'Reminders']]} />
      {exportError ? <ErrorNote text={exportError} /> : null}
      {note ? <div className="ig-ad-notice is-green" role="status"><AdminIcon name="check" size={16} /><span>{note}</span></div> : null}
      {tab === 'reminders' ? <Reminders /> : null}

      {tab === 'pay' ? (
      <>
      <div className="ig-ad-po-stats">
        {stat('To pay now', naira(data.toPayTotal), data.toPay.length === 1 ? '1 organiser' : `${data.toPay.length} organisers`)}
        {stat('Held for organisers', naira(data.held), 'Keep this in Nomba', 'is-peach')}
        {stat('Paid to organisers', naira(data.paidTotal), data.paidCount === 1 ? '1 payout so far' : `${data.paidCount} payouts so far`)}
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
        <p className="ig-ad-muted ig-ad-small">Tickets sold up to {longDay(lastSunday)}, 11:59 PM. You pay 80% now, and the last 20% once an event is over.</p>
        {data.toPay.length ? (
          <>
            <Table wide label="To pay now" cols={[['Organiser', { width: '23%' }], ['Guests paid', { num: true }], ['Our fee', { num: true }], ['Refunds', { num: true }], ['Their money', { num: true }], ['Already paid', { num: true }], ['Keep for now', { num: true }], ['Pay now', { num: true }], ['', {}]]}
              rows={data.toPay.map((row) => ({ key: row.churchId, cells: [
                <span key="o" className="ig-ad-tb-two"><strong>{row.organiser}</strong>
                  <span>{row.events.map((event) => `${event.title}${event.final ? ' (final)' : ''}`).join(', ')}</span>
                  {row.bank ? <span>{row.bank.bankName}, {row.bank.accountNumber}{row.bank.confirmed ? '' : ' (name typed by the organiser)'}</span> : <span className="is-warn">No bank account yet</span>}
                  {row.bank?.firstPayout ? <span className="is-warn">First payout. Call {row.phone || 'them'} before you pay.</span> : null}
                  {row.bank?.changeWaiting ? <span className="is-warn">They asked to change this account. Pay this one until you approve the new one.</span> : null}
                </span>,
                naira(row.sums.guestsPaid), naira(row.sums.fees), naira(row.sums.refunds), naira(row.sums.theirs), naira(row.sums.paid), naira(row.sums.kept),
                <strong key="n" className="ig-ad-po-amount">{naira(row.amount)}</strong>,
                <button key="p" type="button" className="ig-ad-btn ig-ad-mo-pay" disabled={!row.bank} onClick={() => { setNote(''); setPaying(row); }} aria-label={`Pay ${row.organiser}`}>Pay</button>] }))}
              foot={['Total', ...['guestsPaid', 'fees', 'refunds', 'theirs', 'paid', 'kept'].map((key) => naira(data.toPay.reduce((sum, row) => sum + row.sums[key], 0))), naira(data.toPayTotal), '']} />
            <p className="ig-ad-hint">Their money is what guests paid, less our fee and refunds. Pay now is 80% of that (all of it once the event is over), less what you already paid.</p>
          </>
        ) : <p className="ig-ad-empty">Nobody to pay right now.</p>}
        {data.onHold.length ? (
          <div className="ig-ad-notice is-peach"><AdminIcon name="lock" size={16} /><span>Held because they are suspended: {data.onHold.map((row) => `${row.organiser}, ${naira(row.amount)}`).join('; ')}.</span></div>
        ) : null}
      </section>

      <section className="ig-ad-panel ig-ad-po" aria-labelledby="ig-ad-po-next">
        <h2 id="ig-ad-po-next">Coming up on {longDay(data.payday)}</h2>
        <p className="ig-ad-muted ig-ad-small">So far this week, and anything still unpaid above. It keeps changing until Sunday night.</p>
        {data.next.length ? table(data.next) : <p className="ig-ad-empty">No ticket sales yet this week.</p>}
      </section>

      {data.recent.length ? (
        <section className="ig-ad-panel ig-ad-po" aria-labelledby="ig-ad-po-recent">
          <h2 id="ig-ad-po-recent">Paid to organisers</h2>
          <p className="ig-ad-muted ig-ad-small">The last 20 payouts you marked as sent. Export CSV has all of them.</p>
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

      </>
      ) : null}

      {tab === 'refunds' ? (
      <>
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

      <SentRefunds version={version} />
      </>
      ) : null}

      {paying ? <PayDialog row={paying} onClose={() => setPaying(null)} onDone={done} /> : null}
      {confirm ? <ConfirmDialog {...confirm} onClose={() => setConfirm(null)} onConfirm={confirm.run} /> : null}
    </>
  );
}
