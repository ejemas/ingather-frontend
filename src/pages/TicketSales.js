// Ticket sales for one event (Dec 2026): what is owed and when, every order, refunds and payouts.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import IgDashShell from '../components/IgDashShell';
import IgRefundAttendees from '../components/IgRefundAttendees';
import { useToast } from '../components/Toast';
import { getDashboardBootstrap } from '../api/programService';
import { getTicketSales } from '../api/ticketService';
import { useEventTemplate } from '../context/EventTemplateContext';
import { localToday } from '../utils/dashboardFormat';
import { longDay, naira, shortWhen } from '../utils/ticketFees';
import '../styles/IgTickets.css';

const PAGE = 20;
const plural = (count, one, many) => `${count.toLocaleString()} ${count === 1 ? one : many}`;
const describe = (tickets) => {
  const counts = new Map();
  tickets.forEach((ticket) => counts.set(ticket.tierName, (counts.get(ticket.tierName) || 0) + 1));
  return [...counts].map(([name, count]) => `${count} ${name}`).join(', ');
};
const csvCell = (value) => {
  const text = String(value ?? '');
  // A leading = + - @ would run as a formula in Excel.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

function TicketSales() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { template } = useEventTemplate() || {};
  const today = useMemo(() => localToday(), []);
  const [boot, setBoot] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [refundOpen, setRefundOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const request = useRef(0);

  useEffect(() => { if (!localStorage.getItem('token')) navigate('/login', { replace: true }); }, [navigate]);
  useEffect(() => {
    let alive = true;
    getDashboardBootstrap(today, today, today).then((res) => { if (alive) setBoot(res); }).catch(() => {});
    return () => { alive = false; };
  }, [today]);

  const load = useCallback(async (limit) => {
    const current = ++request.current;
    try {
      const next = await getTicketSales(id, { limit });
      if (current !== request.current) return;
      setData(next);
      setError('');
    } catch (err) {
      if (current === request.current) setError(err.response?.data?.error || 'Your ticket sales did not load. Please try again.');
    }
  }, [id]);
  useEffect(() => { load(shown); }, [load, shown]);

  const refunded = (result) => {
    setRefundOpen(false);
    toast.success(`${plural(result.tickets, 'ticket', 'tickets')} refunded. We've emailed ${plural(result.buyers, 'buyer', 'buyers')}.${result.salesPaused ? ' Ticket sales are paused.' : ''}`);
    load(shown);
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all = await getTicketSales(id, { limit: 5000 });
      const rows = [['Order', 'Paid on', 'Buyer', 'Email', 'Ticket holder', 'Ticket', 'Price (Naira)', 'Status']];
      all.orders.forEach((order) => order.tickets.forEach((ticket) => rows.push([
        order.reference, shortWhen(order.paidAt), order.buyerName, order.buyerEmail, ticket.guestName, ticket.tierName, ticket.price,
        ticket.refunded ? 'Refunded' : ticket.checkedIn ? 'Checked in' : 'Valid'
      ])));
      const url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${String(all.event.title).replace(/[^A-Za-z0-9 _-]+/g, '').trim() || 'event'} ticket sales.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Could not export. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const shellProps = {
    active: 'pre-events',
    crumb: 'Ticket sales',
    church: boot?.church ? { name: boot.church.churchName, email: boot.church.email, logoUrl: boot.church.logoUrl } : null,
    counts: { preEvents: boot?.stats?.preEventCount || 0, events: boot?.stats?.totalProgramsAllTime || 0 },
    unreadCount: boot?.unreadCount || 0,
    live: boot?.stats?.live || null,
    template
  };

  let body;
  if (!data) {
    body = error ? (
      <div className="ig-db-card ig-db-error" role="alert">
        <strong>Your ticket sales didn't load</strong><span>{error}</span>
        <button type="button" className="ig-db-btn-ink" onClick={() => { setError(''); load(shown); }}>Try again</button>
      </div>
    ) : <div className="ig-pd-loading" aria-busy="true" aria-label="Loading ticket sales"><div className="ig-db-skel ig-pd-skel-hero" /><div className="ig-db-skel ig-pd-skel-body" /></div>;
  } else {
    const { money, totals, bank } = data;
    const sent = money.nextPayout > 0
      ? `${money.finished ? 'The rest of your sales' : "80% of your sales so far, less what we've sent"}. ${bank ? `To ${bank.bankName}, ending ${bank.accountEnding}, less the bank transfer charge.` : ''}`
      : totals.sold === 0 ? 'Your first payout comes the Monday after your first sale.' : money.kept > 0 ? `Nothing new to send yet. The rest comes ${longDay(money.finalPayoutDay)}.` : 'You have been paid in full.';
    body = (
      <>
        <section className="ig-tk-next" aria-label="Next payout">
          <span>Next payout, {longDay(money.nextPayoutDay)}</span>
          <strong>{naira(money.nextPayout)}</strong>
          <span>{sent}</span>
          {!bank && <Link to={`/pre-events/${id}#tickets`}>Add your bank account so we can pay you</Link>}
        </section>
        <div className="ig-tk-stats">
          <article className="ig-db-stat"><div className="ig-db-stat-head"><span>Ticket sales</span></div><strong>{naira(totals.sales)}</strong><span className="ig-db-stat-sub">{plural(totals.sold, 'ticket', 'tickets')} sold</span></article>
          <article className="ig-db-stat"><div className="ig-db-stat-head"><span>Already paid to you</span></div><strong>{naira(money.paid)}</strong><span className="ig-db-stat-sub">{plural(data.payouts.length, 'payout', 'payouts')}</span></article>
          <article className="ig-db-stat"><div className="ig-db-stat-head"><span>Refunded</span></div><strong>{naira(totals.refundedAmount)}</strong><span className="ig-db-stat-sub">{plural(totals.refunded, 'ticket', 'tickets')}</span></article>
          <article className="ig-db-stat is-kept"><div className="ig-db-stat-head"><span>Kept until after your event</span></div><strong>{naira(money.kept)}</strong><span className="ig-db-stat-sub">{money.kept > 0 ? `Paid ${longDay(money.finalPayoutDay)}` : 'Nothing kept'}</span></article>
        </div>

        <section className="ig-db-card" aria-labelledby="ig-tk-orders">
          <span className="ig-db-card-title"><strong id="ig-tk-orders">Orders</strong><span>{plural(data.totalOrders, 'order', 'orders')}</span></span>
          {data.orders.length === 0 ? <p className="ig-tk-note">No orders yet. They show here as soon as someone buys.</p> : (
            <div className="ig-tk-scroll">
              <table className="ig-tk-table">
                <thead><tr><th scope="col">Buyer</th><th scope="col">Tickets</th><th scope="col">Goes to you</th><th scope="col">When</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {data.orders.map((order) => {
                    const allRefunded = order.tickets.every((ticket) => ticket.refunded);
                    return (
                      <tr key={order.reference}>
                        <td className="is-wide"><span className="ig-tk-buyer"><strong>{order.buyerName}</strong><span>{order.buyerEmail}</span></span></td>
                        <td data-label="Tickets" className="is-wide">{describe(order.tickets)}</td>
                        <td data-label="Goes to you">{naira(order.goesToYou)}</td>
                        <td data-label="When">{shortWhen(order.paidAt)}</td>
                        <td className="is-wide">
                          {order.refundedAmount > 0 && <span className="ig-tk-state is-off">{allRefunded ? 'Refunded' : `${naira(order.refundedAmount)} refunded`}{order.refundSent ? '' : ', in progress'}</span>}
                          {order.refundedAmount === 0 && <span className="ig-tk-state">{order.total > 0 ? 'Paid' : 'Free'}</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {data.orders.length < data.totalOrders && <button type="button" className="ig-db-btn-ghost" onClick={() => setShown((count) => count + PAGE)}>Show more orders</button>}
        </section>

        {data.refunds.length > 0 && (
          <section className="ig-db-card" aria-labelledby="ig-tk-refunds">
            <span className="ig-db-card-title"><strong id="ig-tk-refunds">Refunds</strong><span>Each refund takes about 7 days to reach the buyer.</span></span>
            <div className="ig-tk-scroll">
              <table className="ig-tk-table">
                <thead><tr><th scope="col">Buyer</th><th scope="col">Amount</th><th scope="col">Asked on</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {data.refunds.map((item) => (
                    <tr key={item.id}>
                      <td className="is-wide"><span className="ig-tk-buyer"><strong>{item.buyerName}</strong><span>{plural(item.tickets, 'ticket', 'tickets')}</span></span></td>
                      <td data-label="Amount">{naira(item.amount)}</td>
                      <td data-label="Asked on">{shortWhen(item.askedAt)}</td>
                      <td data-label="Status" className="is-wide"><span className={`ig-tk-state${item.status === 'sent' ? '' : ' is-off'}`}>{item.status === 'sent' ? `Sent ${longDay(item.sentAt)}` : `In progress, by ${longDay(item.dueBy)}`}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="ig-db-card" aria-labelledby="ig-tk-payouts">
          <span className="ig-db-card-title"><strong id="ig-tk-payouts">Payouts</strong><span>Every Monday we send 80% of sales up to Sunday night. The last 20% comes on {longDay(money.finalPayoutDay)}, after your event.</span></span>
          {data.payouts.length === 0 ? <p className="ig-tk-note">No payouts yet.</p> : (
            <div className="ig-tk-scroll">
              <table className="ig-tk-table">
                <thead><tr><th scope="col">Date</th><th scope="col">For this event</th><th scope="col">Sent to</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {data.payouts.map((payout) => (
                    <tr key={payout.id}>
                      <td data-label="Date"><strong>{longDay(payout.sentAt)}</strong></td>
                      <td data-label="For this event">{payout.amount < 0 ? `-${naira(-payout.amount)}` : naira(payout.amount)}</td>
                      <td data-label="Sent to">{payout.bankName}, ending {payout.accountEnding}</td>
                      <td data-label="Status"><span className="ig-tk-state">Paid</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </>
    );
  }

  return (
    <IgDashShell {...shellProps}>
      <div className="ig-db-page">
        <header className="ig-tk-head">
          <span>
            <Link to={`/pre-events/${id}`} className="ig-pd-back">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 4L6 8l4 4" /></svg>
              {data?.event?.title || 'Back to event'}
            </Link>
            <h1>Ticket sales</h1>
          </span>
          {data?.totalOrders > 0 && (
            <span className="ig-tk-head-actions">
              <button type="button" className="ig-st-pill ig-pd-pill" onClick={() => setRefundOpen(true)}>Refund attendees</button>
              <button type="button" className="ig-st-pill ig-pd-pill" onClick={exportCsv} disabled={exporting}>{exporting ? 'Exporting…' : 'Export sales'}</button>
            </span>
          )}
        </header>
        {body}
      </div>
      {refundOpen && <IgRefundAttendees preEventId={id} feePayer={data.feePayer} onClose={() => setRefundOpen(false)} onDone={refunded} />}
    </IgDashShell>
  );
}

export default TicketSales;
