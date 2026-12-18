import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  acceptJoinInvite,
  addCity,
  cancelJoinInvite,
  declineJoinInvite,
  getCitiesExport,
  getCitiesOverview,
  getCityActivity,
  getCityStatus,
  leaveHq,
  openCity,
  removeCity,
  removeCityLead,
  renameCity,
  replaceCityLead,
  resendCityInvite
} from '../api/cityService';
import { getDashboardBootstrap } from '../api/programService';
import { clearDashboardCache } from '../api/dashboardCache';
import IgDashShell, { DashIcon, DashDialog } from '../components/IgDashShell';
import { useToast } from '../components/Toast';
import IgExportModal from '../components/IgExportModal';
import IgAllCityRsvps from '../components/IgAllCityRsvps';
import { buildCsv, downloadCitiesPdf, downloadCsv, flattenCityExport, HQ_COLUMNS, safeFileName } from '../utils/rsvpExport';
import { useEventTemplate } from '../context/EventTemplateContext';
import { endCityMode, getCityMode, startCityMode } from '../utils/cityMode';
import { formatNumber, localToday } from '../utils/dashboardFormat';

// Cities (Nov 2026): an HQ and the city accounts under it.
const REFRESH_MS = 20 * 1000;
const CITY_NAME_MAX = 60;

const LEAD_LABEL = { active: 'Active', invited: 'Invite sent', expired: 'Invite expired', none: 'No lead' };

const plural = (n, one, many) => `${formatNumber(n)} ${n === 1 ? one : many}`;
const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());

const shortDate = (value) => {
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

/* ---------------- Dialogs ---------------- */

function useDialogKeys(onClose, busy) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape' && !busyRef.current) onCloseRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}

function AddCityModal({ hqName, busy, onClose, onSubmit }) {
  const [mode, setMode] = useState('new');
  const [cityName, setCityName] = useState('');
  const [email, setEmail] = useState('');
  // New city accounts only: add the city now and its lead later (from the city's ⋯ menu).
  const [leadLater, setLeadLater] = useState(false);
  const [errors, setErrors] = useState({});
  const nameRef = useRef(null);
  const skipLead = mode === 'new' && leadLater;
  useDialogKeys(onClose, busy);
  useEffect(() => { nameRef.current?.focus(); }, []);

  const submit = (event) => {
    event.preventDefault();
    const next = {};
    const name = cityName.replace(/\s+/g, ' ').trim();
    if (name.length < 2) next.cityName = 'Give the city a name, for example Warri.';
    if (!skipLead && !isEmail(email)) next.email = mode === 'new' ? "Enter the lead's email address." : "Enter the email the account signs in with.";
    setErrors(next);
    if (Object.keys(next).length) return;
    onSubmit(skipLead ? { cityName: name, mode, skipLead: true } : { cityName: name, email: email.trim().toLowerCase(), mode });
  };

  const preview = `${hqName || 'Your HQ'} · ${cityName.replace(/\s+/g, ' ').trim() || 'City'}`;

  return (
    <div className="ig-db-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <form className="ig-db-dialog ig-pd-modal ig-ct-modal" role="dialog" aria-modal="true" aria-labelledby="ig-ct-add-title" onSubmit={submit} noValidate>
        <div className="ig-pd-modal-head">
          <span>
            <h2 id="ig-ct-add-title">Add a city</h2>
            <p>Each city gets its own dashboard and lead. You see all their numbers here.</p>
          </span>
          <button type="button" className="ig-db-round-btn is-sm" aria-label="Close" onClick={onClose} disabled={busy}>{DashIcon.close}</button>
        </div>

        <div className={`ig-st-field${errors.cityName ? ' has-error' : ''}`}>
          <label htmlFor="ig-ct-name">City name</label>
          <input id="ig-ct-name" ref={nameRef} value={cityName} onChange={(event) => { setCityName(event.target.value); setErrors((e) => ({ ...e, cityName: '' })); }} placeholder="Warri" maxLength={CITY_NAME_MAX} disabled={busy} />
          {errors.cityName ? <span className="ig-st-error">{errors.cityName}</span> : <span className="ig-pd-hint">Guests will see <strong>{preview}</strong></span>}
        </div>

        <fieldset className="ig-pd-fieldset">
          <legend>How to set it up</legend>
          <div className="ig-ct-modes" role="radiogroup" aria-label="How to set it up">
            <button type="button" role="radio" aria-checked={mode === 'new'} className={mode === 'new' ? 'is-on' : ''} onClick={() => setMode('new')} disabled={busy}>
              <strong>New city account</strong>
              <span>We create the city and email the lead to set a password, now or later. Its events and guests stay with your HQ.</span>
            </button>
            <button type="button" role="radio" aria-checked={mode === 'existing'} className={mode === 'existing' ? 'is-on' : ''} onClick={() => setMode('existing')} disabled={busy}>
              <strong>Invite an existing account</strong>
              <span>For a city already on Ingather. They must accept, and they keep their data if they leave later.</span>
            </button>
          </div>
        </fieldset>

        {mode === 'new' && (
          <button type="button" role="switch" aria-checked={leadLater} className={`ig-pd-toggle${leadLater ? ' is-on' : ''}`} onClick={() => { setLeadLater((v) => !v); setErrors((e) => ({ ...e, email: '' })); }} disabled={busy}>
            <span>
              <strong>Add the lead later</strong>
              <span>Set up the city and its RSVP pages now. Add the lead from the city's ⋯ menu when you have their email.</span>
            </span>
            <span className={`ig-db-switch${leadLater ? ' is-on' : ''}`}><span /></span>
          </button>
        )}

        {!skipLead && (
        <div className={`ig-st-field${errors.email ? ' has-error' : ''}`}>
          <label htmlFor="ig-ct-email">{mode === 'new' ? "Lead's email" : "The account's sign-in email"}</label>
          <input id="ig-ct-email" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setErrors((e) => ({ ...e, email: '' })); }} placeholder={mode === 'new' ? 'lead@example.com' : 'warri@example.com'} maxLength={255} autoComplete="off" disabled={busy} />
          {errors.email ? <span className="ig-st-error">{errors.email}</span> : (
            <span className="ig-pd-hint">{mode === 'new' ? "They sign in with this email. It can't already have an Ingather account." : 'They get an email and a notice on their dashboard to accept or decline.'}</span>
          )}
        </div>
        )}

        <div className="ig-db-dialog-actions">
          <button type="button" className="ig-db-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="ig-db-btn-primary" disabled={busy}>{busy ? 'Adding…' : mode === 'new' ? 'Add city' : 'Send invite'}</button>
        </div>
      </form>
    </div>
  );
}

