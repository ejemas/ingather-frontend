// Admin Payments (Jan 2027), owners only: everyone who paid for a plan, and plans given for free.
import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { adminData, adminErrorMessage } from '../../api/adminApi';
import { AdminIcon } from './AdminIcons';
import AdminGivePlan from './AdminGivePlan';
import { DoneNote, ErrorNote, ExportButton, ListFoot, PageHead, Rows, SearchBox, Sheet, Stat, Table, Tabs, Two, dayWord, shortDate, usePagedList, useSearch } from './AdminShared';
import { naira, shortWhen } from '../../utils/ticketFees';

const STATE = { paid: ['Paid', 'is-green'], waiting: ['Waiting', 'is-orange'], failed: ['Not paid', 'is-grey'], free: ['Free from you', 'is-blue'] };
const RANGES = [['30d', 'Last 30 days'], ['90d', 'Last 90 days'], ['all', 'All time']];
const Pill = ({ state }) => <span className={`ig-ad-pill ${STATE[state][1]}`}>{STATE[state][0]}</span>;

const covers = (item) => {
  if (item.eventTitle) return item.eventTitle;
  if (item.cities) return `${item.cities} ${item.cities === 1 ? 'city' : 'cities'}`;
  if (item.periodEnd) return `Every event until ${shortDate(item.periodEnd)}`;
  return item.plan === 'recurring' || item.plan === 'hq_monthly' ? 'Every event, for 1 month' : 'Event was deleted';
};

