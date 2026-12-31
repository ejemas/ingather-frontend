// Admin Ticket orders (Jan 2027), owners only: find a buyer when they ask for help.
import React, { useEffect, useState } from 'react';
import { adminData, adminErrorMessage } from '../../api/adminApi';
import { AdminIcon } from './AdminIcons';
import { CopyButton, ErrorNote, ExportButton, ListFoot, PageHead, Rows, SearchBox, Sheet, Table, Tabs, Two, dayWord, usePagedList, useSearch } from './AdminShared';
import { naira, shortWhen } from '../../utils/ticketFees';

const STATE = { paid: ['Paid', 'is-green'], to_refund: ['To refund', 'is-orange'], refunded: ['Refunded', 'is-grey'], unpaid: ['Not paid', 'is-grey'] };
const TICKET = { emailed: 'Sent by email', not_emailed: 'Not sent yet', checked_in: 'Checked in', refunded: 'Refunded' };
const Pill = ({ order }) => <span className={`ig-ad-pill ${STATE[order.state][1]}`}>{order.state === 'paid' && !order.total ? 'Free' : STATE[order.state][0]}</span>;

function OrderSheet({ id, reference, onClose, onChanged }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState('');
  useEffect(() => {
    let alive = true;
    adminData.ticketOrder(id).then(({ data }) => { if (alive) setOrder(data.order); }).catch((err) => { if (alive) setError(adminErrorMessage(err, 'Could not load this order.')); });
    return () => { alive = false; };
  }, [id]);
  const act = async (kind, run) => {
    setBusy(kind);
    setNote(null);
    try { setNote(await run()); } catch (err) { setNote({ tone: 'is-red', text: adminErrorMessage(err) }); } finally { setBusy(''); }
  };
  const check = () => act('check', async () => {
    const { data } = await adminData.ticketOrderCheck(id);
    setOrder(data.order);
    onChanged();
    return data.order.state === 'unpaid' ? { tone: '', text: 'Checked just now. Nomba has no full payment for this order.' }
      : data.order.state === 'to_refund' ? { tone: 'is-peach', text: 'Nomba says it is paid, but the tickets had sold out. It is now on your refund list.' }
        : { tone: 'is-green', text: 'Nomba says it is paid. The tickets are being emailed now.' };
  });
  const resend = () => act('resend', async () => {
    const { data } = await adminData.ticketOrderResend(id);
    return { tone: 'is-green', text: `Sent ${data.sent} ${data.sent === 1 ? 'ticket' : 'tickets'} to ${data.to}.${data.failed ? ` ${data.failed} could not be sent.` : ''} The new QR codes replace the old ones.` };
  });
  return (
    <Sheet title={order ? order.buyerName : 'Loading…'} sub={reference} onClose={onClose} foot={order && (order.canCheck || order.canResend) ? (
      <>
        {order.canCheck ? <button type="button" className="ig-ad-btn" disabled={Boolean(busy)} onClick={check}>{busy === 'check' ? 'Checking…' : 'Check with Nomba now'}</button> : null}
        {order.canResend ? <button type="button" className="ig-ad-btn-2" disabled={Boolean(busy)} onClick={resend}><AdminIcon name="mail" size={16} />{busy === 'resend' ? 'Sending…' : 'Send the tickets again'}</button> : null}
      </>
    ) : null}>
      {error ? <ErrorNote text={error} /> : null}
      {!order && !error ? <span className="ig-ad-skel" style={{ display: 'block', height: 320 }} /> : null}
      {order ? (
        <>
          <div className="ig-ad-mo-top"><strong>{order.total ? naira(order.total) : 'Free'}</strong><Pill order={order} /></div>
          {note ? <div className={`ig-ad-notice ${note.tone}`} role="status"><AdminIcon name={note.tone === 'is-green' ? 'check' : 'warn'} size={16} /><span>{note.text}</span></div> : null}
          <Rows title="Order" rows={[
            ['Email', order.buyerEmail], ['Event', order.eventTitle], ['Organiser', order.organiser], ['Organiser email', order.organiserEmail],
            ['Ordered', shortWhen(order.createdAt)], ['Paid', shortWhen(order.paidAt)], ['Ticket fee', order.guestFee ? `${naira(order.guestFee)}, paid by the buyer` : ''],
            ['Order number', <span key="r" className="ig-ad-mo-copy">{order.reference}<CopyButton text={order.reference} /></span>],
            ['Nomba number', order.total ? order.nombaTransaction || 'None yet' : '']
          ]} />
          <section className="ig-ad-dl">
            <h3>Tickets</h3>
            {order.items.map((item, i) => (
              <div key={`${item.type}-${i}`} className="ig-ad-ev-row"><span className="ig-ad-ev-name"><strong>{item.guest}</strong><span>{item.type}, {item.price ? naira(item.price) : 'free'}</span></span><strong>{order.state === 'unpaid' ? 'Not paid' : TICKET[item.state]}</strong></div>
            ))}
          </section>
          {order.refunds.length ? <Rows title="Refunds" rows={order.refunds.map((refund, i) => [`${i + 1}. ${refund.sentAt ? `Sent ${shortWhen(refund.sentAt)}` : `Asked for ${shortWhen(refund.askedAt)}, not sent yet`}`, naira(refund.amount)])} /> : null}
        </>
      ) : null}
    </Sheet>
  );
}

