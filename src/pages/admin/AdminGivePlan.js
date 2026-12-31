// Gives an organiser a plan with no payment (owners only). Asks for the authenticator code.
import React, { useEffect, useState } from 'react';
import { adminData, adminErrorMessage } from '../../api/adminApi';
import { CodeField, Dialog, shortDate, useSearch } from './AdminShared';

const PLANS = [['large', 'Large event, 5,000 guests'], ['single', 'Single event, 1,000 guests'], ['recurring', 'Recurring, every event'], ['hq_monthly', 'HQ Monthly, every city']];

export default function AdminGivePlan({ organiserId = null, startPlan = 'large', startEvent = '', onClose, onDone }) {
  const { query, setQuery, search } = useSearch();
  const [found, setFound] = useState(null);
  const [organiser, setOrganiser] = useState(null);
  const [plan, setPlan] = useState(startPlan);
  const [eventId, setEventId] = useState(startEvent ? String(startEvent) : '');
  const [months, setMonths] = useState('1');
  const [note, setNote] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const forEvent = plan === 'large' || plan === 'single';

  useEffect(() => {
    if (!organiserId) return undefined;
    let alive = true;
    adminData.planOrganisers({ id: organiserId }).then(({ data }) => { if (alive) setOrganiser(data.organisers[0] || null); })
      .catch((err) => { if (alive) setError(adminErrorMessage(err)); });
    return () => { alive = false; };
  }, [organiserId]);
  useEffect(() => {
    if (organiser || search.length < 2) { setFound(null); return undefined; }
    let alive = true;
    adminData.planOrganisers({ q: search }).then(({ data }) => { if (alive) setFound(data.organisers); }).catch((err) => { if (alive) setError(adminErrorMessage(err)); });
    return () => { alive = false; };
  }, [search, organiser]);

  const submit = async (event) => {
    event.preventDefault();
    if (!organiser) { setError('Choose an organiser.'); return; }
    if (forEvent && !eventId) { setError('Choose which event it is for.'); return; }
    if (!note.trim()) { setError('Write why you are giving it.'); return; }
    if (code.length !== 6) { setError('Type all 6 digits of the code.'); return; }
    setBusy(true);
    setError('');
    try {
      const { data } = await adminData.givePlan({ churchId: organiser.id, plan, note: note.trim(), code, ...(forEvent ? { preEventId: Number(eventId) } : { months: Number(months) }) });
      onDone(`${data.organiser} now has ${data.what}. We've emailed them.`);
    } catch (err) {
      setError(adminErrorMessage(err, 'Could not give this plan. Nothing changed.'));
      setCode('');
      setBusy(false);
    }
  };

  return (
    <Dialog title="Give a plan for free" onClose={onClose} busy={busy}>
      <form className="ig-ad-in-form" onSubmit={submit} noValidate>
        <p>It turns on straight away, with no payment. They get an email saying Ingather gave it to them.</p>
        {organiser ? (
          <div className="ig-ad-field">Organiser
            <span className="ig-ad-mo-picked"><span><strong>{organiser.name}</strong><small>{organiser.email}</small></span>
              {organiserId ? null : <button type="button" className="ig-ad-link ig-ad-link-orange" onClick={() => { setOrganiser(null); setEventId(''); }}>Change</button>}</span>
          </div>
        ) : organiserId ? <span className="ig-ad-skel" style={{ display: 'block', height: 60 }} /> : (
          <div className="ig-ad-mo-pick">
            <label className="ig-ad-field">Organiser
              <input className="ig-ad-input" value={query} autoFocus onChange={(event) => { setQuery(event.target.value); setError(''); }} placeholder="Search name or email" />
            </label>
            {found ? (
              <ul className="ig-ad-mo-found">
                {found.map((item) => <li key={item.id}><button type="button" onClick={() => { setOrganiser(item); setError(''); }}><strong>{item.name}</strong><small>{item.email}</small></button></li>)}
                {found.length ? null : <li className="ig-ad-mo-none">Nobody matches “{search}”.</li>}
              </ul>
            ) : null}
          </div>
        )}
        <label className="ig-ad-field">Plan
          <select className="ig-ad-input" value={plan} onChange={(event) => { setPlan(event.target.value); setError(''); }}>
            {PLANS.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
        </label>
        {forEvent ? (
          <label className="ig-ad-field">Event
            <select className="ig-ad-input" value={eventId} disabled={!organiser} onChange={(event) => { setEventId(event.target.value); setError(''); }}>
              <option value="">{!organiser ? 'Choose the organiser first' : organiser.events.length ? 'Choose an event' : 'They have no coming event'}</option>
              {(organiser?.events || []).map((item) => <option key={item.id} value={item.id}>{item.title}, {shortDate(item.date)}{item.planLabel ? ` (has ${item.planLabel})` : ''}</option>)}
            </select>
          </label>
        ) : (
          <label className="ig-ad-field">How long
            <select className="ig-ad-input" value={months} onChange={(event) => setMonths(event.target.value)}>
              {[1, 2, 3, 6, 12].map((count) => <option key={count} value={count}>{count} {count === 1 ? 'month' : 'months'}</option>)}
            </select>
          </label>
        )}
        <label className="ig-ad-field">Why
          <input className="ig-ad-input" value={note} maxLength={200} onChange={(event) => { setNote(event.target.value); setError(''); }} placeholder="For example: launch partner" />
          <small className="ig-ad-mo-help">Only owners see this. It is also saved in the activity log.</small>
        </label>
        <CodeField value={code} onChange={(value) => { setCode(value); setError(''); }} invalid={Boolean(error)} />
        {error ? <p className="ig-ad-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
        <div className="ig-ad-modal-actions">
          <button type="button" className="ig-ad-btn-2" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="ig-ad-btn" disabled={busy}>{busy ? 'Saving…' : 'Give this plan'}</button>
        </div>
      </form>
    </Dialog>
  );
}
