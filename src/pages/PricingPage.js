// Pricing (Jan 2027): /pricing, linked from the landing page footer. Uses the landing page's frame,
// headings, FAQ, call to action and footer.
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SignupIntentModal from '../components/SignupIntentModal';
import { PLAN_PRICES } from '../config/pricing';
import { MAX_TICKET_PRICE, MAX_TICKET_QUANTITY, MIN_TICKET_PRICE, naira, readWholeNumber, ticketAmounts } from '../utils/ticketFees';
import '../styles/IgLanding.css';
import '../styles/IgPricing.css';

const MAX_CITIES = 40;
const count = (value, one, many) => `${value.toLocaleString('en-NG')} ${value === 1 ? one : many}`;
// Adds commas while a number is typed; anything else stays as typed so the message below can explain it.
const withCommas = (value) => {
  const number = readWholeNumber(value);
  return number === '' || Number.isNaN(number) ? value : number.toLocaleString('en-NG');
};

const B = ({ children }) => <strong>{children}</strong>;
const EVENT_DP = 'Personalized event DP';
const LINK = 'Personalized RSVP link';

const PLANS = [
  { name: 'Free', price: naira(0), per: 'always', best: 'Best for small events and trying Ingather', button: 'Start for free',
    rows: [<><B>100</B> guests</>, <><B>100</B> RSVP QR passes</>, <><B>1</B> upcoming event at a time</>, 'No event DP', 'No personalized link'], without: 3 },
  { name: 'Single event', price: naira(PLAN_PRICES.single), per: 'one payment', best: 'Best for one event with a bigger crowd', button: 'Choose Single',
    rows: [<><B>1,000</B> guests</>, <><B>1,000</B> RSVP QR passes</>, <><B>1</B> event</>, EVENT_DP, LINK] },
  { name: 'Large event', price: naira(PLAN_PRICES.large), per: 'one payment', best: 'Best for conferences and concerts', button: 'Choose Large', look: 'hot', badge: 'Most popular',
    rows: [<><B>5,000</B> guests</>, <><B>5,000</B> RSVP QR passes</>, <><B>1</B> event</>, EVENT_DP, LINK] },
  { name: 'Recurring', price: naira(PLAN_PRICES.recurring), per: 'a month', best: 'Best for weekly services and meetups', button: 'Choose Recurring', to: '/billing',
    rows: [<><B>1,000</B> guests at each event</>, <><B>1,000</B> RSVP QR passes per event</>, <><B>Unlimited</B> events</>, EVENT_DP, LINK] },
  { name: 'Over 5,000 guests', price: 'Talk to us', per: '', best: 'For stadiums, crusades and festivals', button: 'Contact us', look: 'plain', contact: true,
    rows: [<><B>5,000+</B> guests</>, <><B>5,000+</B> RSVP QR passes</>, 'A price for your event', EVENT_DP, LINK] }
];

const FAQS = [
  { q: 'Do I need a plan to sell tickets?', a: 'No. The ticket fee covers guests who buy a ticket. If the same event also gives out more than 100 free tickets, choose a plan for those guests.' },
  { q: 'What happens when I reach my guest limit?', a: 'New RSVPs pause until you upgrade. Guests who already registered keep their passes, and check-in works as normal.' },
  { q: 'If I refund a ticket, do I get the fee back?', a: 'No. The ticket fee is not refunded. Your guest gets the ticket price back in about 7 days.' }
];

function PlanCard({ plan, onChoose }) {
  const className = `ig-pr-card${plan.look ? ` is-${plan.look}` : ''}`;
  return (
    <article className={className}>
      {plan.badge && <span className="ig-pr-badge">{plan.badge}</span>}
      <div className="ig-pr-card-head">
        <h3>{plan.name}</h3>
        <div className="ig-pr-price">{plan.price}</div>
        <div className="ig-pr-per">{plan.per}</div>
        <p>{plan.best}</p>
      </div>
      <ul>
        {plan.rows.map((row, index) => (
          <li key={index} className={plan.without !== undefined && index >= plan.without ? 'is-off' : undefined}><span>{row}</span></li>
        ))}
      </ul>
      {plan.contact
        ? <Link to="/contact" className="ig-pr-btn">{plan.button}</Link>
        : <button type="button" className="ig-pr-btn" onClick={() => onChoose(plan.to)}>{plan.button}</button>}
    </article>
  );
}

