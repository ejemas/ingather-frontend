// HQ Cities page: every city's RSVPs in one card (Dec 2026). View-only: to act on a guest, HQ
// opens that city's RSVP page from the row, in the city's dashboard, where changes are recorded.
import React, { useEffect, useRef, useState } from 'react';
import { getAllCityRsvps } from '../api/cityService';
import { DashIcon } from './IgDashShell';
import { formatNumber, initialsOf } from '../utils/dashboardFormat';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const STATUS_LABEL = { checked_in: 'Checked in', qr_sent: 'QR sent', not_sent: 'Not sent' };
const STATUS_CLASS = { checked_in: 'in', qr_sent: 'sent', not_sent: 'not' };

const SearchIcon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
const OpenIcon = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4h6v6" /><path d="M20 4 11 13" /><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" /></svg>;

const dayMonth = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

function IgAllCityRsvps({ onOpenPage, openingKey }) {
  const [range, setRange] = useState('upcoming');
  const [city, setCity] = useState('');
  const [status, setStatus] = useState('');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const topRef = useRef(null);

  // Search after the person stops typing for a moment.
  useEffect(() => {
    const timer = window.setTimeout(() => { setSearch(searchText.trim()); setPage(1); }, 350);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getAllCityRsvps({ range, city: city || undefined, status: status || undefined, q: search || undefined, page })
      .then((result) => { if (active) setData(result); })
      .catch((err) => { if (active) setError(err.response?.data?.error || 'Could not load the RSVPs. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [range, city, status, search, page, reloadKey]);

  const totals = data?.totals || { rsvps: 0, checkedIn: 0, qrSent: 0, notSent: 0 };
  const cities = data?.cities || [];
  const rows = data?.rsvps || [];
  const total = data?.total || 0;
  const pageSize = data?.pageSize || 50;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const filtered = Boolean(city || status || search);
  const goToPage = (next) => {
    setPage(next);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const pickCity = (id) => { setCity(id); setPage(1); };

  const openButton = (row, compact) => {
    const key = `${row.cityId}:${row.preEventId}`;
    const busy = openingKey === key;
    return (
      <button
        type="button"
        className={`ig-db-btn-ghost ig-ar-open${compact ? ' is-compact' : ''}`}
        onClick={() => onOpenPage(row)}
        disabled={Boolean(openingKey)}
        aria-label={`Open ${row.fullName || 'this guest'} in the ${row.cityName} dashboard`}
      >
        {busy ? <span className="ig-st-spinner is-inline" aria-hidden="true" /> : OpenIcon}
        {busy ? 'Opening…' : 'Open in city'}
      </button>
    );
  };

  return (
    <section className="ig-db-card ig-ar" aria-labelledby="ig-ar-title" ref={topRef}>
      <div className="ig-ar-head">
        <span className="ig-db-card-title">
          <strong id="ig-ar-title">All RSVPs</strong>
          <span>Every city's guests in one list. To change a guest, open them in their city.</span>
        </span>
        <div className="ig-ar-range" role="radiogroup" aria-label="Which RSVP pages">
          {[['upcoming', 'Upcoming'], ['all', 'All, including past']].map(([key, label]) => (
            <button key={key} type="button" role="radio" aria-checked={range === key} className={range === key ? 'is-on' : ''} onClick={() => { setRange(key); setPage(1); }}>{label}</button>
          ))}
        </div>
      </div>

      <dl className="ig-ar-totals">
        <div><dt>Total RSVPs</dt><dd>{data ? formatNumber(totals.rsvps) : '–'}</dd></div>
        <div><dt>Checked in</dt><dd>{data ? formatNumber(totals.checkedIn) : '–'}</dd></div>
        <div><dt>QR sent</dt><dd>{data ? formatNumber(totals.qrSent) : '–'}</dd></div>
        <div><dt>Not sent</dt><dd>{data ? formatNumber(totals.notSent) : '–'}</dd></div>
      </dl>

      {cities.length > 0 && (
        <div className="ig-ar-cities" role="radiogroup" aria-label="Show one city">
          <button type="button" role="radio" aria-checked={!city} className={!city ? 'is-on' : ''} onClick={() => pickCity('')}>
            All cities <em>{formatNumber(totals.rsvps)}</em>
          </button>
          {cities.map((item) => (
            <button key={item.id} type="button" role="radio" aria-checked={city === String(item.id)} className={city === String(item.id) ? 'is-on' : ''} onClick={() => pickCity(String(item.id))}>
              {item.cityName} <em>{formatNumber(item.rsvps)}</em>
            </button>
          ))}
        </div>
      )}

      <div className="ig-ar-tools">
        <label className="ig-ae-search">
          {SearchIcon}
          <input type="search" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search name, email or phone" aria-label="Search all RSVPs" />
        </label>
        <select className="ig-pd-select" aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          <option value="checked_in">Checked in</option>
          <option value="qr_sent">QR sent</option>
          <option value="not_sent">Not sent</option>
        </select>
      </div>

      {error ? (
        <div className="ig-pd-empty" role="alert">
          <strong>Couldn't load the RSVPs</strong>
          <span>{error}</span>
          <button type="button" className="ig-db-btn-ink" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>
        </div>
      ) : !data && loading ? (
        <div className="ig-ar-loading" aria-busy="true" aria-label="Loading RSVPs"><span /><span /><span /></div>
      ) : rows.length === 0 ? (
        <div className="ig-pd-empty">
          <strong>{filtered ? 'No guests match these filters' : range === 'upcoming' ? 'No RSVPs for upcoming events yet' : 'No RSVPs yet'}</strong>
          <span>{filtered ? 'Try another city, status or search.' : range === 'upcoming' ? 'Choose "All, including past" to see earlier events.' : "Guests appear here as they RSVP on your cities' pages."}</span>
        </div>
      ) : (
        <div className={`ig-ar-list${loading ? ' is-refreshing' : ''}`} aria-busy={loading || undefined}>
          <div className="ig-pd-table-scroll">
            <table className="ig-pd-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">City</th>
                  <th scope="col">RSVP page</th>
                  <th scope="col">Phone</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="ig-ar-when">RSVP'd</th>
                  <th scope="col" className="is-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="ig-pd-person is-static">
                        <span className="ig-pd-avatar">{initialsOf(row.fullName || row.emailAddress)}</span>
                        <span><strong>{row.fullName || '-'}</strong><span title={row.emailAddress}>{row.emailAddress || '-'}</span></span>
                      </span>
                    </td>
                    <td><span className="ig-ar-city">{row.cityName}</span></td>
                    <td className="ig-ar-page"><span title={row.pageTitle}>{row.pageTitle}</span><small>{[dayMonth(row.eventDate), row.ticketTier].filter(Boolean).join(' · ')}</small></td>
                    <td>{row.phoneNumber || '-'}</td>
                    <td><span className={`ig-pd-qr is-${STATUS_CLASS[row.status]}`}><span aria-hidden="true" />{STATUS_LABEL[row.status]}</span></td>
                    <td className="ig-ar-when">{dayMonth(row.createdAt)}</td>
                    <td className="is-right">{openButton(row, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="ig-pd-cards">
            {rows.map((row) => (
              <li key={row.id} className="ig-pd-card">
                <div className="ig-pd-card-top">
                  <span className="ig-pd-person is-static">
                    <span className="ig-pd-avatar">{initialsOf(row.fullName || row.emailAddress)}</span>
                    <span><strong>{row.fullName || row.emailAddress}</strong><span>{row.emailAddress}</span></span>
                  </span>
                  <span className="ig-pd-card-tags"><span className="ig-ar-city">{row.cityName}</span></span>
                </div>
                <p className="ig-ar-card-page">{row.pageTitle}{row.eventDate ? ` · ${dayMonth(row.eventDate)}` : ''}</p>
                <div className="ig-pd-card-foot">
                  <span className={`ig-pd-qr is-${STATUS_CLASS[row.status]}`}><span aria-hidden="true" />{STATUS_LABEL[row.status]}</span>
                  <span className="ig-pd-card-source">{row.phoneNumber || `RSVP'd ${dayMonth(row.createdAt)}`}</span>
                  {openButton(row, true)}
                </div>
              </li>
            ))}
          </ul>

          <nav className="ig-ae-pager" aria-label="Pages">
            <span>Showing <strong>{formatNumber((data.page - 1) * pageSize + 1)} to {formatNumber(Math.min(total, data.page * pageSize))}</strong> of {formatNumber(total)}</span>
            <span className="ig-ae-pager-btns">
              <button type="button" onClick={() => goToPage(Math.max(1, data.page - 1))} disabled={data.page <= 1 || loading} aria-label="Previous page">{DashIcon.chevronLeft}<span>Previous</span></button>
              <strong aria-live="polite">Page {data.page} of {lastPage}</strong>
              <button type="button" onClick={() => goToPage(Math.min(lastPage, data.page + 1))} disabled={data.page >= lastPage || loading} aria-label="Next page"><span>Next</span>{DashIcon.chevronRight}</button>
            </span>
          </nav>
        </div>
      )}
    </section>
  );
}

export default IgAllCityRsvps;
