// Buying tickets on the public event page (Dec 2026). The page keeps the RSVP layout; these cards take the
// place of the RSVP form: choose tickets, then (after paying on Nomba) the result.
import React from 'react';
import { Link } from 'react-router-dom';
import { naira } from '../utils/ticketFees';
import { tierStyle } from '../utils/ticketTiers';
import '../styles/IgTickets.css';

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

// { count, subtotal, fee, total } for the chosen quantities.
export const orderTotals = (tickets, quantities) => (tickets?.tiers || []).reduce((sum, tier) => {
  const quantity = quantities[tier.id] || 0;
  const subtotal = sum.subtotal + tier.price * quantity;
  const fee = sum.fee + tier.guestFee * quantity;
  return { count: sum.count + quantity, subtotal, fee, total: subtotal + fee };
}, { count: 0, subtotal: 0, fee: 0, total: 0 });

// "2 Regular, 1 VIP"
export const describeTickets = (tickets, quantities) => (tickets?.tiers || [])
  .filter((tier) => quantities[tier.id])
  .map((tier) => `${quantities[tier.id]} ${tier.name}`)
  .join(', ');

export function TicketPicker({ tickets, quantities, onChange, onContinue, notice }) {
  const max = tickets.maxPerOrder || 10;
  const totals = orderTotals(tickets, quantities);
  const nothingLeft = tickets.tiers.length === 0 || tickets.tiers.every((tier) => tier.soldOut);
  return (
    <form
      className="ig-rv-card ig-wl-form ig-rv-form ig-tk-pick"
      onSubmit={(event) => { event.preventDefault(); if (totals.count > 0) onContinue(); }}
      noValidate
    >
      <div className="ig-rv-form-head">
        <h2>{nothingLeft ? 'Sold out' : <>Get your <span className="ig-wl-mark">tickets</span></>}</h2>
        <p>{nothingLeft ? 'Every ticket for this event has been taken.' : `Up to ${max} in one order.`}</p>
      </div>
      {notice && <div className="ig-wl-error" role="alert">{notice}</div>}
      <ul className="ig-tk-list">
        {tickets.tiers.map((tier) => {
          const quantity = quantities[tier.id] || 0;
          const canAdd = !tier.soldOut && quantity < tier.available && totals.count < max;
          return (
            <li key={tier.id} className={tier.soldOut ? 'is-out' : quantity > 0 ? 'is-on' : ''}>
              <span className="ig-tk-info">
                <strong>{tier.name}</strong>
                <span className="ig-tk-price">{tier.price > 0 ? naira(tier.price) : 'Free'}</span>
                {tier.description && <span className="ig-tk-desc">{tier.description}</span>}
                {tier.almostGone && !tier.soldOut && <span className="ig-tk-few">Only {tier.available} left</span>}
              </span>
              {tier.soldOut ? <span className="ig-tk-out">Sold out</span> : (
                <span className="ig-tk-step">
                  <button type="button" aria-label={`One less ${tier.name} ticket`} disabled={quantity === 0} onClick={() => onChange(tier.id, quantity - 1)}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
                  </button>
                  <output aria-live="polite" aria-label={`${tier.name} tickets chosen`}>{quantity}</output>
                  <button type="button" aria-label={`One more ${tier.name} ticket`} disabled={!canAdd} onClick={() => onChange(tier.id, quantity + 1)}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {!nothingLeft && (
        <>
          {totals.count > 0 && (
            <dl className="ig-tk-totals">
              <div><dt>{plural(totals.count, 'ticket', 'tickets')}</dt><dd>{totals.subtotal > 0 ? naira(totals.subtotal) : 'Free'}</dd></div>
              {totals.fee > 0 && <div><dt>Ticket fee, payment processing included</dt><dd>{naira(totals.fee)}</dd></div>}
              <div className="is-total"><dt>Total</dt><dd>{totals.total > 0 ? naira(totals.total) : 'Free'}</dd></div>
            </dl>
          )}
          <button type="submit" className="ig-wl-submit ig-rv-submit ig-tk-main" disabled={totals.count === 0}>
            {totals.count === 0 ? 'Choose a ticket' : 'Continue'}
          </button>
          {tickets.tiers.some((tier) => tier.price > 0) && <p className="ig-rv-fineprint">Pay by Nigerian card or bank transfer, secured by Nomba.</p>}
        </>
      )}
      {nothingLeft && <Link to="/discover" className="ig-rv-btn-primary is-wide">Find other events</Link>}
    </form>
  );
}

const CheckIcon = (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
const MailIcon = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 8l9 6 9-6" /></svg>
);

// While Nomba confirms, or when an order was not paid. `slow` is set after a couple of minutes.
export function TicketOrderWaiting({ order, slow, problem, onStartAgain }) {
  if (order?.status === 'refund_due') {
    return (
      <div className="ig-rv-card ig-rv-state" role="alert">
        <h2>These tickets sold out before your payment arrived</h2>
        <p>Your payment of {naira(order.total)} reached us after your tickets were released. You'll get all of your money back in about 7 days, and we'll email <strong className="ig-rv-break">{order.buyerEmail}</strong> when we've sent it.</p>
        <p className="ig-rv-fineprint">Order {order.reference}</p>
        <button type="button" className="ig-rv-btn-dark" onClick={onStartAgain}>See what's still available</button>
      </div>
    );
  }
  if (order?.status === 'expired' || (order?.holdEnded && order?.attemptFailed)) {
    return (
      <div className="ig-rv-card ig-rv-state" role="status">
        <h2>This order wasn't paid for</h2>
        <p>No tickets were issued. If money left your account, message us with order {order.reference} and we'll sort it out.</p>
        <button type="button" className="ig-rv-btn-primary is-wide" onClick={onStartAgain}>Choose tickets again</button>
      </div>
    );
  }
  const failed = order?.attemptFailed;
  return (
    <div className="ig-rv-card ig-tk-wait" role="status" aria-live="polite">
      {!failed && <span className="ig-tk-ring" aria-hidden="true" />}
      <div className="ig-rv-success-head">
        <h2>{failed ? "Your payment didn't go through" : problem ? "We can't check your payment right now" : slow ? 'Still waiting for your payment' : 'Confirming your payment'}</h2>
        <p>{failed
          ? 'Your tickets are still held. Try again with another card, or pay by bank transfer.'
          : problem
            ? 'Your connection may be slow. This page keeps trying by itself.'
            : slow
              ? 'Bank transfers can take a few minutes. You can close this page: your tickets are emailed as soon as the payment arrives.'
              : 'This usually takes a few seconds. Keep this page open.'}</p>
      </div>
      {order && <p className="ig-rv-fineprint">Order {order.reference}, {naira(order.total)}</p>}
      {order?.checkoutLink && (failed || slow) && <a className="ig-rv-btn-primary is-wide" href={order.checkoutLink}>{failed ? 'Try paying again' : 'Go back to payment'}</a>}
      {(failed || slow) && <button type="button" className="ig-tk-link" onClick={onStartAgain}>I haven't paid. Choose tickets again</button>}
    </div>
  );
}

// Paid (or free): the same confirmation as an RSVP, plus who each ticket is for. children: flyer, community links.
export function TicketOrderDone({ order, hostName, children, onStartAgain }) {
  const first = String(order.buyerName || '').trim().split(/\s+/)[0];
  const count = order.tickets.length;
  return (
    <div className="ig-rv-card ig-rv-success" role="status">
      <span className="ig-rv-success-icon">{CheckIcon}</span>
      <div className="ig-rv-success-head">
        <span className="ig-rv-kicker">{order.total > 0 ? 'Payment confirmed' : 'Tickets confirmed'}</span>
        <h2>{first ? `You're in, ${first}. See you there.` : "You're in. See you there."}</h2>
        <p>{order.total > 0
          ? <>You paid <strong>{naira(order.total)}</strong> for {plural(count, 'ticket', 'tickets')}.</>
          : <>You have {plural(count, 'ticket', 'tickets')} from <strong>{hostName}</strong>.</>}</p>
      </div>
      <div className="ig-rv-inbox">
        <span className="ig-rv-inbox-icon">{MailIcon}</span>
        <span>
          <strong>{count === 1 ? 'Your QR ticket is on its way' : `Your ${count} QR tickets are on their way`}</strong>
          <span>
            We're emailing {count === 1 ? 'it' : 'them'} to <strong className="ig-rv-break ig-rv-sentto">{order.buyerEmail}</strong>.
            {count > 1 ? ' Each person shows their own at the door.' : ' Show it at the door.'} If you don't see {count === 1 ? 'it' : 'them'}, check your spam or Promotions folder.
          </span>
        </span>
      </div>
      <ul className="ig-tk-people">
        {order.tickets.map((ticket, index) => (
          <li key={index}><span>{ticket.guestName}</span><span className="ig-tk-badge" style={tierStyle({ color: ticket.color })}>{ticket.tierName}</span></li>
        ))}
      </ul>
      {children}
      <Link to="/discover" className="ig-rv-btn-dark">Discover more events</Link>
      <button type="button" className="ig-tk-link" onClick={onStartAgain}>Get more tickets</button>
      <p className="ig-rv-fineprint">Order {order.reference}.{order.total > 0 ? ' Your receipt is in the email.' : ''}</p>
    </div>
  );
}