function FeeCalculator() {
  const [price, setPrice] = useState('5,000');
  const [quantity, setQuantity] = useState('100');
  const [payer, setPayer] = useState('guest');

  const typedPrice = readWholeNumber(price);
  const typedQuantity = readWholeNumber(quantity);
  let problem = '';
  if (Number.isNaN(typedPrice)) problem = 'Use whole Naira for the price, like 5000.';
  else if (typedPrice > 0 && typedPrice < MIN_TICKET_PRICE) problem = `The lowest ticket price is ${naira(MIN_TICKET_PRICE)}.`;
  else if (typedPrice > MAX_TICKET_PRICE) problem = `The highest ticket price is ${naira(MAX_TICKET_PRICE)}.`;
  else if (Number.isNaN(typedQuantity)) problem = 'Use a whole number of tickets, like 100.';
  else if (typedQuantity > MAX_TICKET_QUANTITY) problem = `The most tickets you can list is ${MAX_TICKET_QUANTITY.toLocaleString('en-NG')}.`;

  const amount = problem ? 0 : typedPrice || 0;
  const tickets = problem ? 0 : typedQuantity || 0;
  const { fee, guestPays, organiserGets } = ticketAmounts(amount, payer);

  return (
    <div className="ig-pr-calc">
      <div className="ig-pr-calc-form">
        <div>
          <h2 id="ig-pr-fee">Selling tickets?</h2>
          <p><strong>5% + ₦100 per ticket.</strong> Payment processing included. Tickets of ₦2,000 or less skip the ₦100.</p>
        </div>
        <div className="ig-pr-fields">
          <div className="ig-pr-field">
            <label htmlFor="ig-pr-price">Ticket price</label>
            <div className="ig-pr-input">
              <span aria-hidden="true">₦</span>
              <input id="ig-pr-price" inputMode="numeric" autoComplete="off" maxLength={12} value={price} onChange={(event) => setPrice(withCommas(event.target.value))} aria-describedby="ig-pr-problem" />
            </div>
          </div>
          <div className="ig-pr-field">
            <label htmlFor="ig-pr-quantity">Tickets to sell</label>
            <div className="ig-pr-input">
              <input id="ig-pr-quantity" inputMode="numeric" autoComplete="off" maxLength={10} value={quantity} onChange={(event) => setQuantity(withCommas(event.target.value))} aria-describedby="ig-pr-problem" />
            </div>
          </div>
        </div>
        <p id="ig-pr-problem" className="ig-pr-problem" role="status">{problem}</p>
        <div className="ig-pr-field">
          <span id="ig-pr-payer" className="ig-pr-label">Who pays the fee?</span>
          <div className="ig-pr-switch" role="group" aria-labelledby="ig-pr-payer">
            <button type="button" aria-pressed={payer === 'guest'} onClick={() => setPayer('guest')}>My guests</button>
            <button type="button" aria-pressed={payer === 'organiser'} onClick={() => setPayer('organiser')}>I'll pay it</button>
          </div>
          <span className="ig-pr-hint">{payer === 'guest' ? 'The fee is added at checkout. You receive the full ticket price.' : 'Guests pay only the ticket price. The fee comes out of your sales.'}</span>
        </div>
      </div>

      <div className="ig-pr-calc-sum">
        <span className="ig-pr-label">For each ticket</span>
        <dl>
          <div><dt>Ticket price</dt><dd>{naira(amount)}</dd></div>
          <div><dt>Ingather fee</dt><dd>{naira(fee)}</dd></div>
          <div><dt>Payment processing</dt><dd className="is-included">Included</dd></div>
          <div className="is-total"><dt>Your guest pays</dt><dd>{naira(guestPays)}</dd></div>
          <div className="is-total"><dt>You receive</dt><dd>{naira(organiserGets)}</dd></div>
        </dl>
        <div className="ig-pr-total" aria-live="polite">
          <span>You receive from {count(tickets, 'ticket', 'tickets')}</span>
          <strong>{naira(organiserGets * tickets)}</strong>
        </div>
      </div>
      <div className="ig-pr-mark" aria-hidden="true"><img src="/ingather-wordmark.png" alt="" /></div>
    </div>
  );
}