function PaymentSheet({ start, onClose, onChanged, onGive }) {
  const [item, setItem] = useState(start);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const check = async () => {
    setBusy(true);
    setNote(null);
    try {
      const { data } = await adminData.paymentCheck(item.id);
      setItem(data.payment);
      setNote(data.payment.state === 'paid'
        ? { good: true, text: 'Nomba says it is paid. Their plan is on now and the receipt has been emailed.' }
        : { text: 'Checked just now. Nomba has no full payment for this yet.' });
      onChanged();
    } catch (err) {
      setNote({ bad: true, text: adminErrorMessage(err, 'Could not check this payment. Please try again.') });
    } finally {
      setBusy(false);
    }
  };
  const open = item.state === 'waiting' || item.state === 'failed';
  return (
    <Sheet title={item.organiser} sub={item.email} onClose={onClose} foot={open ? (
      <>
        <button type="button" className="ig-ad-btn" onClick={check} disabled={busy}>{busy ? 'Checking…' : 'Check with Nomba now'}</button>
        <button type="button" className="ig-ad-btn-2" onClick={() => onGive(item)}>Give this plan for free</button>
      </>
    ) : null}>
      <div className="ig-ad-mo-top"><strong>{naira(item.amount)}</strong><Pill state={item.state} /></div>
      {note ? <div className={`ig-ad-notice ${note.good ? 'is-green' : note.bad ? 'is-red' : ''}`} role="status"><AdminIcon name={note.good ? 'check' : 'warn'} size={16} /><span>{note.text}</span></div>
        : open ? <div className="ig-ad-notice is-peach"><AdminIcon name="clock" size={16} /><span>{item.state === 'waiting' ? 'Nomba has not told us this was paid. If they say they paid, check again here first.' : 'This was not paid. If they say they paid, check with Nomba first.'}</span></div> : null}
      <Rows rows={[
        ['Plan', item.planLabel],
        ['Covers', covers(item)],
        [item.state === 'free' ? 'Given' : 'Started', shortWhen(item.createdAt)],
        ['Paid', item.paidAt ? shortWhen(item.paidAt) : ''],
        ['Plan ends', item.periodEnd ? shortDate(item.periodEnd) : ''],
        ['Last checked with Nomba', open ? shortWhen(item.lastCheckedAt) || 'Not yet' : ''],
        ['Our payment number', item.reference],
        ['Nomba number', item.state === 'free' ? '' : item.nombaTransaction || 'None yet'],
        ['Why', item.note]
      ]} />
      {open ? <p className="ig-ad-hint">You can't mark a payment as paid by hand. If they paid another way, give them the plan for free and write why.</p> : null}
    </Sheet>
  );
}

export default function AdminPayments() {
  const { reloadCounts } = useOutletContext() || {};
  const { query, setQuery, search } = useSearch();
  const [tab, setTab] = useState('all');
  const [range, setRange] = useState('30d');
  const [open, setOpen] = useState(null);
  const [giving, setGiving] = useState(null);
  const [note, setNote] = useState('');
  const [exportError, setExportError] = useState('');
  const params = { tab, range, q: search || undefined };
  const list = usePagedList((page) => adminData.payments({ ...params, page }), 'payments', `${tab}|${range}|${search}`, 'Could not load payments. Please try again.');
  const { data, items } = list;
  const counts = data?.counts;
  const refresh = () => { list.reload(); reloadCounts?.(); };
  const rangeWords = RANGES.find(([key]) => key === range)[1].toLowerCase();
  const next = data?.monthly.nextEnding;

  return (
    <>
      <PageHead title="Payments" text="Everyone who has paid Ingather for a plan.">
        <ExportButton run={() => adminData.paymentsExport(params)} name="payments" onError={setExportError} />
        <button type="button" className="ig-ad-btn" onClick={() => { setNote(''); setGiving({}); }}>Give a plan for free</button>
      </PageHead>
      <DoneNote text={note} />
      {exportError ? <ErrorNote text={exportError} /> : null}
      {data ? (
        <div className="ig-ad-po-stats">
          <Stat label={`Paid, ${rangeWords}`} value={naira(data.paidTotal)} sub={`${counts.paid} ${counts.paid === 1 ? 'payment' : 'payments'}`} tone="is-green" />
          <Stat label="Waiting" value={naira(data.waitingTotal)} sub={counts.waiting ? `${counts.waiting} to check` : 'Nothing to check'} tone={counts.waiting ? 'is-peach' : ''} />
          <Stat label="On a monthly plan" value={data.monthly.total} sub={`${data.monthly.recurring} Recurring, ${data.monthly.hqMonthly} HQ Monthly`} />
          <Stat label="Ending in 7 days" value={data.monthly.endingSoon} sub={next ? `${data.monthly.endingSoon ? '' : 'Next: '}${next.organiser}, ${shortDate(next.endsAt)}` : 'No monthly plans yet'} />
        </div>
      ) : list.error ? null : <span className="ig-ad-skel" style={{ display: 'block', height: 110 }} />}

      <section className="ig-ad-panel ig-ad-wl" aria-label="Payments">
        <Tabs label="Payment status" value={tab} onPick={setTab} tabs={[['all', 'All', counts?.all], ['paid', 'Paid', counts?.paid], ['waiting', 'Waiting', counts?.waiting], ['failed', 'Not paid', counts?.failed], ['free', 'Given free', counts?.free]]} />
        <SearchBox value={query} onChange={setQuery} placeholder="Search organiser, email or payment number">
          <label className="ig-ad-select"><span className="ig-ad-sr">Dates</span>
            <select value={range} onChange={(event) => setRange(event.target.value)}>{RANGES.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select>
            <AdminIcon name="down" size={16} />
          </label>
        </SearchBox>
        {list.error ? <ErrorNote text={list.error} onRetry={list.reload} /> : null}
        {items.length ? (
          <Table label="Payments" cols={[['Organiser', { width: '24%' }], ['Plan'], ['What it covers', { width: '25%' }], ['Date', { oneLine: true }], ['Amount', { num: true }], ['Status']]}
            rows={items.map((item) => ({
              key: item.id, onOpen: () => setOpen(item), openLabel: `Open ${item.organiser}, ${item.planLabel}`,
              cells: [<Two key="o" top={item.organiser} />, item.planLabel, covers(item), dayWord(item.at), naira(item.amount), <Pill key="s" state={item.state} />]
            }))}
            foot={tab === 'all' || tab === 'paid' ? ['Total paid', '', '', '', naira(data?.paidTotal), ''] : null} />
        ) : list.loading ? <span className="ig-ad-skel" style={{ display: 'block', height: 180 }} />
          : list.error ? null : <p className="ig-ad-empty">{search ? `No payment matches “${search}”.` : 'Nothing here yet.'}</p>}
        <ListFoot shown={items.length} total={data?.total || 0} word="payments" loading={list.loading} onMore={list.more} />
      </section>

      {open ? <PaymentSheet key={open.id} start={open} onClose={() => setOpen(null)} onChanged={refresh} onGive={(item) => { setOpen(null); setNote(''); setGiving(item); }} /> : null}
      {giving ? (
        <AdminGivePlan organiserId={giving.churchId || null} startPlan={['single', 'large', 'recurring', 'hq_monthly'].includes(giving.plan) ? giving.plan : 'large'}
          onClose={() => setGiving(null)} onDone={(text) => { setGiving(null); setNote(text); refresh(); }} />
      ) : null}
    </>
  );
}