function TextModal({ title, intro, label, initial = '', placeholder, type = 'text', maxLength, submitLabel, busy, validate, onClose, onSubmit, children }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  useDialogKeys(onClose, busy);
  useEffect(() => { inputRef.current?.focus(); inputRef.current?.select?.(); }, []);
  const submit = (event) => {
    event.preventDefault();
    const problem = validate(value);
    if (problem) { setError(problem); return; }
    onSubmit(value.trim());
  };
  return (
    <div className="ig-db-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <form className="ig-db-dialog ig-pd-modal ig-ct-modal" role="dialog" aria-modal="true" aria-labelledby="ig-ct-text-title" onSubmit={submit} noValidate>
        <div className="ig-pd-modal-head">
          <span><h2 id="ig-ct-text-title">{title}</h2>{intro && <p>{intro}</p>}</span>
          <button type="button" className="ig-db-round-btn is-sm" aria-label="Close" onClick={onClose} disabled={busy}>{DashIcon.close}</button>
        </div>
        <div className={`ig-st-field${error ? ' has-error' : ''}`}>
          <label htmlFor="ig-ct-text">{label}</label>
          <input id="ig-ct-text" ref={inputRef} type={type} value={value} onChange={(event) => { setValue(event.target.value); setError(''); }} placeholder={placeholder} maxLength={maxLength} disabled={busy} autoComplete="off" />
          {error && <span className="ig-st-error">{error}</span>}
        </div>
        {children}
        <div className="ig-db-dialog-actions">
          <button type="button" className="ig-db-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="ig-db-btn-primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        </div>
      </form>
    </div>
  );
}

