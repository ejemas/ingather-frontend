// "I'll be attending" flyer setup on the pre-event dashboard (Dec 2026, paid plans).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAttendingFlyer, saveAttendingFlyer } from '../api/preEventService';
import { PLAN_PRICES } from '../config/pricing';
import { getCityMode } from '../utils/cityMode';
import { naira } from '../utils/ticketFees';
import { DEFAULT_CONFIG, GUIDE_SIZE, boxSize, designerSizes, prepareDesign } from '../utils/attendingFlyer';
import { FlyerCanvas, FlyerMakerSheet, useDesign } from './IgFlyerMaker';
import { useToast } from './Toast';

const SHAPES = [['square', 'Square'], ['rounded', 'Rounded'], ['circle', 'Circle']];
const NAME_STYLES = [
  { id: 'soft', label: 'Soft bar', textColor: '#111111', barColor: '#FFE2B8' },
  { id: 'dark', label: 'Dark bar', textColor: '#FFFFFF', barColor: '#111111' },
  { id: 'light', label: 'White bar', textColor: '#111111', barColor: '#FFFFFF' },
  { id: 'none', label: 'No bar', textColor: '#FFFFFF', barColor: null }
];
const SAMPLE_NAME = 'Adaeze Okonkwo';
const MIN = { photo: { w: 0.08, h: 0.06 }, name: { w: 0.12, h: 0.025 } };
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

const Lock = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>;
const Tick = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

const px = ({ w, h }) => `${w} × ${h} px`;

// Width and height lines around the flyer, like on a drawing plan.
function Dimensions({ size, children, style }) {
  return (
    <div className="ig-fl-dims" style={style}>
      <span className="ig-fl-dim is-w"><i /><span>Width {size.w} px</span><i /></span>
      <span className="ig-fl-dim is-h"><i /><span>Height {size.h} px</span><i /></span>
      <div className="ig-fl-dims-body">{children}</div>
    </div>
  );
}

function DesignerStrip({ config, size }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(designerSizes(config, size));
      toast.success('Sizes copied. Paste them to your designer.');
    } catch (err) {
      toast.error('Could not copy. Send your designer the sizes shown on the flyer.');
    }
  };
  return (
    <div className="ig-fl-designer">
      <span><strong>Working with a designer?</strong>Send them these sizes so nothing gets stretched.</span>
      <button type="button" className="ig-db-btn-ghost" onClick={copy}>Copy sizes</button>
    </div>
  );
}

// A box the organiser drags into place, on top of the design. Positions are fractions of the design.
function PlaceBox({ id, label, box, size, ratio, circle, onChange }) {
  const drag = useRef(null);

  const move = (dx, dy) => onChange({ ...box, x: clamp(box.x + dx, 0, 1 - box.w), y: clamp(box.y + dy, 0, 1 - box.h) });
  const resizeFrom = (start, dx, dy) => {
    let w = clamp(start.w + dx, MIN[id].w, 1 - start.x);
    let h = clamp(start.h + dy, MIN[id].h, 1 - start.y);
    if (circle) {
      // Keep a true circle: same width and height in pixels.
      const side = Math.min(Math.max(w, h / ratio), 1 - start.x, (1 - start.y) / ratio);
      w = side;
      h = side * ratio;
    }
    onChange({ ...start, w, h });
  };

  const start = (event, mode) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const rect = event.currentTarget.closest('.ig-fl-place').getBoundingClientRect();
    drag.current = { mode, box, x: event.clientX, y: event.clientY, rect };
  };
  const during = (event) => {
    if (!drag.current) return;
    event.stopPropagation();
    const { mode, box: from, x, y, rect } = drag.current;
    const dx = (event.clientX - x) / rect.width;
    const dy = (event.clientY - y) / rect.height;
    if (mode === 'move') onChange({ ...from, x: clamp(from.x + dx, 0, 1 - from.w), y: clamp(from.y + dy, 0, 1 - from.h) });
    else resizeFrom(from, dx, dy);
  };
  const stop = () => { drag.current = null; };
  const onKeyDown = (event) => {
    const step = 0.01;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const by = moves[event.key];
    if (!by) return;
    event.preventDefault();
    if (event.shiftKey) resizeFrom(box, by[0], by[1]); else move(by[0], by[1]);
  };

  return (
    <div
      className={`ig-fl-box is-${id}`}
      role="group"
      tabIndex={0}
      aria-label={`${label} box, ${px(boxSize(box, size))}. Use the arrow keys to move it, and Shift with the arrow keys to resize it.`}
      style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }}
      onPointerDown={(event) => start(event, 'move')}
      onPointerMove={during}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={onKeyDown}
    >
      <span className={`ig-fl-box-label${id === 'photo' ? (box.y > 0.06 ? '' : ' is-in') : (box.y + box.h < 0.94 ? ' is-below' : '')}${box.x > 0.5 ? ' is-right' : ''}`}>{label} {px(boxSize(box, size))}</span>
      <span className="ig-fl-box-corner" aria-hidden="true" onPointerDown={(event) => start(event, 'resize')} onPointerMove={during} onPointerUp={stop} onPointerCancel={stop} />
    </div>
  );
}

