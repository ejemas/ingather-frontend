// Nomba sends the organiser back here after paying (/billing/return?ref=ING-...).
// The server asks Nomba directly before anything switches on, so this page only waits and reports,
// then takes the organiser back to where they started.
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { getPayment, naira } from '../api/billingService';
import '../styles/IgBilling.css';

const CHECK_EVERY_MS = 5000;
const GIVE_UP_AFTER_MS = 2 * 60 * 1000;
const REDIRECT_AFTER_S = 4;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const formatDate = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' });
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${time}`;
};

const CheckIcon = (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path className="ig-br-check-path" d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const AlertIcon = (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 7v6" /><path d="M12 17h.01" /></svg>
);
const ClockIcon = (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
);
const LockIcon = (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>
);

function BillingReturn() {
  const [params] = useSearchParams();
  const reference = params.get('ref') || '';
  const [payment, setPayment] = useState(null);
  const [state, setState] = useState('checking'); // checking | paid | failed | waiting | error
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(REDIRECT_AFTER_S);
  const startedAt = useRef(Date.now());
  const navigate = useNavigate();
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;

  useEffect(() => {
    if (!reference) { setState('error'); setError('This link has no payment reference.'); return undefined; }
    let alive = true;
    let timer = null;
    const check = async () => {
      try {
        const data = await getPayment(reference);
        if (!alive) return;
        setPayment(data.payment);
        if (data.payment.status === 'paid') { setState('paid'); return; }
        if (data.payment.status === 'failed') { setState('failed'); return; }
        if (Date.now() - startedAt.current > GIVE_UP_AFTER_MS) { setState('waiting'); return; }
        timer = setTimeout(check, CHECK_EVERY_MS);
      } catch (err) {
        if (!alive) return;
        if (err.response?.status === 401) { setState('error'); setError('Sign in to Ingather to see this payment.'); return; }
        if (err.response?.status === 404) { setState('error'); setError('We could not find this payment on your account.'); return; }
        if (Date.now() - startedAt.current > GIVE_UP_AFTER_MS) { setState('waiting'); return; }
        timer = setTimeout(check, CHECK_EVERY_MS);
      }
    };
    check();
    return () => { alive = false; clearTimeout(timer); };
  }, [reference]);

  const back = payment?.preEventId ? `/pre-events/${payment.preEventId}` : '/billing';
  const backLabel = payment?.preEventId ? 'Go to your event' : 'Go to Plans & billing';

  // Paid: count down, then take the organiser back with a confirmation message.
  useEffect(() => {
    if (state !== 'paid' || !payment) return undefined;
    if (countdown <= 0) {
      toastRef.current.success(`Payment successful. ${payment.planLabel} is now active.`);
      navigate(back, { replace: true });
      return undefined;
    }
    const timer = setTimeout(() => setCountdown((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [state, payment, countdown, back, navigate]);

  const copy = {
    checking: { kicker: 'Payment in progress', title: 'Confirming your payment', text: 'We\'re checking with Nomba. This usually takes a few seconds, so please keep this page open.' },
    paid: { kicker: 'Payment successful', title: 'You\'re all set', text: payment ? `${payment.planLabel} is now active${payment.preEventTitle ? ` for ${payment.preEventTitle}` : ''}. We've emailed your receipt.` : '' },
    failed: { kicker: 'Payment not completed', title: 'Your payment didn\'t go through', text: 'No money was taken for this attempt. You can try again with another card or by bank transfer.' },
    waiting: { kicker: 'Still confirming', title: 'Waiting for Nomba to confirm', text: 'Bank transfers can take a few minutes. Your plan switches on by itself once Nomba confirms, and we\'ll email your receipt. You can safely leave this page.' },
    error: { kicker: 'Something went wrong', title: 'We couldn\'t open this payment', text: error }
  }[state];

  const steps = [
    { label: 'Payment made on Nomba', done: true },
    { label: 'Confirmed with Nomba', done: state === 'paid', active: state === 'checking' || state === 'waiting' },
    { label: 'Plan activated', done: state === 'paid' }
  ];

  return (
    <main className="ig-br">
      <div className="ig-br-wrap">
        <Link to="/dashboard" className="ig-br-logo" aria-label="Ingather dashboard">
          <img src="/ingather-logo.png" alt="Ingather" />
        </Link>

        <section className={`ig-br-card is-${state}`} aria-live="polite">
          <div className={`ig-br-badge is-${state}`} aria-hidden="true">
            {state === 'checking' && <span className="ig-br-ring" />}
            {state === 'paid' && CheckIcon}
            {(state === 'failed' || state === 'error') && AlertIcon}
            {state === 'waiting' && ClockIcon}
          </div>

          <span className={`ig-br-kicker is-${state}`}>{copy.kicker}</span>
          <h1>{copy.title}</h1>
          <p className="ig-br-text">{copy.text}</p>

          {state !== 'error' && state !== 'failed' && (
            <ol className="ig-br-steps">
              {steps.map((step) => (
                <li key={step.label} className={step.done ? 'is-done' : step.active ? 'is-active' : ''}>
                  <span className="ig-br-step-dot" aria-hidden="true" />
                  <span>{step.label}</span>
                  <em className="ig-br-sr">{step.done ? '(done)' : step.active ? '(in progress)' : '(waiting)'}</em>
                </li>
              ))}
            </ol>
          )}

          {payment && (
            <dl className="ig-br-summary">
              <div><dt>Plan</dt><dd>{payment.planLabel}</dd></div>
              {payment.preEventTitle && <div><dt>Event</dt><dd>{payment.preEventTitle}</dd></div>}
              {payment.periodEnd && state === 'paid' && <div><dt>Active until</dt><dd>{formatDate(payment.periodEnd).split(',')[0]}</dd></div>}
              <div><dt>Amount</dt><dd className="is-amount">{naira(payment.amount)}</dd></div>
              {payment.paidAt && <div><dt>Paid</dt><dd>{formatDate(payment.paidAt)}</dd></div>}
              <div><dt>Reference</dt><dd className="is-ref">{payment.reference}</dd></div>
            </dl>
          )}

          <div className="ig-br-actions">
            {state === 'paid' && (
              <>
                <Link className="ig-br-btn is-primary" to={back} replace>{backLabel}</Link>
                <span className="ig-br-countdown">Taking you back in {countdown}s</span>
              </>
            )}
            {state === 'failed' && <Link className="ig-br-btn is-primary" to={back}>Try again</Link>}
            {(state === 'waiting' || state === 'error') && <Link className="ig-br-btn is-primary" to="/billing">Go to Plans & billing</Link>}
            {state === 'checking' && <Link className="ig-br-btn is-quiet" to={back}>Back to Ingather</Link>}
          </div>
        </section>

        <p className="ig-br-secure">{LockIcon}Payments are processed securely by Nomba</p>
      </div>
    </main>
  );
}

export default BillingReturn;