export default function AdminOrders() {
  const { query, setQuery, search } = useSearch();
  const [tab, setTab] = useState('all');
  const [open, setOpen] = useState(null);
  const [exportError, setExportError] = useState('');
  const params = { tab, q: search || undefined };
  const list = usePagedList((page) => adminData.ticketOrders({ ...params, page }), 'orders', `${tab}|${search}`, 'Could not load ticket orders. Please try again.');
  const { data, items } = list;
  const counts = data?.counts;
  return (
    <>
      <PageHead title="Ticket orders" text="Find any buyer when they ask for help. Only owners can open this page.">
        <ExportButton run={() => adminData.ticketOrdersExport(params)} name="ticket-orders" onError={setExportError} />
      </PageHead>
      {exportError ? <ErrorNote text={exportError} /> : null}
      <section className="ig-ad-panel ig-ad-wl" aria-label="Ticket orders">
        <Tabs label="Order status" value={tab} onPick={setTab} tabs={[['all', 'All', counts?.all], ['paid', 'Paid', counts?.paid], ['to_refund', 'To refund', counts?.to_refund], ['refunded', 'Refunded', counts?.refunded], ['unpaid', 'Not paid', counts?.unpaid]]} />
        <SearchBox value={query} onChange={setQuery} placeholder="Search buyer name, email, phone or order number" />
        {list.error ? <ErrorNote text={list.error} onRetry={list.reload} /> : null}
        {items.length ? (
          <Table label="Ticket orders" cols={[['Buyer', { width: '23%' }], ['Event', { width: '21%' }], ['Order', { oneLine: true }], ['Tickets'], ['Paid', { num: true }], ['Date', { oneLine: true }], ['Status']]}
            rows={items.map((order) => ({
              key: order.id, onOpen: () => setOpen(order), openLabel: `Open the order of ${order.buyerName}`,
              cells: [<Two key="b" top={order.buyerName} sub={order.buyerEmail} />, <Two key="e" top={order.eventTitle} sub={order.organiser} />, order.reference, order.tickets,
                order.state === 'unpaid' ? '–' : order.total ? naira(order.total) : 'Free', dayWord(order.at), <Pill key="s" order={order} />]
            }))} />
        ) : list.loading ? <span className="ig-ad-skel" style={{ display: 'block', height: 180 }} />
          : list.error ? null : <p className="ig-ad-empty">{data?.ready === false ? 'Ticket sales are not switched on yet.' : search ? `No order matches “${search}”.` : 'No orders here yet.'}</p>}
        <ListFoot shown={items.length} total={data?.total || 0} word="orders" loading={list.loading} onMore={list.more} />
      </section>
      {open ? <OrderSheet key={open.id} id={open.id} reference={open.reference} onClose={() => setOpen(null)} onChanged={list.reload} /> : null}
    </>
  );
}
