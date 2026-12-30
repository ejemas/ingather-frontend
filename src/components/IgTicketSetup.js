// The organiser's ticket sales settings on an event page (Dec 2026): types with prices, who pays the fee,
// the bank account money goes to, and the switch that puts tickets on sale.
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DashIcon } from './IgDashShell';
import { useToast } from './Toast';
import { cancelBankChange, getBanks, lookupBankAccount, saveBankAccount, saveTicketSettings } from '../api/ticketService';
import { hasPrice, longDay, naira } from '../utils/ticketFees';
import { tierStyle } from '../utils/ticketTiers';
import '../styles/IgTickets.css';

const Pencil = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /></svg>;
const ArrowUp = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>;
const Bank = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9l9-5 9 5M4 20h16M6 10v7M10 10v7M14 10v7M18 10v7" /></svg>;
const Tick = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

const errorText = (error, fallback) => error.response?.data?.error || fallback;

export function BankAccountModal({ bank, onClose, onSaved }) {
  const [banks, setBanks] = useState(null);
  const [choice, setChoice] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [found, setFound] = useState('');
  const [phone, setPhone] = useState('');
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    let alive = true;
    getBanks().then((data) => { if (alive) setBanks(data.banks || []); }).catch(() => { if (alive) { setBanks([]); setError('The bank list did not load. Close this and try again.'); } });
    const onKey = (event) => { if (event.key === 'Escape' && !busyRef.current) closeRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => { alive = false; document.removeEventListener('keydown', onKey); };
  }, []);

  const picked = (banks || []).find((entry) => entry.name === choice) || null;

  // As soon as there is a bank and ten digits, ask the bank whose account it is.
  useEffect(() => {
    setFound('');
    if (!picked?.code || accountNumber.length !== 10) return undefined;
    let alive = true;
    setChecking(true);
    lookupBankAccount({ bankCode: picked.code, accountNumber })
      .then((data) => { if (alive) setFound(data.accountName || ''); })
      .catch(() => {})
      .finally(() => { if (alive) setChecking(false); });
    return () => { alive = false; };
  }, [picked?.code, accountNumber]);

  const submit = async (event) => {
    event.preventDefault();
    if (!picked) { setError('Choose your bank.'); return; }
    if (accountNumber.length !== 10) { setError('Type the 10-digit account number.'); return; }
    if (!found && !accountName.trim()) { setError('Type the name on the account.'); return; }
    if (!bank && !/^\+?\d{10,15}$/.test(phone.replace(/[\s().-]/g, ''))) { setError('Type a phone number we can call you on.'); return; }
    setBusy(true);
    setError('');
    try {
      const data = await saveBankAccount({ phone: bank ? undefined : phone, bankName: picked.name, bankCode: picked.code, accountNumber, accountName: found || accountName.trim() });
      onSaved(data.bank, data.waiting);
    } catch (err) {
      setError(errorText(err, 'Could not save your bank account. Please try again.'));
      setBusy(false);
    }
  };

  const needsName = accountNumber.length === 10 && Boolean(picked) && !checking && !found;
  return (
    <div className="ig-db-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <form className="ig-db-dialog ig-pd-modal" role="dialog" aria-modal="true" aria-labelledby="ig-tk-bank-title" onSubmit={submit} noValidate>
        <div className="ig-pd-modal-head">
          <span>
            <h2 id="ig-tk-bank-title">{bank ? 'Change bank account' : 'Add bank account'}</h2>
            <p>{bank ? 'We call you to confirm a new account, and it takes 3 working days to approve.' : 'Your ticket money goes here, for every event you sell tickets for.'}</p>
          </span>
          <button type="button" className="ig-db-round-btn is-sm" aria-label="Close" onClick={onClose} disabled={busy}>{DashIcon.close}</button>
        </div>
        <div className="ig-st-field">
          <label htmlFor="ig-tk-bank">Bank</label>
          <select id="ig-tk-bank" className="ig-pd-select" value={choice} onChange={(event) => { setChoice(event.target.value); setError(''); }} disabled={busy || banks === null}>
            <option value="">{banks === null ? 'Loading banks…' : 'Choose your bank'}</option>
            {(banks || []).map((entry) => <option key={`${entry.code}-${entry.name}`} value={entry.name}>{entry.name}</option>)}
          </select>
        </div>
        <div className="ig-st-field">
          <label htmlFor="ig-tk-account">Account number</label>
          <input id="ig-tk-account" inputMode="numeric" autoComplete="off" value={accountNumber} onChange={(event) => { setAccountNumber(event.target.value.replace(/\D/g, '').slice(0, 10)); setError(''); }} placeholder="10 digits" disabled={busy} />
        </div>
        {checking && <p className="ig-tk-note" role="status">Checking the account name…</p>}
        {found && <span className="ig-tk-ok" role="status">{Tick}{found}</span>}
        {needsName && (
          <div className="ig-st-field">
            <label htmlFor="ig-tk-name">Name on the account</label>
            <input id="ig-tk-name" value={accountName} onChange={(event) => { setAccountName(event.target.value); setError(''); }} placeholder="Exactly as the bank has it" maxLength={160} disabled={busy} />
            <span className="ig-pd-hint">We couldn't check this with the bank, so please type it carefully.</span>
          </div>
        )}
        {!bank && (
          <div className="ig-st-field">
            <label htmlFor="ig-tk-phone">Phone number we can call</label>
            <input id="ig-tk-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(event) => { setPhone(event.target.value); setError(''); }} placeholder="0803 000 0000" maxLength={24} disabled={busy} />
            <span className="ig-pd-hint">We call this number before we approve any change to your account.</span>
          </div>
        )}
        {bank?.phoneEnding && <span className="ig-pd-hint">We'll call the number ending {bank.phoneEnding}. Different number now? <Link to="/help">Message us from Help</Link>.</span>}
        {bank && <p className="ig-tk-note is-warn">Until it's approved, we keep paying {bank.bankName}, account ending {bank.accountEnding}.</p>}
        {!bank && <span className="ig-pd-hint">Check it carefully. After this, any change takes 3 working days to approve.</span>}
        {error && <span className="ig-st-error" role="alert">{error}</span>}
        <div className="ig-db-dialog-actions">
          <button type="button" className="ig-db-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="ig-db-btn-primary" disabled={busy || checking}>{busy ? 'Saving…' : bank ? 'Ask to change' : 'Save account'}</button>
        </div>
      </form>
    </div>
  );
}

export function BankAccountCard({ bank, onChange, children }) {
  const [open, setOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const toast = useToast();
  const cancelChange = async () => {
    setCancelling(true);
    try {
      onChange((await cancelBankChange()).bank);
      toast.success('Change cancelled. We keep paying your current account.');
    } catch (error) {
      toast.error(errorText(error, 'Could not cancel this change. Please try again.'));
    } finally {
      setCancelling(false);
    }
  };
  return (
    <>
      {bank ? (
        <>
          <div className="ig-tk-bank">
            <span className="ig-pd-quota-icon" style={{ flex: 'none' }} aria-hidden="true">{Bank}</span>
            <span><strong>{bank.accountName}</strong><span>{bank.bankName}, account ending {bank.accountEnding}</span></span>
            <button type="button" className="ig-st-pill ig-pd-pill" onClick={() => setOpen(true)}>Change</button>
          </div>
          {bank.change && (
            <div className="ig-tk-note is-warn" role="status">
              <strong>New account waiting for approval</strong><br />
              {bank.change.bankName}, account ending {bank.change.accountEnding}. We'll call you to confirm it. The earliest it can be approved is {longDay(bank.change.readyAt)}. Until then we pay the account above.
              {' '}<button type="button" className="ig-tk-refund" onClick={cancelChange} disabled={cancelling}>{cancelling ? 'Cancelling…' : 'Cancel this change'}</button>
            </div>
          )}
          {bank.confirmed && <span className="ig-tk-ok">{Tick}Account name confirmed with the bank</span>}
        </>
      ) : (
        <div className="ig-tk-bank">
          <span className="ig-pd-quota-icon" style={{ flex: 'none' }} aria-hidden="true">{Bank}</span>
          <span><strong>No bank account yet</strong><span>Add one so we can pay you</span></span>
          <button type="button" className="ig-db-btn-ink" onClick={() => setOpen(true)}>Add account</button>
        </div>
      )}
      {children}
      {open && <BankAccountModal bank={bank} onClose={() => setOpen(false)} onSaved={(saved, waiting) => { setOpen(false); onChange(saved); toast.success(waiting ? "Sent. We'll call you to confirm the new account." : 'Bank account saved'); }} />}
    </>
  );
}

function IgTicketSetup({ preEventId, setup, onSetup, tiers, tierCounts, maxed, busy, onAdd, onEdit, onRemove, onMoveUp }) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const priced = tiers.filter(hasPrice);
  const sale = new Map((setup.tiers || []).map((tier) => [tier.id, tier]));

  const save = async (body, message) => {
    setSaving(true);
    try {
      onSetup(await saveTicketSettings(preEventId, body));
      if (message) toast.success(message);
    } catch (error) {
      toast.error(errorText(error, 'Could not save. Please try again.'));
    } finally {
      setSaving(false);
    }
  };
  const start = () => {
    if (priced.length === 0) onAdd({ thenSell: true });
    else save({ selling: true }, 'Tickets are on sale');
  };

  const payer = (value, title, text) => (
    <button type="button" role="radio" aria-checked={setup.feePayer === value} className={`ig-tk-option${setup.feePayer === value ? ' is-on' : ''}`} disabled={saving} onClick={() => { if (setup.feePayer !== value) save({ feePayer: value }, 'Saved. New orders use this.'); }}>
      <span className="ig-tk-dot" aria-hidden="true" />
      <span><strong>{title}</strong><span>{text}</span></span>
    </button>
  );
  // A worked example with one of their own prices.
  const example = priced.find((tier) => tier.price > 0)?.price || 5000;
  const fee = Math.round(example * 0.05 + (example > 2000 ? 100 : 0));

  const actions = (tier, index) => (
    <span className="ig-pd-tier-actions">
      {index > 0 && <button type="button" className="ig-db-round-btn is-xs is-line" aria-label={`Move ${tier.name} up`} onClick={() => onMoveUp(index)} disabled={busy}>{ArrowUp}</button>}
      <button type="button" className="ig-db-round-btn is-xs is-line" aria-label={`Edit ${tier.name}`} onClick={() => onEdit(tier)} disabled={busy}>{Pencil}</button>
      {!sale.get(tier.id)?.sold && <button type="button" className="ig-db-round-btn is-xs is-line ig-pd-danger" aria-label={`Remove ${tier.name}`} onClick={() => onRemove(tier)} disabled={busy}>{DashIcon.trash}</button>}
    </span>
  );

  return (
    <div className="ig-tk-setup" id="tickets">
      <section className="ig-db-card ig-pd-tiers" aria-labelledby="ig-pd-tiers-title">
        <div className="ig-pd-tiers-head">
          <span className="ig-db-card-title">
            <strong id="ig-pd-tiers-title">Ticket types</strong>
            <span>{tiers.length === 0
              ? 'Sell tickets here, or add types for guests who bought elsewhere.'
              : setup.selling ? 'A type with no price is not offered to guests. A price of ₦0 is a free ticket.' : 'Shown on each guest\'s QR pass and on the scanner at the door.'}</span>
          </span>
          <button type="button" className="ig-st-pill ig-pd-pill" onClick={() => onAdd({})} disabled={maxed}>{DashIcon.plus}Add Ticket Type</button>
        </div>
        {tiers.length > 0 && (
          <div className="ig-tk-scroll">
            <table className="ig-tk-table">
              <thead><tr><th scope="col">Type</th><th scope="col">Price</th><th scope="col">Sold</th><th scope="col">Guest pays</th><th scope="col">You receive</th><th scope="col">Sales</th><th scope="col"><span className="ig-ad-sr" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>Actions</span></th></tr></thead>
              <tbody>
                {tiers.map((tier, index) => {
                  const row = sale.get(tier.id);
                  const guests = tierCounts[tier.name.toLowerCase()]?.guests || 0;
                  const badge = <span className="ig-pd-tier" style={tierStyle(tier)}>{tier.name}</span>;
                  if (!row) {
                    return (
                      <tr key={tier.id}>
                        <th scope="row" className="is-wide">{badge}</th>
                        <td className="is-wide" colSpan={4}>Not sold online. {guests} {guests === 1 ? 'guest has' : 'guests have'} it.</td>
                        <td data-label="Sales"><span className="ig-tk-state is-off">No price</span></td>
                        <td className="is-end">{actions(tier, index)}</td>
                      </tr>
                    );
                  }
                  const full = row.sold >= row.quantity;
                  return (
                    <tr key={tier.id}>
                      <th scope="row" className="is-wide">{badge}</th>
                      <td data-label="Price">{row.price > 0 ? naira(row.price) : 'Free'}</td>
                      <td data-label="Sold">
                        <span className={`ig-tk-meter${full ? ' is-full' : ''}`}>
                          <span>{row.sold.toLocaleString()} of {row.quantity.toLocaleString()}</span>
                          <i aria-hidden="true"><b style={{ width: `${Math.min(100, (row.sold / Math.max(1, row.quantity)) * 100)}%` }} /></i>
                        </span>
                      </td>
                      <td data-label="Guest pays">{row.guestPays > 0 ? naira(row.guestPays) : 'Free'}</td>
                      <td data-label="You receive"><strong>{row.price > 0 ? naira(row.organiserGets) : '-'}</strong></td>
                      <td data-label="Sales"><span className={`ig-tk-state${setup.selling && row.onSale && !full ? '' : ' is-off'}`}>{full ? 'Sold out' : !row.onSale ? 'Off sale' : setup.selling ? 'On sale' : 'Not started'}</span></td>
                      <td className="is-end">{actions(tier, index)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!setup.selling && (
          <div className="ig-tk-offer">
            <span>
              <strong>Sell tickets for this event</strong>
              <span>{setup.paymentsReady
                ? 'Guests choose a ticket on your event page, pay online and get a QR ticket. This replaces the free RSVP form. We pay you every Monday.'
                : 'Coming very soon. You can add your prices now.'}</span>
            </span>
            <button type="button" className="ig-db-btn-primary" onClick={start} disabled={saving || busy || !setup.paymentsReady}>{priced.length === 0 ? 'Add a price' : 'Start selling'}</button>
          </div>
        )}
      </section>

      {(setup.selling || priced.length > 0) && (
        <div className="ig-tk-two">
          <section className="ig-db-card" aria-labelledby="ig-tk-fee-title">
            <span className="ig-db-card-title">
              <strong id="ig-tk-fee-title">Who pays the ticket fee?</strong>
              <span>5% + ₦100 a ticket, payment processing included. No ₦100 on tickets up to ₦2,000.</span>
            </span>
            <div className="ig-tk-payer" role="radiogroup" aria-labelledby="ig-tk-fee-title">
              {payer('guest', 'Guests pay it', `It is added at checkout. On a ${naira(example)} ticket, the guest pays ${naira(example + fee)} and you receive ${naira(example)}.`)}
              {payer('organiser', 'I pay it', `It comes out of your sales. On a ${naira(example)} ticket, the guest pays ${naira(example)} and you receive ${naira(example - fee)}.`)}
            </div>
          </section>
          <section className="ig-db-card" aria-labelledby="ig-tk-money-title">
            <span className="ig-db-card-title">
              <strong id="ig-tk-money-title">Where we send your money</strong>
              <span>Every Monday we send 80% of your ticket sales up to Sunday night.</span>
            </span>
            <BankAccountCard bank={setup.bank} onChange={(bank) => onSetup({ ...setup, bank })}>
              <p className="ig-tk-note">The last 20% comes {setup.finalPayoutDay ? `on ${longDay(setup.finalPayoutDay)}` : 'on the Monday'}, after your event, so refunds are covered if plans change. The bank transfer charge comes out of each payout.</p>
            </BankAccountCard>
          </section>
        </div>
      )}

      {setup.selling && (
        <section className="ig-db-card ig-tk-bar" aria-label="Ticket sales">
          <span className="ig-db-card-title">
            <strong>{setup.totals.sold > 0 ? `${setup.totals.sold.toLocaleString()} sold, ${naira(setup.totals.sales)} in sales` : 'No sales yet'}</strong>
            <span>{setup.locked ? 'See every order, refund a guest, and check your payouts.' : 'Share your event link to start selling.'}</span>
          </span>
          <span className="ig-tk-bar-actions">
            {!setup.locked && <button type="button" className="ig-db-btn-ghost" onClick={() => save({ selling: false }, 'Back to free RSVPs')} disabled={saving}>Stop selling</button>}
            <Link className="ig-db-btn-primary" to={`/pre-events/${preEventId}/tickets`}>View sales</Link>
          </span>
        </section>
      )}
    </div>
  );
}

export default IgTicketSetup;
