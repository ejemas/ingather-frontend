// Public flyer link: /rsvp/<page>/flyer (Dec 2026). Only works when the organiser has turned it on.
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { countAttendingFlyer, getPublicPreEvent } from '../api/preEventService';
import { isConnectionProblem, loadWithRetry, useBackOnline } from '../utils/connection';
import { FlyerMaker } from '../components/IgFlyerMaker';

function FlyerPage() {
  const { slug } = useParams();
  const [state, setState] = useState({ loading: true, event: null, problem: '' });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ loading: true, event: null, problem: '' });
    loadWithRetry(() => getPublicPreEvent(slug), { shouldStop: () => !active, onRetry: () => {} })
      .then((data) => { if (active) setState({ loading: false, event: data.preEvent, problem: data.preEvent ? '' : 'missing' }); })
      .catch((error) => { if (active) setState({ loading: false, event: null, problem: isConnectionProblem(error) ? 'connection' : 'missing' }); });
    return () => { active = false; };
  }, [slug, reload]);
  useBackOnline(state.problem === 'connection', () => setReload((n) => n + 1));

  const { loading, event, problem } = state;
  useEffect(() => {
    if (!event) return undefined;
    const before = document.title;
    document.title = `Make your flyer · ${event.title}`;
    return () => { document.title = before; };
  }, [event]);

  const flyer = event?.attendingFlyer?.publicLink ? event.attendingFlyer : null;
  const open = event && event.isRsvpActive && !event.rsvpEnded && !event.registrationFull;

  return (
    <main className="ig-fl ig-fl-page">
      <div className="ig-fl-sheet">
        {loading ? <span className="ig-fl-loading" role="status">Loading the flyer…</span>
          : flyer ? (
            <FlyerMaker
              flyer={flyer}
              eventTitle={event.title}
              onMade={() => countAttendingFlyer(slug)}
              note={open ? (
                <div className="ig-fl-register">
                  <span>Not registered yet for <strong>{event.title}</strong>?</span>
                  <Link to={`/rsvp/${slug}`} className="ig-fl-ghost">RSVP now</Link>
                </div>
              ) : null}
            />
          ) : (
            <div className="ig-fl-problem" role="alert">
              <strong>{problem === 'connection' ? "This page didn't load" : event ? 'This flyer link is not open' : 'Flyer not found'}</strong>
              <span>{problem === 'connection'
                ? 'Your internet connection is slow or off. Try again in a moment.'
                : event ? 'RSVP for the event and you can make your flyer right after.' : 'Check the link with the person who sent it to you.'}</span>
              {problem === 'connection'
                ? <button type="button" className="ig-fl-primary" onClick={() => setReload((n) => n + 1)}>Try again</button>
                : <Link to={event ? `/rsvp/${slug}` : '/discover'} className="ig-fl-primary">{event ? 'Go to the RSVP page' : 'Discover events'}</Link>}
            </div>
          )}
      </div>
    </main>
  );
}

export default FlyerPage;