function ActivityModal({ city, onClose }) {
  const [state, setState] = useState({ loading: true, items: [], error: '' });
  useDialogKeys(onClose, false);
  useEffect(() => {
    let alive = true;
    getCityActivity(city.id)
      .then((data) => { if (alive) setState({ loading: false, items: data.activity || [], error: '' }); })
      .catch((error) => { if (alive) setState({ loading: false, items: [], error: error.response?.data?.error || 'Could not load the activity.' }); });
    return () => { alive = false; };
  }, [city.id]);
  return (
    <div className="ig-db-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="ig-db-dialog ig-pd-modal ig-ct-modal" role="dialog" aria-modal="true" aria-labelledby="ig-ct-act-title">
        <div className="ig-pd-modal-head">
          <span><h2 id="ig-ct-act-title">HQ changes in {city.cityName}</h2><p>What your HQ added or changed in this city. Changes the lead makes are not listed.</p></span>
          <button type="button" className="ig-db-round-btn is-sm" aria-label="Close" onClick={onClose}>{DashIcon.close}</button>
        </div>
        {state.loading ? <p className="ig-pd-muted">Loading…</p> : state.error ? <p className="ig-st-error">{state.error}</p> : state.items.length === 0 ? (
          <p className="ig-pd-muted">No changes yet.</p>
        ) : (
          <ul className="ig-ct-activity">
            {state.items.map((item) => (
              <li key={item.id}><span>{item.action}</span><time dateTime={item.at}>{shortDate(item.at)}</time></li>
            ))}
          </ul>
        )}
        <div className="ig-db-dialog-actions">
          <button type="button" className="ig-db-btn-ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

// Opened from "Manage lead" inside a city's dashboard: this city's lead options in one place.
function LeadPanel({ city, busy, onClose, onPick }) {
  useDialogKeys(onClose, busy);
  const created = city.origin === 'created';
  const lead = city.lead || {};
  const status = lead.status || 'none';
  return (
    <div className="ig-db-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <div className="ig-db-dialog ig-pd-modal ig-ct-modal" role="dialog" aria-modal="true" aria-labelledby="ig-ct-leadp-title">
        <div className="ig-pd-modal-head">
          <span>
            <h2 id="ig-ct-leadp-title">{city.cityName} lead</h2>
            <p>{created ? 'The person who runs this city with their own sign-in.' : `${city.cityName} joined with its own account.`}</p>
          </span>
          <button type="button" className="ig-db-round-btn is-sm" aria-label="Close" onClick={onClose} disabled={busy}>{DashIcon.close}</button>
        </div>
        {created ? (
          <>
            <div className="ig-ct-lead ig-ct-leadp-current">
              <span className="ig-ct-lead-text">
                <span>Lead</span>
                <strong title={lead.email}>{lead.email || 'No lead yet'}</strong>
              </span>
              <span className={`ig-ct-pill is-${status}`}>{LEAD_LABEL[status] || 'No lead'}</span>
            </div>
            <div className="ig-ct-leadp-actions">
              <button type="button" className="ig-db-btn-ink" disabled={busy} onClick={() => onPick('lead')}>{status === 'none' ? 'Add a lead' : 'Change lead'}</button>
              {(status === 'invited' || status === 'expired') && (
                <button type="button" className="ig-db-btn-ghost" disabled={busy} onClick={() => onPick('resend')}>{busy ? 'Sending…' : 'Resend invite'}</button>
              )}
              {status !== 'none' && (
                <button type="button" className="ig-db-btn-ghost is-danger" disabled={busy} onClick={() => onPick('removeLead')}>Remove lead</button>
              )}
            </div>
          </>
        ) : (
          <p className="ig-pd-muted">Its owner signs in with their own account, so there is no lead for HQ to add or remove. You can still manage its events and RSVP pages from Open dashboard.</p>
        )}
        <div className="ig-db-dialog-actions">
          <button type="button" className="ig-db-btn-ghost" onClick={onClose} disabled={busy}>Close</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- City card ---------------- */

function CityCard({ city, opening, onOpen, onAction, eventsWord }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (event) => { if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false); };
    const onKey = (event) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [menuOpen]);

  const pick = (action) => { setMenuOpen(false); onAction(action, city); };
  const created = city.origin === 'created';
  const lead = city.lead || {};

  return (
    <article className="ig-ct-card">
      <div className="ig-ct-card-top">
        <span className="ig-ct-pin" aria-hidden="true">{DashIcon.cities}</span>
        <span className="ig-ct-card-title">
          <strong>{city.cityName}</strong>
          <span title={city.name}>{city.name}</span>
        </span>
        <span className="ig-ct-menu" ref={menuRef}>
          <button type="button" className="ig-db-round-btn is-sm is-line" aria-label={`More for ${city.cityName}`} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
          </button>
          {menuOpen && (
            <div className="ig-db-acct-menu ig-ct-menu-list" role="menu" aria-label={`${city.cityName} options`}>
              <button type="button" role="menuitem" onClick={() => pick('rename')}>Rename city</button>
              {created && <button type="button" role="menuitem" onClick={() => pick('lead')}>{lead.status === 'none' ? 'Add a lead' : 'Change lead'}</button>}
              {created && (lead.status === 'invited' || lead.status === 'expired') && <button type="button" role="menuitem" onClick={() => pick('resend')}>Resend invite</button>}
              <button type="button" role="menuitem" onClick={() => pick('activity')}>HQ changes</button>
              {created && lead.status !== 'none' && <button type="button" role="menuitem" className="is-danger" onClick={() => pick('removeLead')}>Remove lead</button>}
              {!created && <button type="button" role="menuitem" className="is-danger" onClick={() => pick('removeCity')}>Remove city</button>}
            </div>
          )}
        </span>
      </div>

      <div className="ig-ct-lead">
        <span className="ig-ct-lead-text">
          <span>Lead</span>
          <strong title={lead.email}>{lead.email || 'No lead yet'}</strong>
        </span>
        <span className={`ig-ct-pill is-${lead.status || 'none'}`}>{LEAD_LABEL[lead.status] || 'No lead'}</span>
      </div>

      {city.live?.length > 0 && (
        <ul className="ig-ct-live" aria-label={`Live in ${city.cityName}`}>
          {city.live.map((event) => (
            <li key={event.id}><span className="ig-db-live-dot" aria-hidden="true" /><span className="ig-ct-live-title">{event.title}</span><strong>{formatNumber(event.checkedIn)}</strong><span>checked in</span></li>
          ))}
        </ul>
      )}

      <dl className="ig-ct-nums">
        <div><dt>RSVPs</dt><dd>{formatNumber(city.rsvps)}{city.rsvpsToday > 0 && <em>+{formatNumber(city.rsvpsToday)} today</em>}</dd></div>
        <div><dt>Open RSVP pages</dt><dd>{formatNumber(city.openRsvpPages)}</dd></div>
        <div><dt>Upcoming {eventsWord}</dt><dd>{formatNumber(city.upcomingEvents)}</dd></div>
        <div><dt>Checked in today</dt><dd>{formatNumber(city.checkedInToday)}</dd></div>
      </dl>

      <div className="ig-ct-card-foot">
        <span className="ig-ct-origin">{created ? 'Created by HQ' : 'Joined with its own account'}</span>
        <button type="button" className="ig-db-btn-ink ig-ct-open" onClick={() => onOpen(city)} disabled={Boolean(opening)}>
          {opening === city.id ? 'Opening…' : 'Open dashboard'}{DashIcon.chevronRight}
        </button>
      </div>
    </article>
  );
}

// An existing account HQ invited to join as a city. Shown in the same grid as the cities so HQ
// doesn't miss it; it becomes a normal city card once the account accepts.
function PendingCityCard({ invite, busy, onWithdraw }) {
  return (
    <article className="ig-ct-card is-pending">
      <div className="ig-ct-card-top">
        <span className="ig-ct-pin" aria-hidden="true">{DashIcon.cities}</span>
        <span className="ig-ct-card-title">
          <strong>{invite.cityName}</strong>
          <span>Invited to join with its own account</span>
        </span>
      </div>

      <div className="ig-ct-lead">
        <span className="ig-ct-lead-text">
          <span>Invited account</span>
          <strong title={invite.email}>{invite.email}</strong>
        </span>
        <span className="ig-ct-pill is-invited">Waiting to accept</span>
      </div>

      <p className="ig-ct-pending-note">This city appears here with its numbers once the account accepts your invite.</p>

      <div className="ig-ct-card-foot">
        <span className="ig-ct-origin">{shortDate(invite.createdAt) ? `Invited ${shortDate(invite.createdAt)}` : 'Invite sent'}</span>
        <button type="button" className="ig-db-btn-ghost ig-ct-open" disabled={busy} onClick={() => onWithdraw(invite)}>Withdraw invite</button>
      </div>
    </article>
  );
}

/* ---------------- Page ---------------- */

function Cities() {
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { template, setTemplateKey } = useEventTemplate();
  const setTemplateRef = useRef(setTemplateKey);
  setTemplateRef.current = setTemplateKey;
  const today = useMemo(() => localToday(), []);

  const [boot, setBoot] = useState(null);
  const [status, setStatus] = useState(null);
  const [overview, setOverview] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  // HQ export: every city's RSVPs as a PDF report or a CSV file.
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(null);
  const [openingPage, setOpeningPage] = useState(null);
  const [dialog, setDialog] = useState(null);

  // Coming to Cities always means working as HQ again in this tab. Runs once, when the page opens,
  // so opening a city from here (which starts managing mode) is never undone by a later redraw.
  useState(() => {
    if (getCityMode()) {
      endCityMode();
      clearDashboardCache();
    }
    return true;
  });

  const loadOverview = useCallback(async () => {
    const data = await getCitiesOverview();
    setOverview(data);
    return data;
  }, []);

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      navigate('/login', { replace: true });
      return undefined;
    }
    let alive = true;
    (async () => {
      setLoadError('');
      try {
        const [nextStatus, shell] = await Promise.all([
          getCityStatus({ fresh: true }),
          getDashboardBootstrap(today, today, today).catch(() => null)
        ]);
        if (!alive) return;
        setStatus(nextStatus);
        if (shell) {
          setBoot(shell);
          if (shell.church?.organizationType) setTemplateRef.current(shell.church.organizationType);
        }
        if (nextStatus.available && nextStatus.role !== 'city') {
          const data = await getCitiesOverview();
          if (alive) setOverview(data);
        }
      } catch (error) {
        if (!alive) return;
        if (error.response?.status === 401) {
          localStorage.removeItem('token');
          navigate('/login', { replace: true });
          return;
        }
        setLoadError(error.response?.data?.error || 'We could not load your cities. Check your connection and try again.');
      }
    })();
    return () => { alive = false; };
  }, [today, reloadKey, navigate]);

  // Why HQ was brought back here from a city.
  useEffect(() => {
    const ended = params.get('ended');
    if (!ended) return;
    toastRef.current.warning(ended === 'removed'
      ? 'That city is no longer part of your HQ, so its dashboard was closed.'
      : 'Your session for that city ended. Open it again from here.');
    const next = new URLSearchParams(params);
    next.delete('ended');
    setParams(next, { replace: true });
  }, [params, setParams]);

  // "Manage lead" from inside a city's dashboard: open that city's lead options once the cities load.
  useEffect(() => {
    const leadFor = params.get('lead');
    if (!leadFor || !overview) return;
    const next = new URLSearchParams(params);
    next.delete('lead');
    setParams(next, { replace: true });
    const city = (overview.cities || []).find((item) => String(item.id) === leadFor);
    if (city) setDialog({ action: 'leadPanel', city });
    else toastRef.current.warning('That city is no longer part of your HQ.');
  }, [params, setParams, overview]);

  // Live numbers: refresh while the page is open and visible.
  const isHqView = Boolean(status?.available) && status?.role !== 'city';
  useEffect(() => {
    if (!isHqView) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') loadOverview().catch(() => {});
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [isHqView, loadOverview]);

  // After a change the account may have become a city (accepted an invite) or left one.
  const refreshAll = async () => {
    try {
      const nextStatus = await getCityStatus({ fresh: true });
      setStatus(nextStatus);
      if (nextStatus.available && nextStatus.role !== 'city') await loadOverview();
    } catch (error) {
      // The next refresh tries again.
    }
  };

  // reloadAll: the account's own name changed (joined or left an HQ), so reload the whole page's data.
  const run = async (work, success, { reloadAll = false } = {}) => {
    setBusy(true);
    try {
      const result = await work();
      toast.success(success || result?.message || 'Saved');
      setDialog(null);
      if (reloadAll) {
        setStatus(null);
        setOverview(null);
        setReloadKey((k) => k + 1);
        return result;
      }
      await refreshAll();
      return result;
    } catch (error) {
      toast.error(error.response?.data?.error || 'Something went wrong. Please try again.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const downloadExport = async (format, range) => {
    setExporting(true);
    try {
      const data = await getCitiesExport(range);
      const rangeLabel = range === 'all' ? 'All events' : 'Upcoming events';
      if (format === 'csv') {
        downloadCsv(buildCsv(HQ_COLUMNS, flattenCityExport(data)), `${safeFileName(data.hqName)}-cities-rsvps.csv`);
      } else {
        await downloadCitiesPdf({ data, rangeLabel });
      }
      if (data.truncated) toast.warning(`Downloaded the first ${formatNumber(data.maxRows)} RSVPs. Export each city's page for the rest.`);
      else toast.success(format === 'csv' ? 'CSV downloaded.' : 'Cities report downloaded.');
      setExportOpen(false);
    } catch (error) {
      toast.error(error.response?.data?.error || (error?.message ? `Could not export: ${error.message}` : 'Could not export. Please try again.'));
    } finally {
      setExporting(false);
    }
  };

  const submitAdd = async (data) => {
    setBusy(true);
    try {
      const result = await addCity(data);
      if (result.emailSent === false) toast.warning(result.message);
      else toast.success(result.message);
      setAddOpen(false);
      await refreshAll();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not add the city. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const open = async (city) => {
    setOpening(city.id);
    try {
      const data = await openCity(city.id);
      if (!startCityMode({ token: data.token, city: data.city })) {
        toast.error('Your browser blocked this. Allow site storage, then try again.');
        return;
      }
      clearDashboardCache();
      navigate('/dashboard');
      window.scrollTo(0, 0);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not open this city. Please try again.');
    } finally {
      setOpening(null);
    }
  };

  // All RSVPs card: open a guest's RSVP page inside their city's dashboard (same city pass as Open dashboard).
  const openRsvpPage = async (row) => {
    setOpeningPage(`${row.cityId}:${row.preEventId}`);
    try {
      const data = await openCity(row.cityId);
      if (!startCityMode({ token: data.token, city: data.city })) {
        toast.error('Your browser blocked this. Allow site storage, then try again.');
        return;
      }
      clearDashboardCache();
      navigate(`/pre-events/${row.preEventId}`);
      window.scrollTo(0, 0);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not open this city. Please try again.');
    } finally {
      setOpeningPage(null);
    }
  };

  const onAction = (action, city) => {
    if (action === 'resend') {
      run(() => resendCityInvite(city.id));
      return;
    }
    setDialog({ action, city });
  };

  const church = boot?.church ? { name: boot.church.churchName, email: boot.church.email, logoUrl: boot.church.logoUrl } : null;
  const stats = boot?.stats;
  const loading = !loadError && (status === null || (isHqView && overview === null));
  const hqName = overview?.hq?.name || boot?.church?.churchName || '';
  const cities = overview?.cities || [];
  const pendingJoins = overview?.pendingJoins || [];
  const totals = overview?.totals;
  // The organisation's own word for events ("events", "gatherings", "services"...).
  const eventsWord = String(template?.event?.plural || 'Events').toLowerCase();
  const eventWord = String(template?.event?.singular || 'Event').toLowerCase();

  const header = (
    <section className="ig-pe-hero">
      <div className="ig-pe-hero-text">
        <span className="ig-pe-kicker"><span>Cities</span>{status?.role === 'city' ? 'Part of an HQ' : 'HQ overview'}</span>
        <h1>{status?.role === 'city' ? <>Your city in <span className="ig-db-title-mark">{status.hqName}</span></> : <>Every city, <span className="ig-db-title-mark">one view</span></>}</h1>
        <p>
          {status?.role === 'city'
            ? `This account is ${status.hqName}'s ${status.cityName} city. You run your own RSVP pages, ${eventsWord} and check-in. ${status.hqName} can see your numbers and help edit your ${eventsWord}.`
            : 'Add the cities you run events in. Each city gets its own lead and dashboard, and you see RSVPs and live check-ins for all of them here.'}
        </p>
      </div>
      {isHqView && <button type="button" className="ig-db-btn-primary ig-pe-cta" onClick={() => setAddOpen(true)}>{DashIcon.plus}Add City</button>}
    </section>
  );

  let body;
  if (loadError) {
    body = (
      <div className="ig-db-card ig-db-error" role="alert">
        <strong>Your cities didn't load</strong>
        <span>{loadError}</span>
        <button type="button" className="ig-db-btn-ink" onClick={() => { setStatus(null); setOverview(null); setReloadKey((k) => k + 1); }}>Try again</button>
      </div>
    );
  } else if (loading) {
    body = (
      <div className="ig-ct-grid" aria-busy="true" aria-label="Loading cities">
        {[0, 1, 2].map((i) => <div key={i} className="ig-db-skel ig-ct-skel" />)}
      </div>
    );
  } else if (!status.available) {
    body = (
      <div className="ig-pe-empty">
        <strong>Cities is not switched on yet.</strong>
        <span>Please check back soon.</span>
      </div>
    );
  } else if (status.role === 'city') {
    body = (
      <div className="ig-db-card ig-ct-member">
        <span className="ig-ct-pin is-lg" aria-hidden="true">{DashIcon.cities}</span>
        <span className="ig-ct-member-text">
          <strong>{status.hqName} · {status.cityName}</strong>
          <span>
            {status.cityOrigin === 'joined'
              ? `You joined ${status.hqName} with your own account. If you leave, you keep all your events and guests and your account uses its own name again.`
              : `${status.hqName} created this city, so its events and guests stay with ${status.hqName}. Ask them if you no longer want to lead it.`}
          </span>
        </span>
        {status.cityOrigin === 'joined' && (
          <button type="button" className="ig-db-btn-ghost" onClick={() => setDialog({ action: 'leave' })}>Leave {status.hqName}</button>
        )}
      </div>
    );
  } else {
    body = (
      <>
        {status.invites?.length > 0 && (
          <section className="ig-ct-invites" aria-label="Invites to join an HQ">
            {status.invites.map((invite) => (
              <div key={invite.id} className="ig-db-card ig-ct-invite">
                <span className="ig-ct-pin is-lg" aria-hidden="true">{DashIcon.cities}</span>
                <span className="ig-ct-member-text">
                  <strong>{invite.hqName} invited you to join as {invite.cityName}</strong>
                  <span>
                    If you accept, {invite.hqName} can see and edit your events and RSVP pages, and guests see your name as "{invite.hqName} · {invite.cityName}".
                    You keep your account and data, and you can leave at any time.
                  </span>
                </span>
                <span className="ig-ct-invite-actions">
                  <button type="button" className="ig-db-btn-ghost" disabled={busy} onClick={() => setDialog({ action: 'decline', invite })}>Decline</button>
                  <button type="button" className="ig-db-btn-primary" disabled={busy} onClick={() => setDialog({ action: 'accept', invite })}>Accept</button>
                </span>
              </div>
            ))}
          </section>
        )}

        {totals && cities.length > 0 && (
          <div className="ig-ct-stats">
            <article className="ig-db-stat is-dark">
              <div className="ig-db-stat-head"><span>Cities</span></div>
              <strong>{formatNumber(totals.cities)}</strong>
              <span className="ig-db-stat-sub">{totals.liveEvents > 0 ? `${plural(totals.liveEvents, eventWord, eventsWord)} live now` : `No ${eventsWord} live right now`}</span>
            </article>
            <article className="ig-db-stat">
              <div className="ig-db-stat-head"><span>RSVPs</span></div>
              <strong>{formatNumber(totals.rsvps)}</strong>
              <span className="ig-db-stat-sub">{totals.rsvpsToday > 0 ? `+${formatNumber(totals.rsvpsToday)} today` : 'Across every city'}</span>
            </article>
            <article className="ig-db-stat">
              <div className="ig-db-stat-head"><span>Checked in today</span></div>
              <strong>{formatNumber(totals.checkedInToday)}</strong>
              <span className="ig-db-stat-sub">Updates every 20 seconds</span>
            </article>
            <article className="ig-db-stat">
              <div className="ig-db-stat-head"><span>Upcoming {eventsWord}</span></div>
              <strong>{formatNumber(totals.upcomingEvents)}</strong>
              <span className="ig-db-stat-sub">After today</span>
            </article>
          </div>
        )}

        {isHqView && cities.length > 0 && (
          <div className="ig-ct-toolbar">
            <span className="ig-db-card-title">
              <strong>Your cities</strong>
              <span>{plural(cities.length, 'city', 'cities')}{pendingJoins.length > 0 ? ` · ${formatNumber(pendingJoins.length)} waiting to accept` : ''}</span>
            </span>
            <button type="button" className="ig-st-pill ig-pd-pill ig-ct-export" onClick={() => setExportOpen(true)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v12" /><path d="m7 11 5 5 5-5" /><path d="M5 20h14" /></svg>
              Export report
            </button>
          </div>
        )}

        {cities.length === 0 && pendingJoins.length === 0 ? (
          <div className="ig-pe-empty">
            <span className="ig-ct-pin is-xl" aria-hidden="true">{DashIcon.cities}</span>
            <strong>No cities yet.</strong>
            <span>Add your first city, for example Port Harcourt, and choose who leads it. Your own dashboard stays as it is.</span>
            <button type="button" className="ig-db-btn-primary" onClick={() => setAddOpen(true)}>{DashIcon.plus}Add City</button>
          </div>
        ) : (
          <div className="ig-ct-grid">
            {cities.map((city) => <CityCard key={city.id} city={city} opening={opening} onOpen={open} onAction={onAction} eventsWord={eventsWord} />)}
            {pendingJoins.map((invite) => (
              <PendingCityCard key={`invite-${invite.id}`} invite={invite} busy={busy} onWithdraw={(item) => run(() => cancelJoinInvite(item.id))} />
            ))}
          </div>
        )}

        {isHqView && cities.length > 0 && <IgAllCityRsvps onOpenPage={openRsvpPage} openingKey={openingPage} />}
      </>
    );
  }

  const target = dialog?.city;

  return (
    <IgDashShell
      active="cities"
      crumb="Cities"
      church={church}
      counts={{ preEvents: stats?.preEventCount || 0, events: stats?.totalProgramsAllTime || 0 }}
      unreadCount={boot?.unreadCount || 0}
      live={stats?.live || null}
      template={template}
    >
      <div className="ig-db-page">
        {header}
        {body}
      </div>

      {exportOpen && (
        <IgExportModal
          title="Export every city"
          meta={[hqName || 'Your HQ', plural(cities.length, 'city', 'cities')].join(' · ')}
          reportItems={[
            ['Summary', 'total RSVPs, check-ins and QR passes across every city'],
            ['By city', 'RSVPs and check-ins for each city, side by side'],
            ['Guest list', 'every guest, grouped by city and numbered']
          ]}
          csvNote="One row per guest with their city and event, contact details, ticket type, attendance, RSVP date and QR status"
          scopeLegend="Which RSVP pages"
          scopes={[
            { key: 'upcoming', label: `Upcoming ${eventsWord}`, sub: 'Pages for events that have not happened yet' },
            { key: 'all', label: `All ${eventsWord}`, sub: 'Including past ones' }
          ]}
          fileName={(format) => (format === 'csv' ? `${safeFileName(hqName)}-cities-rsvps.csv` : `${safeFileName(hqName)}-Cities-report.pdf`)}
          busy={exporting}
          onClose={() => setExportOpen(false)}
          onDownload={downloadExport}
        />
      )}
      {addOpen && <AddCityModal hqName={hqName} busy={busy} onClose={() => { if (!busy) setAddOpen(false); }} onSubmit={submitAdd} />}

      {dialog?.action === 'rename' && (
        <TextModal
          title={`Rename ${target.cityName}`}
          intro={`Guests will see "${hqName} · new name" on this city's pages, emails and passes.`}
          label="City name"
          initial={target.cityName}
          maxLength={CITY_NAME_MAX}
          submitLabel="Rename"
          busy={busy}
          validate={(value) => (value.replace(/\s+/g, ' ').trim().length < 2 ? 'Give the city a name.' : '')}
          onClose={() => { if (!busy) setDialog(null); }}
          onSubmit={(value) => run(() => renameCity(target.id, value))}
        />
      )}
      {dialog?.action === 'lead' && (
        <TextModal
          title={target.lead?.status === 'none' ? `Add a lead for ${target.cityName}` : `Change the ${target.cityName} lead`}
          intro={target.lead?.status === 'none'
            ? 'They get an email to set a password, then they can run this city.'
            : `${target.lead?.email || 'The current lead'} is signed out straight away and can no longer get in. The new lead gets an email to set a password. Events and guests stay as they are.`}
          label="New lead's email"
          type="email"
          placeholder="lead@example.com"
          maxLength={255}
          submitLabel={target.lead?.status === 'none' ? 'Add lead' : 'Change lead'}
          busy={busy}
          validate={(value) => (isEmail(value) ? '' : 'Enter a valid email address.')}
          onClose={() => { if (!busy) setDialog(null); }}
          onSubmit={(value) => run(() => replaceCityLead(target.id, value.toLowerCase()))}
        />
      )}
      {dialog?.action === 'activity' && <ActivityModal city={target} onClose={() => setDialog(null)} />}
      {dialog?.action === 'leadPanel' && (
        <LeadPanel
          city={cities.find((item) => item.id === target.id) || target}
          busy={busy}
          onClose={() => { if (!busy) setDialog(null); }}
          onPick={(action) => {
            const city = cities.find((item) => item.id === target.id) || target;
            if (action === 'resend') run(() => resendCityInvite(city.id));
            else setDialog({ action, city });
          }}
        />
      )}
      {dialog?.action === 'removeLead' && (
        <DashDialog
          tone="danger"
          icon={DashIcon.close}
          title={`Remove ${target.lead?.email || 'the lead'}?`}
          cancelLabel="Keep lead"
          confirmLabel="Remove lead"
          busy={busy}
          onCancel={() => { if (!busy) setDialog(null); }}
          onConfirm={() => run(() => removeCityLead(target.id))}
        >
          They are signed out straight away and can't get back in. {target.cityName} keeps its events, RSVP pages and guests, and you can still manage it from here or add a new lead later.
        </DashDialog>
      )}
      {dialog?.action === 'removeCity' && (
        <DashDialog
          tone="danger"
          icon={DashIcon.close}
          title={`Remove ${target.cityName} from your HQ?`}
          cancelLabel="Keep city"
          confirmLabel="Remove city"
          busy={busy}
          onCancel={() => { if (!busy) setDialog(null); }}
          onConfirm={() => run(() => removeCity(target.id))}
        >
          {target.cityName} joined with its own account, so it keeps all its events and guests and goes back to its own name. You will no longer see or manage it.
        </DashDialog>
      )}
      {dialog?.action === 'accept' && (
        <DashDialog
          tone="primary"
          icon={DashIcon.cities}
          title={`Join ${dialog.invite.hqName} as ${dialog.invite.cityName}?`}
          cancelLabel="Not now"
          confirmLabel="Accept and join"
          busy={busy}
          onCancel={() => { if (!busy) setDialog(null); }}
          onConfirm={() => run(() => acceptJoinInvite(dialog.invite.id), null, { reloadAll: true })}
        >
          {dialog.invite.hqName} will be able to see and edit your events and RSVP pages. Guests will see your name as "{dialog.invite.hqName} · {dialog.invite.cityName}". You keep your account and data, and you can leave at any time from this page.
        </DashDialog>
      )}
      {dialog?.action === 'decline' && (
        <DashDialog
          icon={DashIcon.close}
          title={`Decline ${dialog.invite.hqName}'s invite?`}
          cancelLabel="Back"
          confirmLabel="Decline"
          busy={busy}
          onCancel={() => { if (!busy) setDialog(null); }}
          onConfirm={() => run(() => declineJoinInvite(dialog.invite.id))}
        >
          Nothing changes on your account. {dialog.invite.hqName} is told you declined.
        </DashDialog>
      )}
      {dialog?.action === 'leave' && (
        <DashDialog
          tone="danger"
          icon={DashIcon.logout}
          title={`Leave ${status?.hqName}?`}
          cancelLabel="Stay"
          confirmLabel="Leave"
          busy={busy}
          onCancel={() => { if (!busy) setDialog(null); }}
          onConfirm={() => run(() => leaveHq(), null, { reloadAll: true })}
        >
          {status?.hqName} will no longer see or manage your events. You keep all your events, RSVP pages and guests, and your account goes back to its own name.
        </DashDialog>
      )}
    </IgDashShell>
  );
}

export default Cities;
