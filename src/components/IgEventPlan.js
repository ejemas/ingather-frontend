// Plans (Dec 2026): the guest limit for one RSVP page, with an Upgrade button that opens Nomba checkout.
// Hidden while HQ manages a city (plans are bought from the HQ's own account).
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getEventPlan, goToCheckout, naira } from '../api/billingService';
import { PLAN_PRICES } from '../config/pricing';
import { getCityMode } from '../utils/cityMode';
import { DashIcon, DashDialog } from './IgDashShell';
import '../styles/IgBilling.css';

const OPTIONS = [
  { plan: 'single', title: 'Single event', price: PLAN_PRICES.single, guests: 1000, note: 'Up to 1,000 guests for this event, for as long as it runs.' },
  { plan: 'large', title: 'Large event', price: PLAN_PRICES.large, guests: 5000, note: '1,001 to 5,000 guests for this event, for as long as it runs.' }
];

const reasonText = (plan) => {
  if (plan.reason === 'free_in_use') return 'The Free plan covers one upcoming event at a time. Upgrade this event to open registration.';
  if (plan.reason === 'hq_billed') return 'Your HQ activates plans for this city. Ask your HQ to cover this event.';
  return null;
};

// openRequest: raise this number to open the Upgrade window from elsewhere on the page.
function IgEventPlan({ preEventId, used, refreshKey, openRequest = 0 }) {
  const [plan, setPlan] = useState(null);
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState('single');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const managing = Boolean(getCityMode());

  useEffect(() => {
    if (managing || !preEventId) return undefined;
    let alive = true;
    getEventPlan(preEventId).then((data) => { if (alive) setPlan(data); }).catch(() => { if (alive) setPlan(null); });
    return () => { alive = false; };
  }, [preEventId, managing, refreshKey]);

  useEffect(() => {
    if (!openRequest || !plan?.canUpgrade) return;
    const first = OPTIONS.find((option) => plan.upgrades.includes(option.plan));
    if (!first) return;
    setChoice(first.plan);
    setError('');
    setOpen(true);
  }, [openRequest]); // eslint-disable-line react-hooks/exhaustive-deps

  if (managing || !plan) return null;

  const count = typeof used === 'number' ? Math.max(used, plan.used) : plan.used;
  const full = count >= plan.limit;
  const percent = plan.limit > 0 ? Math.min(100, Math.round((count / plan.limit) * 100)) : 100;
  const upgrades = OPTIONS.filter((option) => plan.upgrades.includes(option.plan));
  const note = reasonText(plan);

  const openUpgrade = () => {
    setChoice(upgrades[0]?.plan || 'single');
    setError('');
    setOpen(true);
  };

  const pay = async () => {
    setPaying(true);
    setError('');
    try {
      await goToCheckout({ plan: choice, preEventId });
    } catch (err) {
      setError(err.response?.data?.error || 'Could not start the payment. Please try again.');
      setPaying(false);
    }
  };

  return (
    <section className={`ig-db-card ig-bl-strip${full ? ' is-full' : ''}`} aria-label="Event plan">
      <div className="ig-bl-strip-main">
        <span className="ig-bl-plan-pill">{plan.planLabel} plan</span>
        <div className="ig-bl-strip-text">
          <strong>
            {plan.limit > 0
              ? `${count.toLocaleString()} of ${plan.limit.toLocaleString()} guests`
              : 'Registration is closed on this plan'}
          </strong>
          <span>{note || (full ? (upgrades.length > 0
            ? 'This event is full. New guests see "Registration is full" until you upgrade.'
            : <>This event is full. Need more than {plan.limit.toLocaleString()} guests? <Link to="/help">Talk to us</Link>.</>) : 'Guests already registered and check-in are never affected by the limit.')}</span>
        </div>
        {upgrades.length > 0 && plan.canUpgrade && (
          <button type="button" className="ig-db-btn-primary ig-bl-upgrade" onClick={openUpgrade}>Upgrade event</button>
        )}
      </div>
      {plan.limit > 0 && (
        <div className="ig-bl-meter" role="progressbar" aria-label="Guests used" aria-valuemin={0} aria-valuemax={plan.limit} aria-valuenow={count}>
          <span style={{ width: `${percent}%` }} />
        </div>
      )}

      {open && (
        <DashDialog
          tone="primary"
          icon={DashIcon.preEvents}
          title="Upgrade this event"
          cancelLabel="Cancel"
          confirmLabel={`Pay ${naira(OPTIONS.find((o) => o.plan === choice)?.price)}`}
          onCancel={() => setOpen(false)}
          onConfirm={pay}
          busy={paying}
        >
          <div className="ig-bl-choices" role="radiogroup" aria-label="Choose a plan">
            {upgrades.map((option) => (
              <button
                key={option.plan}
                type="button"
                role="radio"
                aria-checked={choice === option.plan}
                className={`ig-bl-choice${choice === option.plan ? ' is-on' : ''}`}
                onClick={() => setChoice(option.plan)}
              >
                <span className="ig-bl-choice-top"><strong>{option.title}</strong><em>{naira(option.price)}</em></span>
                <span>{option.note}</span>
              </button>
            ))}
          </div>
          <p className="ig-bl-fineprint">
            You'll pay on Nomba's secure page by card, bank transfer or USSD. One-time payment, no subscription.
            Hosting events often? <Link to="/billing">See the Recurring plan</Link>.
            {' '}Expecting more than 5,000 guests? <Link to="/help">Talk to us</Link>.
          </p>
          {error && <p className="ig-bl-error" role="alert">{error}</p>}
        </DashDialog>
      )}
    </section>
  );
}

export default IgEventPlan;