function PricingPage() {
  const navigate = useNavigate();
  const [cities, setCities] = useState(3);
  const [showSignup, setShowSignup] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.title = 'Pricing | Ingather';
    window.scrollTo?.({ top: 0, left: 0, behavior: 'instant' });
  }, []);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  // Signed-in organisers go straight to the right page; everyone else creates an account first.
  const choose = (to = '/pre-events/create') => {
    setMenuOpen(false);
    let signedIn = false;
    try { signedIn = Boolean(localStorage.getItem('token')); } catch (error) { /* storage blocked: treat as signed out */ }
    if (signedIn) navigate(to);
    else setShowSignup(true);
  };

  const cityText = count(cities, 'city', 'cities');
  const hqPlans = [
    { name: 'HQ Event', price: naira(PLAN_PRICES.hqEventBase + PLAN_PRICES.hqEventCityStandard * cities), per: `one payment for ${cityText}`, best: 'Best for one event held in many cities', button: 'Choose HQ Event', to: '/billing',
      rows: [<><B>{naira(PLAN_PRICES.hqEventBase)}</B> for HQ</>, <><B>{naira(PLAN_PRICES.hqEventCityStandard)}</B> for each city, up to 1,000 guests</>, <><B>{naira(PLAN_PRICES.hqEventCityLarge)}</B> for each city, up to 5,000 guests</>, <><B>1</B> event across every city</>] },
    { name: 'HQ Monthly', price: naira(PLAN_PRICES.hqMonthlyBase + PLAN_PRICES.hqMonthlyPerCity * cities), per: `a month for ${cityText}`, best: 'Best for programmes that run all year', button: 'Choose HQ Monthly', to: '/billing', look: 'hot',
      rows: [<><B>{naira(PLAN_PRICES.hqMonthlyBase)}</B> a month for HQ</>, <><B>{naira(PLAN_PRICES.hqMonthlyPerCity)}</B> a month for each city</>, <><B>1,000</B> guests at each event</>, <><B>Unlimited</B> events in every city</>] }
  ];

  const menu = [['/#features', 'Features'], ['/#how', 'How it Works'], ['/discover', 'Discover'], ['/#faq', 'FAQs']];

  return (
    <div className="ig-lp ig-pr">
      <div className="ig-lp-frame">
        <div className="ig-lp-col">
          <div className="ig-lp-navwrap">
            <nav className="ig-lp-nav" aria-label="Main">
              <Link to="/" className="ig-lp-brand" aria-label="Ingather home"><img src="/ingather-logo.png" alt="Ingather" /></Link>
              <div className="ig-lp-navlinks">
                {menu.map(([to, label]) => <Link key={to} to={to} data-label={label}>{label}</Link>)}
              </div>
              <div className="ig-lp-navend">
                <Link to="/login" className="ig-lp-navlogin">Log in</Link>
                <button type="button" className="ig-lp-navcta" onClick={() => choose()}>Get Started</button>
              </div>
              <button type="button" className="ig-lp-burger" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>
                <span className="ig-lp-burger-icon" key={menuOpen ? 'x' : 'bars'}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d={menuOpen ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} /></svg>
                </span>
              </button>
            </nav>
            {menuOpen && (
              <>
                <div className="ig-lp-backdrop" onClick={() => setMenuOpen(false)} aria-hidden="true" />
                <div className="ig-lp-menu">
                  <nav aria-label="Menu">{menu.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}</nav>
                  <div className="ig-lp-menu-rule" />
                  <div className="ig-lp-menu-ctas"><button type="button" className="ig-lp-menu-secondary" onClick={() => navigate('/login')}>Log in</button></div>
                </div>
              </>
            )}
          </div>

          <main>
            <section className="ig-pr-hero">
              <h1>Know the price before you <span className="ig-lp-mark">publish</span></h1>
              <p>Start free with up to 100 guests. Pay for a bigger event only when you need it. When you sell tickets, we take a small fee on each one.</p>
            </section>

            <section className="ig-pr-fee" aria-labelledby="ig-pr-fee">
              <FeeCalculator />
              <div className="ig-pr-facts">
                <p><strong>Paid every Monday</strong>80% of your sales up to Sunday night. The last 20% comes the Monday after your event.</p>
                <p><strong>No plan needed for paid tickets</strong>Guests who buy a ticket don't count towards your plan's guest limit. Free tickets do.</p>
                <p><strong>Bank transfer charge</strong>The transfer charge comes out of each payout, so the amount that lands is slightly less.</p>
              </div>
            </section>

            <section className="ig-pr-sec" aria-labelledby="ig-pr-plans">
              <div className="ig-pr-head">
                <h2 id="ig-pr-plans" className="ig-lp-h2 is-left">Plans for free events</h2>
                <p>Start free. When more people want to come, choose a plan by the number of guests you expect.</p>
              </div>
              <div className="ig-pr-plans">{PLANS.map((plan) => <PlanCard key={plan.name} plan={plan} onChoose={choose} />)}</div>
              <p className="ig-pr-every">Every plan comes with your own RSVP questions, a live event page, QR check-in, the attendance dashboard and a guest list you can download.</p>
            </section>

            <section className="ig-pr-sec ig-pr-hq" aria-labelledby="ig-pr-hq">
              <div className="ig-pr-hq-side">
                <div className="ig-pr-head">
                  <h2 id="ig-pr-hq" className="ig-lp-h2 is-left">Running it in several cities?</h2>
                  <p>HQ pays for every city. Each city runs its own RSVPs and check-in, and HQ sees them all together. Event DPs and personalized links are included.</p>
                </div>
                <div className="ig-pr-field">
                  <span id="ig-pr-cities" className="ig-pr-label">How many cities?</span>
                  <div className="ig-pr-stepper" role="group" aria-labelledby="ig-pr-cities">
                    <button type="button" aria-label="One fewer city" disabled={cities <= 1} onClick={() => setCities((n) => Math.max(1, n - 1))}>−</button>
                    <span aria-live="polite">{cities}</span>
                    <button type="button" aria-label="One more city" disabled={cities >= MAX_CITIES} onClick={() => setCities((n) => Math.min(MAX_CITIES, n + 1))}>+</button>
                  </div>
                </div>
              </div>
              <div className="ig-pr-hq-plans">{hqPlans.map((plan) => <PlanCard key={plan.name} plan={plan} onChoose={choose} />)}</div>
            </section>

            <section className="ig-lp-sec ig-lp-faq ig-pr-faq">
              <div className="ig-lp-faq-head"><h2 className="ig-lp-h2 is-left is-bold">Questions about paying</h2></div>
              <div className="ig-lp-faq-list">
                {FAQS.map((item, index) => (
                  <details key={item.q} open={index === 0}>
                    <summary>
                      {item.q}
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                    </summary>
                    <p>{item.a}</p>
                  </details>
                ))}
              </div>
            </section>

            <section className="ig-lp-ctawrap">
              <div className="ig-lp-cta">
                <img src="/landing/cta.jpg" alt="" loading="lazy" />
                <div className="ig-lp-cta-glow" aria-hidden="true" />
                <h2>Your first event is free</h2>
                <p>Create your RSVP page today. Upgrade only if more than 100 guests say yes.</p>
                <button type="button" className="ig-lp-btn-white" onClick={() => choose()}>Get Started Free</button>
              </div>
            </section>
          </main>

          <footer className="ig-lp-foot">
            <img className="ig-lp-foot-mark" src="/ingather-logo.png" alt="" aria-hidden="true" />
            <div className="ig-lp-foot-top">
              <div className="ig-lp-foot-about">
                <img src="/ingather-logo.png" alt="Ingather" />
                <p>Ingather helps organizers run RSVPs, QR check-ins and live attendance for every kind of gathering.</p>
              </div>
            </div>
            <div className="ig-lp-foot-cols">
              <div>
                <span>Product</span>
                <Link to="/#features">Features</Link>
                <Link to="/#how">How it Works</Link>
                <Link to="/pricing" aria-current="page" className="is-here">Pricing</Link>
                <Link to="/#faq">FAQs</Link>
              </div>
              <div>
                <span>Events</span>
                <Link to="/discover">Discover</Link>
                <Link to="/login">Log in</Link>
                <Link to="/register">Get Started</Link>
              </div>
              <div>
                <span>Built For</span>
                <em>Tech Meetups</em>
                <em>Conferences</em>
                <em>Churches</em>
              </div>
            </div>
            <div className="ig-lp-foot-base">
              <span>&copy; {new Date().getFullYear()} Ingather. All rights reserved.</span>
              <span className="ig-lp-foot-legal">
                <Link to="/privacy">Privacy</Link>
                <Link to="/terms">Terms</Link>
                <Link to="/contact">Contact</Link>
                <span>Made in Nigeria</span>
              </span>
            </div>
          </footer>
        </div>
      </div>

      {showSignup && <SignupIntentModal onClose={() => setShowSignup(false)} onSelect={(intent) => navigate(`/register?type=${intent}`)} />}
    </div>
  );
}

export default PricingPage;