function Benefit({ children }) {
  return <li><span><Tick /></span>{children}</li>;
}

function IgFlyerSetup({ preEventId, eventTitle, onUpgrade }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [publicLink, setPublicLink] = useState(false);
  const [newDesign, setNewDesign] = useState(null); // chosen but not saved yet
  const [dirty, setDirty] = useState(false);
  const [working, setWorking] = useState(''); // 'design' | 'save' | 'toggle'
  const [error, setError] = useState('');
  const [trying, setTrying] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    let alive = true;
    getAttendingFlyer(preEventId).then((result) => {
      if (!alive) return;
      setData(result);
      if (result.flyer) { setConfig(result.flyer.config); setPublicLink(result.flyer.publicLink); }
    }).catch(() => { if (alive) setData(null); });
    return () => { alive = false; };
  }, [preEventId]);

  const saved = data?.flyer || null;
  const current = newDesign
    ? { designUrl: newDesign.dataUrl, width: newDesign.width, height: newDesign.height, name: newDesign.originalName }
    : saved && { designUrl: saved.designUrl, width: saved.width, height: saved.height, name: saved.designName };
  const { design, failed, retry } = useDesign(current?.designUrl);
  const closeTry = useCallback(() => setTrying(false), []);

  if (!data || !data.ready) return null;
  const managing = Boolean(getCityMode());

  const change = (next) => { setConfig(next); setDirty(true); };
  const setPhoto = (photo) => change({ ...config, photo: { ...config.photo, ...photo } });
  const setName = (name) => change({ ...config, name: { ...config.name, ...name } });

  const setShape = (shape) => {
    if (shape !== 'circle' || !current) { setPhoto({ shape }); return; }
    const ratio = current.width / current.height;
    const { x, y, w, h } = config.photo;
    const side = Math.min(w, h / ratio);
    setPhoto({ shape, w: side, h: side * ratio, x: x + (w - side) / 2, y: y + (h - side * ratio) / 2 });
  };

  const chooseDesign = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setWorking('design');
    try {
      const prepared = await prepareDesign(file);
      setNewDesign(prepared);
      setConfig((now) => ({ ...now, size: prepared.source }));
      if (config.photo.shape === 'circle') {
        const ratio = prepared.width / prepared.height;
        const side = Math.min(config.photo.w, (1 - config.photo.y) / ratio);
        setConfig((now) => ({ ...now, photo: { ...now.photo, w: side, h: side * ratio } }));
      }
      // A see-through cut-out nearly always means the photo goes behind it.
      if (prepared.transparent) setConfig((now) => ({ ...now, photo: { ...now.photo, behind: true } }));
      setDirty(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setWorking('');
    }
  };

  const send = async (enabled, kind) => {
    setError('');
    setWorking(kind);
    try {
      const result = await saveAttendingFlyer(preEventId, {
        enabled,
        publicLink,
        config,
        design: newDesign ? { dataUrl: newDesign.dataUrl, originalName: newDesign.originalName, width: newDesign.width, height: newDesign.height } : undefined
      });
      setData((now) => ({ ...now, flyer: result.flyer }));
      setConfig(result.flyer.config);
      setPublicLink(result.flyer.publicLink);
      setNewDesign(null);
      setDirty(false);
      toast.success(kind === 'toggle'
        ? (enabled ? 'Flyer is on. Guests see it after they RSVP.' : 'Flyer is off. Guests no longer see it.')
        : 'Flyer saved.');
    } catch (err) {
      if (err.response?.data?.code === 'PLAN_REQUIRED') setData((now) => ({ ...now, available: false, canUpgrade: !managing }));
      setError(err.response?.data?.error || 'Could not save the flyer. Check your connection and try again.');
    } finally {
      setWorking('');
    }
  };

  const fileInput = <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="ig-fl-file" onChange={chooseDesign} aria-label="Choose your flyer design" tabIndex={-1} />;

  // Free plan, or paid with no design yet: the same card with a sample flyer.
  if (!data.available || !current) {
    const locked = !data.available;
    return (
      <section className="ig-db-card ig-fl-intro" aria-labelledby="ig-fl-intro-title">
        <div className={`ig-fl-intro-art${locked ? '' : ' is-guide'}`}>
          {!locked && (
            <Dimensions size={GUIDE_SIZE} style={{ maxWidth: 300 }}>
              <img src="/flyer-sample.jpg" alt="Sample flyer showing where each guest and their name go" width="560" height="700" />
              {[['photo', 'Photo', { x: 0.2685, y: 0.436 }], ['name', 'Name', { x: 0.2315, y: 0.78 }]].map(([id, label, at]) => (
                <span key={id} className="ig-fl-box is-still" style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%`, width: `${DEFAULT_CONFIG[id].w * 100}%`, height: `${DEFAULT_CONFIG[id].h * 100}%` }}>
                  <span className={`ig-fl-box-label${id === 'name' ? ' is-below' : ''}`}>{label} {px(boxSize(DEFAULT_CONFIG[id], GUIDE_SIZE))}</span>
                </span>
              ))}
            </Dimensions>
          )}
          {locked && <img src="/flyer-sample.jpg" alt="Sample flyer that says I will be attending, with a guest shown in the middle and their name below" width="280" height="350" loading="lazy" />}
          <span className="ig-fl-sample">Sample</span>
        </div>
        <div className="ig-fl-intro-copy">
          {locked && <span className="ig-fl-pill"><Lock />Available on paid plans</span>}
          <h2 id="ig-fl-intro-title">Let guests tell everyone <mark>they're coming</mark></h2>
          <p>Guests add their photo and name to your flyer right after they RSVP, then share it on WhatsApp and Instagram. Every share puts your event in front of their friends.</p>
          <ul>
            <Benefit>Your own design, with no Ingather mark</Benefit>
            <Benefit>Name filled in from the RSVP; photos stay on the guest's phone</Benefit>
            <Benefit>See how many flyers your guests made</Benefit>
          </ul>
          {error && <p className="ig-fl-error" role="alert">{error}</p>}
          {locked ? (
            data.canUpgrade && !managing ? (
              <div className="ig-fl-intro-actions">
                <button type="button" className="ig-db-btn-primary" onClick={onUpgrade}>Upgrade this event · from {naira(PLAN_PRICES.single)}</button>
                <Link to="/billing" className="ig-db-btn-ghost">See plans</Link>
              </div>
            ) : <p className="ig-fl-note">{managing ? "Plans for this city are bought from your HQ's Plans & billing page." : 'Your HQ activates plans for this city. Ask your HQ to cover this event.'}</p>
          ) : (
            <div className="ig-fl-intro-actions">
              {fileInput}
              <button type="button" className="ig-db-btn-primary" onClick={() => fileRef.current?.click()} disabled={working === 'design'}>{working === 'design' ? 'Opening your design…' : 'Upload your design'}</button>
              <span className="ig-fl-note">JPEG, PNG or WebP. 1080 × 1350 looks best.</span>
            </div>
          )}
          {!locked && <DesignerStrip config={DEFAULT_CONFIG} size={GUIDE_SIZE} />}
        </div>
      </section>
    );
  }

  const busy = Boolean(working);
  const size = config.size || { w: current.width, h: current.height };
  const barColor = config.name.barColor;
  const activeStyle = NAME_STYLES.find((style) => style.textColor === config.name.textColor && style.barColor === barColor)?.id;
  const flyerPath = `${window.location.host}/rsvp/${data.slug}/flyer`;
  const on = Boolean(saved?.enabled);

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(`${window.location.origin}/rsvp/${data.slug}/flyer`); toast.success('Flyer link copied.'); }
    catch (err) { toast.error('Could not copy. Select the link and copy it.'); }
  };

  return (
    <section className="ig-db-card ig-fl-setup" aria-labelledby="ig-fl-title">
      {fileInput}
      <div className="ig-fl-preview">
        <Dimensions size={size} style={{ maxWidth: `min(100%, ${Math.round(470 * (current.width / current.height)) + 30}px)` }}>
        <div className="ig-fl-place" style={{ aspectRatio: `${current.width} / ${current.height}` }}>
          {design ? (
            <>
              <FlyerCanvas design={design} config={config} name={SAMPLE_NAME} width={860} role="img" aria-label="Preview of your flyer with a sample guest" />
              <PlaceBox id="photo" label="Photo" box={config.photo} size={size} ratio={current.width / current.height} circle={config.photo.shape === 'circle'} onChange={setPhoto} />
              <PlaceBox id="name" label="Name" box={config.name} size={size} ratio={current.width / current.height} onChange={setName} />
            </>
          ) : failed ? (
            <div className="ig-fl-problem"><strong>Your design didn't load</strong><button type="button" className="ig-db-btn-ghost" onClick={retry}>Try again</button></div>
          ) : <span className="ig-fl-loading" role="status">Loading your design…</span>}
        </div>
        </Dimensions>
        <p>Drag the Photo and Name boxes into place. Pull a corner to resize, and the sizes update.</p>
        <DesignerStrip config={config} size={size} />
      </div>

      <div className="ig-fl-controls">
        <div className="ig-fl-head">
          <span className="ig-db-card-title"><strong id="ig-fl-title">"I'll be attending" flyer</strong><span>Guests add their photo and name to your design and share it before the event.</span></span>
          {saved && (
            <span className="ig-fl-status">
              <span className={`ig-fl-pill${on ? ' is-on' : ''}`}>{on && <Tick />}{on ? 'On' : 'Off'}</span>
              <button type="button" onClick={() => send(!on, 'toggle')} disabled={busy}>{working === 'toggle' ? 'Saving…' : on ? 'Turn off' : 'Turn on'}</button>
            </span>
          )}
        </div>

        <div className="ig-fl-filerow">
          <span><strong>{current.name || 'Your design'}</strong><span>{size.w === 1080 && size.h === 1350 ? '1080 × 1350, the best size for WhatsApp and Instagram.' : `${size.w} × ${size.h}. 1080 × 1350 looks best on WhatsApp and Instagram.`}</span></span>
          <button type="button" className="ig-db-btn-ghost" onClick={() => fileRef.current?.click()} disabled={busy}>{working === 'design' ? 'Opening…' : 'Replace'}</button>
        </div>

        <div className="ig-fl-group">
          <span className="ig-fl-label" id="ig-fl-shape">Photo shape</span>
          <div className="ig-fl-shaperow">
            <div className="ig-fl-seg" role="radiogroup" aria-labelledby="ig-fl-shape">
              {SHAPES.map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={config.photo.shape === id} className={config.photo.shape === id ? 'is-on' : ''} onClick={() => setShape(id)}>{label}</button>
              ))}
            </div>
            <label className="ig-fl-check">
              <input type="checkbox" checked={config.photo.behind} onChange={(event) => setPhoto({ behind: event.target.checked })} />
              <span>Put the photo behind my design<small>For a PNG with a transparent cut-out</small></span>
            </label>
          </div>
        </div>

        <div className="ig-fl-group">
          <span className="ig-fl-label" id="ig-fl-style">Name style</span>
          <div className="ig-fl-styles" role="radiogroup" aria-labelledby="ig-fl-style">
            {NAME_STYLES.map((style) => (
              <button key={style.id} type="button" role="radio" aria-checked={activeStyle === style.id} className={activeStyle === style.id ? 'is-on' : ''} onClick={() => setName({ textColor: style.textColor, barColor: style.barColor })}>
                <span><em style={{ background: style.barColor || 'transparent', color: style.textColor }}>Adaeze</em></span>
                {style.label}
              </button>
            ))}
          </div>
          <div className="ig-fl-colors">
            <span>Or pick your own:</span>
            <label><input type="color" value={config.name.textColor.toLowerCase()} onChange={(event) => setName({ textColor: event.target.value.toUpperCase() })} />Text colour</label>
            <label><input type="color" value={(barColor || '#ffffff').toLowerCase()} onChange={(event) => setName({ barColor: event.target.value.toUpperCase() })} />Bar colour</label>
          </div>
        </div>

        <div className="ig-fl-public">
          <button type="button" role="switch" aria-checked={publicLink} className={`ig-pd-toggle${publicLink ? ' is-on' : ''}`} onClick={() => { setPublicLink(!publicLink); setDirty(true); }}>
            <span><strong>Public flyer link</strong><span>{publicLink ? 'On. Anyone with the link can make a flyer, even without an RSVP.' : 'Off. Only guests who RSVP can make a flyer.'}</span></span>
            <span className={`ig-db-switch${publicLink ? ' is-on' : ''}`}><span /></span>
          </button>
          {saved?.publicLink && publicLink && on && (
            <div className="ig-fl-linkrow"><span>{flyerPath}</span><button type="button" className="ig-db-btn-ghost" onClick={copyLink}>Copy link</button></div>
          )}
        </div>

        {error && <p className="ig-fl-error" role="alert">{error}</p>}

        <div className="ig-fl-foot">
          <span className="ig-fl-count">
            {dirty || !saved ? 'Not saved yet' : <><strong>{saved.madeCount.toLocaleString()}</strong> {saved.madeCount === 1 ? 'flyer' : 'flyers'} made from {data.rsvps.toLocaleString()} {data.rsvps === 1 ? 'RSVP' : 'RSVPs'}</>}
          </span>
          <span className="ig-fl-foot-actions">
            <button type="button" className="ig-db-btn-ghost" onClick={() => setTrying(true)} disabled={!design || busy}>Try it with my photo</button>
            <button type="button" className="ig-db-btn-primary" onClick={() => send(saved ? saved.enabled : true, 'save')} disabled={!design || busy || (saved && !dirty)}>{working === 'save' ? 'Saving…' : 'Save flyer'}</button>
          </span>
        </div>
      </div>

      {trying && (
        <FlyerMakerSheet
          flyer={{ ...current, config }}
          eventTitle={eventTitle}
          initialName={SAMPLE_NAME}
          test
          label="Try your flyer"
          backLabel="Back to setup"
          onClose={closeTry}
        />
      )}
    </section>
  );
}

export default IgFlyerSetup;
