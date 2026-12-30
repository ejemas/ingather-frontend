// Plans & billing (Dec 2026): the organiser's plan, monthly plans, HQ plans and payment history.
// Single and Large event upgrades are bought from each RSVP page (Upgrade event).
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import IgDashShell from '../components/IgDashShell';
import { getDashboardBootstrap } from '../api/programService';
import { getBillingSummary, getHqPages, goToCheckout, naira } from '../api/billingService';
import { useEventTemplate } from '../context/EventTemplateContext';
import { localToday } from '../utils/dashboardFormat';
import '../styles/IgBilling.css';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
const STATUS_TEXT = { paid: 'Paid', failed: 'Failed' };
const PAYMENTS_STEP = 5;

function Billing() {
  const { template } = useEventTemplate() || {};
  const [boot, setBoot] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [paying, setPaying] = useState('');
  const [payError, setPayError] = useState('');
  const [hqPages, setHqPages] = useState(null);
  const [picks, setPicks] = useState({}); // cityId -> { preEventId, size }
  const [shownPayments, setShownPayments] = useState(PAYMENTS_STEP);

  useEffect(() => {
    let alive = true;
    const today = localToday();
    getDashboardBootstrap(today, today, today).then((data) => { if (alive) setBoot(data); }).catch(() => {});
    setLoadError('');
    getBillingSummary()
      .then((data) => {
        if (!alive) return;
        setSummary(data);
        if (data.isHq) getHqPages().then((pages) => { if (alive) setHqPages(pages.cities || []); }).catch(() => { if (alive) setHqPages([]); });
      })
      .catch((err) => { if (alive) setLoadError(err.response?.data?.error || 'Your plan did not load. Please try again.'); });
    return () => { alive = false; };
  }, [reloadKey]);

  const church = boot?.church ? { name: boot.church.churchName, email: boot.church.email, logoUrl: boot.church.logoUrl } : null;
  const stats = boot?.stats;
  const prices = summary?.prices;

  const hqItems = useMemo(() => Object.entries(picks)
    .filter(([, pick]) => pick && pick.preEventId)
    .map(([, pick]) => ({ preEventId: Number(pick.preEventId), size: pick.size || 'standard' })), [picks]);
  const hqEventTotal = prices
    ? hqItems.reduce((sum, item) => sum + (item.size === 'large' ? prices.hqEventCityLarge : prices.hqEventCityStandard), prices.hqEventBase)
    : 0;

  const pay = async (key, body) => {
    setPaying(key);
    setPayError('');
    try {
      await goToCheckout(body);
    } catch (err) {
      setPayError(err.response?.data?.error || 'Could not start the payment. Please try again.');
      setPaying('');
    }
  };

  const currentLabel = summary?.hqMonthly?.active ? 'HQ Monthly' : summary?.recurring?.active ? 'Recurring' : 'Free';
  const activeUntil = summary?.hqMonthly?.active ? summary.hqMonthly.endsAt : summary?.recurring?.endsAt;

  let body;
  if (loadError) {
    body = (
      <div className="ig-db-card ig-db-error" role="alert">
        <strong>Your plan didn't load</strong>
        <span>{loadError}</span>
        <button type="button" className="ig-db-btn-ink" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>
      </div>
    );
  } else if (!summary) {
    body = <div className="ig-bl-loading" aria-busy="true" aria-label="Loading your plan"><span /><span /></div>;
  } else {
    const busy = Boolean(paying);
    body = (
      <>
        {!summary.paymentsReady && (
          <div className="ig-db-card ig-bl-note" role="status">Payments are being set up. You'll be able to upgrade here very soon.</div>
        )}
        {payError && <div className="ig-db-card ig-bl-note is-error" role="alert">{payError}</div>}

        <section className="ig-db-card ig-bl-current" aria-labelledby="ig-bl-current-title">
          <span className="ig-bl-plan-pill">Current plan</span>
          <h2 id="ig-bl-current-title">{currentLabel}</h2>
          <p>
            {summary.isCity
              ? 'Your HQ manages plans for this city. Your events are covered when your HQ pays for HQ Monthly or an HQ Event.'
              : activeUntil
                ? `Active until ${shortDate(activeUntil)}. Every event can take up to ${summary.limits.monthly.toLocaleString()} guests.`
                : `One upcoming event at a time, up to ${summary.limits.free} guests. Upgrade a single event from its RSVP page, or choose Recurring if you host often.`}
          </p>
        </section>

        {!summary.isCity && (
          <div className="ig-bl-grid">
            <article className="ig-db-card ig-bl-card">
              <span className="ig-bl-card-head"><strong>Single or Large event</strong><em>{naira(prices.single)} / {naira(prices.large)}</em></span>
              <p>
                Single covers up to {summary.limits.single.toLocaleString()} guests and Large up to {summary.limits.large.toLocaleString()}, for one event, for as long as it runs. One-time payment.
                {' '}Expecting more than {summary.limits.large.toLocaleString()}? <Link to="/help">Talk to us</Link>.
              </p>
              <Link className="ig-db-btn-ghost ig-bl-cta" to="/pre-events">Choose an event to upgrade</Link>
            </article>

            <article className={`ig-db-card ig-bl-card${summary.recurring.active ? ' is-on' : ''}`}>
              <span className="ig-bl-card-head"><strong>Recurring</strong><em>{naira(prices.recurring)} / month</em></span>
              <p>Unlimited events in the month, up to {summary.limits.monthly.toLocaleString()} guests each. Paying early adds a month on the end, so no days are lost.</p>
              {summary.recurring.active && <span className="ig-bl-active">Active until {shortDate(summary.recurring.endsAt)}</span>}
              <button type="button" className="ig-db-btn-primary ig-bl-cta" disabled={busy || !summary.paymentsReady} onClick={() => pay('recurring', { plan: 'recurring' })}>
                {paying === 'recurring' ? 'Opening Nomba…' : summary.recurring.active ? `Renew for ${naira(prices.recurring)}` : `Pay ${naira(prices.recurring)}`}
              </button>
            </article>

            {summary.isHq && (
              <article className={`ig-db-card ig-bl-card${summary.hqMonthly.active ? ' is-on' : ''}`}>
                <span className="ig-bl-card-head"><strong>HQ Monthly</strong><em>{naira(prices.hqMonthlyBase + prices.hqMonthlyPerCity * summary.cityCount)} / month</em></span>
                <p>
                  {naira(prices.hqMonthlyBase)} for HQ plus {naira(prices.hqMonthlyPerCity)} for each of your {summary.cityCount} {summary.cityCount === 1 ? 'city' : 'cities'}.
                  Unlimited events at HQ and in every city, up to {summary.limits.monthly.toLocaleString()} guests each. Best when you run multi-city events every month.
                </p>
                {summary.hqMonthly.active && <span className="ig-bl-active">Active until {shortDate(summary.hqMonthly.endsAt)}</span>}
                <button type="button" className="ig-db-btn-primary ig-bl-cta" disabled={busy || !summary.paymentsReady} onClick={() => pay('hq_monthly', { plan: 'hq_monthly' })}>
                  {paying === 'hq_monthly' ? 'Opening Nomba…' : `${summary.hqMonthly.active ? 'Renew' : 'Pay'} ${naira(prices.hqMonthlyBase + prices.hqMonthlyPerCity * summary.cityCount)}`}
                </button>
              </article>
            )}
          </div>
        )}

        {summary.isHq && (
          <section className="ig-db-card ig-bl-hqevent" aria-labelledby="ig-bl-hqevent-title">
            <span className="ig-db-card-title">
              <strong id="ig-bl-hqevent-title">HQ Event</strong>
              <span>
                One event across your cities: {naira(prices.hqEventBase)} for HQ, plus {naira(prices.hqEventCityStandard)} for each city with up to {summary.limits.single.toLocaleString()} guests,
                or {naira(prices.hqEventCityLarge)} for up to {summary.limits.large.toLocaleString()}. Pick each city's RSVP page for this event.
              </span>
            </span>
            {hqPages === null ? (
              <div className="ig-bl-loading" aria-busy="true"><span /></div>
            ) : (
              <div className="ig-bl-hq-list">
                {hqPages.map((city) => {
                  const pick = picks[city.cityId] || {};
                  return (
                    <div key={city.cityId} className="ig-bl-hq-row">
                      <strong className="ig-bl-hq-city">{city.cityName}</strong>
                      {city.pages.length === 0 ? (
                        <span className="ig-bl-hq-empty">No upcoming RSVP page yet</span>
                      ) : (
                        <>
                          <select
                            className="ig-pd-select"
                            aria-label={`RSVP page for ${city.cityName}`}
                            value={pick.preEventId || ''}
                            onChange={(event) => setPicks((prev) => ({ ...prev, [city.cityId]: { ...prev[city.cityId], preEventId: event.target.value } }))}
                          >
                            <option value="">Not included</option>
                            {city.pages.map((page) => (
                              <option key={page.id} value={page.id}>{page.title} · {shortDate(page.eventDate)}{page.limit > 0 ? ` (${page.planLabel}, ${page.limit.toLocaleString()} guests)` : ''}</option>
                            ))}
                          </select>
                          <select
                            className="ig-pd-select"
                            aria-label={`Guests for ${city.cityName}`}
                            value={pick.size || 'standard'}
                            disabled={!pick.preEventId}
                            onChange={(event) => setPicks((prev) => ({ ...prev, [city.cityId]: { ...prev[city.cityId], size: event.target.value } }))}
                          >
                            <option value="standard">{summary.limits.single.toLocaleString()} guests · {naira(prices.hqEventCityStandard)}</option>
                            <option value="large">{summary.limits.large.toLocaleString()} guests · {naira(prices.hqEventCityLarge)}</option>
                          </select>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <div className="ig-bl-hq-foot">
              <span>{hqItems.length === 0 ? 'Choose at least one city.' : <>{hqItems.length} {hqItems.length === 1 ? 'city' : 'cities'} · Total <strong>{naira(hqEventTotal)}</strong></>}</span>
              <button type="button" className="ig-db-btn-primary" disabled={busy || hqItems.length === 0 || !summary.paymentsReady} onClick={() => pay('hq_event', { plan: 'hq_event', items: hqItems })}>
                {paying === 'hq_event' ? 'Opening Nomba…' : `Pay ${naira(hqEventTotal)}`}
              </button>
            </div>
          </section>
        )}

        <section className="ig-db-card ig-bl-history" aria-labelledby="ig-bl-history-title">
          <span className="ig-db-card-title"><strong id="ig-bl-history-title">Payments</strong><span>Receipts are emailed to {church?.email || 'your account email'}. Bank transfers can take a few minutes to confirm.</span></span>
          {summary.payments.length === 0 ? (
            <p className="ig-bl-empty">No payments yet.</p>
          ) : (
            <ul className="ig-bl-pay-list">
              {summary.payments.slice(0, shownPayments).map((payment) => (
                <li key={payment.reference}>
                  <span className="ig-bl-pay-main">
                    <strong>{payment.planLabel}{payment.preEventTitle ? ` · ${payment.preEventTitle}` : ''}</strong>
                    <span>{shortDate(payment.paidAt || payment.createdAt)} · {payment.reference}</span>
                  </span>
                  <span className="ig-bl-pay-amount">{naira(payment.amount)}</span>
                  <span className={`ig-bl-status is-${payment.status}`}>{STATUS_TEXT[payment.status] || payment.status}</span>
                </li>
              ))}
            </ul>
          )}
          {summary.payments.length > shownPayments && (
            <button type="button" className="ig-db-btn-ghost ig-bl-more" onClick={() => setShownPayments((n) => n + PAYMENTS_STEP * 2)}>
              Show more ({summary.payments.length - shownPayments} more)
            </button>
          )}
        </section>
      </>
    );
  }

  return (
    <IgDashShell
      active="billing"
      crumb="Plans & billing"
      church={church}
      counts={{ preEvents: stats?.preEventCount || 0, events: stats?.totalProgramsAllTime || 0 }}
      unreadCount={boot?.unreadCount || 0}
      live={stats?.live || null}
      template={template}
    >
      <div className="ig-db-page ig-bl-page">
        <section className="ig-pe-hero">
          <div className="ig-pe-hero-text">
            <span className="ig-pe-kicker"><span>Billing</span>Plans and payments</span>
            <h1>Plans & <span className="ig-db-title-mark">billing</span></h1>
            <p>Start free. Pay for an event when it grows, or a monthly plan if you host often. Every paid plan includes "I'll be attending" flyers, with no watermark. Payments are processed securely by Nomba.</p>
          </div>
        </section>
        {body}
      </div>
    </IgDashShell>
  );
}

export default Billing;
