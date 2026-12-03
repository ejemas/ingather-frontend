// City picker (Dec 2026): shown on an HQ's own pre-event dashboard when the account has cities.
// HQ picks which RSVP page each city sends guests to. When it's on, guests who open HQ's RSVP link
// choose their city and RSVP on that city's own page (city QR pass, success page and community links).
// Renders nothing for accounts without cities, while HQ is managing a city, or if anything fails.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { getCityPicker, saveCityPicker } from '../api/preEventService';
import { useToast } from './Toast';
import { getCityMode } from '../utils/cityMode';

const shortDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const choicesFromSetup = (setup) => {
  const choices = {};
  (setup?.routes || []).forEach((route) => { choices[route.cityId] = String(route.preEventId); });
  return choices;
};

const sameChoices = (a, b) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) => (a[key] || '') === (b[key] || ''));
};

function IgCityPickerCard({ preEventId }) {
  const toast = useToast();
  const [setup, setSetup] = useState(null);
  const [enabled, setEnabled] = useState(false);
  const [choices, setChoices] = useState({});
  const [saving, setSaving] = useState(false);

  const applySetup = useCallback((data) => {
    if (!data?.available) { setSetup(null); return; }
    setSetup(data);
    setEnabled(data.enabled === true);
    setChoices(choicesFromSetup(data));
  }, []);

  useEffect(() => {
    // A city's dashboard (HQ managing a city) never has cities of its own.
    if (!preEventId || getCityMode()) return undefined;
    let active = true;
    getCityPicker(preEventId)
      .then((data) => { if (active) applySetup(data); })
      .catch(() => { if (active) setSetup(null); });
    return () => { active = false; };
  }, [preEventId, applySetup]);

  const savedChoices = useMemo(() => choicesFromSetup(setup), [setup]);
  const chosenCount = Object.values(choices).filter(Boolean).length;
  const dirty = Boolean(setup) && (enabled !== (setup.enabled === true) || !sameChoices(choices, savedChoices));

  if (!setup) return null;

  const save = async () => {
    if (enabled && chosenCount === 0) {
      toast.error('Choose an RSVP page for at least one city first.');
      return;
    }
    const routes = setup.cities
      .filter((city) => choices[city.id])
      .map((city) => ({ cityId: city.id, preEventId: Number(choices[city.id]) }));
    setSaving(true);
    try {
      const data = await saveCityPicker(preEventId, { enabled, routes });
      applySetup(data);
      toast.success(enabled ? 'City picker is on. Guests now choose their city.' : 'City picker saved.');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not save the city picker. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="ig-db-card ig-pd-citypicker" aria-labelledby="ig-pd-citypicker-title">
      <span className="ig-db-card-title">
        <strong id="ig-pd-citypicker-title">City picker</strong>
        <span>One RSVP link for all your cities. Guests choose their city, then RSVP on that city's page and see its community links.</span>
      </span>

      <button type="button" role="switch" id="ig-pd-citypicker-on" aria-checked={enabled} className={`ig-pd-toggle${enabled ? ' is-on' : ''}`} onClick={() => setEnabled((value) => !value)}>
        <span>
          <strong>Let guests choose their city</strong>
          <span>{enabled ? 'On: this page shows "Choose your city" instead of its own form.' : 'Off: guests RSVP on this page as usual.'}</span>
        </span>
        <span className={`ig-db-switch${enabled ? ' is-on' : ''}`}><span /></span>
      </button>

      <div className="ig-pd-cp-grid">
        {setup.cities.map((city) => {
          const selectId = `ig-pd-cp-${city.id}`;
          const hasPages = city.preEvents.length > 0;
          return (
            <div className="ig-st-field" key={city.id}>
              <label htmlFor={selectId}>{city.cityName}</label>
              <select
                id={selectId}
                className="ig-pd-select"
                value={choices[city.id] || ''}
                disabled={!hasPages}
                onChange={(event) => setChoices((current) => ({ ...current, [city.id]: event.target.value }))}
              >
                <option value="">{hasPages ? 'Not shown to guests' : 'No RSVP page yet'}</option>
                {city.preEvents.map((page) => (
                  <option key={page.id} value={page.id}>
                    {page.title}{shortDate(page.eventDate) ? `, ${shortDate(page.eventDate)}` : ''}{page.isRsvpActive ? '' : ' (paused)'}
                  </option>
                ))}
              </select>
              {!hasPages && <span className="ig-pd-hint">The {city.cityName} lead creates this city's RSVP page first.</span>}
            </div>
          );
        })}
      </div>

      <span className="ig-pd-hint">
        Guests register on the city's page, so they get that city's QR pass and appear in that city's guest list and on your Cities page.
      </span>

      <div className="ig-pd-save ig-pd-cp-save">
        {dirty && <span className="ig-pd-dirty" role="status"><i aria-hidden="true" />You have unsaved changes</span>}
        <button type="button" className="ig-db-btn-primary ig-pd-save-btn" onClick={save} disabled={saving || !dirty}>
          {saving ? <><span className="ig-st-spinner is-inline" aria-hidden="true" />Saving…</> : 'Save City Picker'}
        </button>
      </div>
    </section>
  );
}

export default IgCityPickerCard;
