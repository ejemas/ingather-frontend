// The guest's flyer maker (Dec 2026): add a photo, check the name, share or save.
// Everything happens on the guest's phone. The photo is never uploaded.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  NAME_MAX, boxPixels, cleanName, drawFlyer, fontsReady, loadDesign, loadPhoto, makeFlyerFile,
  photoLooksSmall, photoPlacement, saveFile, startingName
} from '../utils/attendingFlyer';
import '../styles/IgFlyer.css';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
const BackIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" {...stroke}><path d="M15 5l-7 7 7 7" /></svg>;
const PhotoIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" {...stroke}><rect x="3.5" y="5" width="17" height="14" rx="3" /><circle cx="9" cy="10.5" r="1.8" /><path d="M20.5 16l-5-4.5L6 19" /></svg>;
const ShareIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" {...stroke}><path d="M12 15V4M8 8l4-4 4 4" /><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>;
const SaveIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" {...stroke}><path d="M12 4v11M8 11l4 4 4-4" /><path d="M5 19h14" /></svg>;
const CheckIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" {...stroke} strokeWidth="2.6"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

// Loads the organiser's design once, ready to draw.
export function useDesign(url) {
  const [state, setState] = useState({ design: null, failed: false, url: '' });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!url) return undefined;
    let alive = true;
    setState({ design: null, failed: false, url });
    loadDesign(url)
      .then((design) => { if (alive) setState({ design, failed: false, url }); })
      .catch(() => { if (alive) setState({ design: null, failed: true, url }); });
    return () => { alive = false; };
  }, [url, tries]);
  const retry = useCallback(() => setTries((n) => n + 1), []);
  const current = state.url === url ? state : { design: null, failed: false };
  return { design: current.design, failed: current.failed, retry };
}

export function FlyerCanvas({ design, config, photo, view, name, width = 720, className = '', canvasRef, ...rest }) {
  const ownRef = useRef(null);
  const ref = canvasRef || ownRef;
  const [fonts, setFonts] = useState(false);
  useEffect(() => {
    let alive = true;
    fontsReady().then(() => { if (alive) setFonts(true); });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (ref.current && design) drawFlyer(ref.current, { design, config, photo, view, name, width });
  }, [ref, design, config, photo, view, name, width, fonts]);
  return <canvas ref={ref} className={`ig-fl-canvas ${className}`} {...rest} />;
}

const canShareFiles = () => {
  try {
    const probe = new File([new Blob(['x'], { type: 'image/jpeg' })], 'flyer.jpg', { type: 'image/jpeg' });
    return Boolean(navigator.share && navigator.canShare && navigator.canShare({ files: [probe] }));
  } catch (error) { return false; }
};

const START_VIEW = { zoom: 1, x: 0, y: 0.4 }; // a little towards the top, where faces usually are

// The maker itself. onMade runs once for each finished flyer; test is the organiser trying it out.
export function FlyerMaker({ flyer, eventTitle, initialName = '', onMade, onBack, backLabel = 'Back', test = false, note = null }) {
  const { design, failed, retry } = useDesign(flyer.designUrl);
  const [photo, setPhoto] = useState(null);
  const [view, setView] = useState(START_VIEW);
  const [name, setName] = useState(() => startingName(initialName));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // { file, url }
  const fileRef = useRef(null);
  const canvasRef = useRef(null);
  const pointers = useRef(new Map());
  const pinch = useRef(0);
  const moved = useRef(false);
  const counted = useRef(false);
  const shareable = canShareFiles();
  const { config } = flyer;

  useEffect(() => () => { if (done?.url) URL.revokeObjectURL(done.url); }, [done]);

  const pickPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      setPhoto(await loadPhoto(file));
      setView(START_VIEW);
      counted.current = false;
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const windowBox = useCallback(() => boxPixels(config.photo, design.naturalWidth, design.naturalHeight), [config, design]);

  const zoomTo = (next) => setView((current) => {
    const zoom = Math.min(4, Math.max(1, typeof next === 'function' ? next(current.zoom) : next));
    const before = photoPlacement(photo, windowBox(), current);
    const after = photoPlacement(photo, windowBox(), { ...current, zoom });
    const ratio = after.scale / before.scale;
    const keep = (value, spare, spareAfter) => (spareAfter > 0 ? Math.min(1, Math.max(-1, (value * spare * ratio) / spareAfter)) : value);
    return { zoom, x: keep(current.x, before.spareX, after.spareX), y: keep(current.y, before.spareY, after.spareY) };
  });

  const nudge = (dx, dy) => setView((current) => {
    const at = photoPlacement(photo, windowBox(), current);
    const shift = (value, delta, spare) => (spare > 0.5 ? Math.min(1, Math.max(-1, value + delta / spare)) : value);
    return { ...current, x: shift(current.x, dx, at.spareX), y: shift(current.y, dy, at.spareY) };
  });

  const spread = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const onPointerDown = (event) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) moved.current = false;
    if (pointers.current.size === 2) pinch.current = spread();
  };
  const onPointerMove = (event) => {
    const last = pointers.current.get(event.pointerId);
    if (!last || !photo || !design) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (Math.hypot(event.clientX - last.x, event.clientY - last.y) > 1) moved.current = true;
    if (pointers.current.size === 2) {
      const now = spread();
      if (pinch.current > 0) { const ratio = now / pinch.current; zoomTo((zoom) => zoom * ratio); }
      pinch.current = now;
      return;
    }
    const scale = design.naturalWidth / canvasRef.current.getBoundingClientRect().width;
    nudge((event.clientX - last.x) * scale, (event.clientY - last.y) * scale);
  };
  const onPointerUp = (event) => {
    pointers.current.delete(event.pointerId);
    pinch.current = 0;
  };
  const onCanvasClick = () => { if (!photo && !busy) fileRef.current?.click(); };
  const onCanvasKey = (event) => {
    if (!photo) { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onCanvasClick(); } return; }
    const step = design.naturalWidth * 0.015;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[event.key]) { event.preventDefault(); nudge(...moves[event.key]); }
  };

  const share = async (file) => {
    try {
      await navigator.share({ files: [file] });
    } catch (err) {
      // Closing the share sheet is fine; anything else still leaves the save button.
      if (err?.name !== 'AbortError' && err?.name !== 'NotAllowedError') setError('Sharing did not open. Save the flyer, then share it from your photos.');
    }
  };

  const finish = async (action) => {
    setError('');
    setBusy(true);
    try {
      const file = await makeFlyerFile({ design, config, photo, view, name }, eventTitle);
      setDone({ file, url: URL.createObjectURL(file) });
      if (!counted.current) { counted.current = true; onMade?.(); }
      if (action === 'share') await share(file); else saveFile(file);
    } catch (err) {
      setError('Your flyer could not be made on this phone. Try a smaller photo.');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="ig-fl-maker">
        <div className="ig-fl-bar">
          <button type="button" onClick={() => { setDone(null); setError(''); }} aria-label="Back to editing"><BackIcon /></button>
          <strong>Make your flyer</strong>
        </div>
        <div className="ig-fl-body is-done">
          <div className="ig-fl-ready" role="status">
            <span className="ig-fl-ready-icon"><CheckIcon /></span>
            <h2>Your flyer is ready</h2>
          </div>
          <img className="ig-fl-result" src={done.url} alt={`Your flyer for ${eventTitle || 'this event'}`} />
          <span className="ig-fl-hint">You can also press and hold the picture to save it.</span>
          {error && <p className="ig-fl-error" role="alert">{error}</p>}
          <div className="ig-fl-stack">
            {shareable && <button type="button" className="ig-fl-primary" onClick={() => share(done.file)}><ShareIcon />Share to WhatsApp or Instagram</button>}
            <button type="button" className={shareable ? 'ig-fl-ghost' : 'ig-fl-primary'} onClick={() => saveFile(done.file)}><SaveIcon />{shareable ? 'Save to my phone' : 'Download flyer'}</button>
            {onBack && <button type="button" className="ig-fl-link" onClick={onBack}>{backLabel}</button>}
          </div>
          {note}
        </div>
      </div>
    );
  }

  const small = photo && design && photoLooksSmall(photo, config, design.naturalWidth, design.naturalHeight, view);

  return (
    <div className="ig-fl-maker">
      <div className="ig-fl-bar">
        {onBack && <button type="button" onClick={onBack} aria-label={backLabel}><BackIcon /></button>}
        <strong className={onBack ? '' : 'is-only'}>{test ? 'Try your flyer' : 'Make your flyer'}</strong>
      </div>
      <div className="ig-fl-body">
        <input ref={fileRef} type="file" accept="image/*" onChange={pickPhoto} className="ig-fl-file" aria-label="Choose your photo" tabIndex={-1} />
        {failed ? (
          <div className="ig-fl-problem" role="alert">
            <strong>The flyer didn't load</strong>
            <span>Check your internet connection and try again.</span>
            <button type="button" className="ig-fl-ghost" onClick={retry}>Try again</button>
          </div>
        ) : (
          <div className="ig-fl-stage" style={{ aspectRatio: `${flyer.width} / ${flyer.height}`, maxWidth: `min(100%, calc(52vh * ${flyer.width / flyer.height}))` }}>
            {design ? (
              <FlyerCanvas
                canvasRef={canvasRef}
                design={design}
                config={config}
                photo={photo}
                view={view}
                name={name.trim() ? name : 'Your name'}
                className={photo ? 'is-live' : 'is-empty'}
                role="button"
                tabIndex={0}
                aria-label={photo ? 'Your flyer. Drag, or use the arrow keys, to move your photo.' : 'Your flyer. Tap to add your photo.'}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onClick={onCanvasClick}
                onKeyDown={onCanvasKey}
              />
            ) : <span className="ig-fl-loading" role="status">Loading the flyer…</span>}
          </div>
        )}

        {photo && design && (
          <>
            <div className="ig-fl-tools">
              <button type="button" className="ig-fl-small" onClick={() => fileRef.current?.click()} disabled={busy}><PhotoIcon />Change photo</button>
              <label className="ig-fl-zoom">
                <svg width="14" height="14" viewBox="0 0 24 24" {...stroke}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4M8.5 11h5" /></svg>
                <input type="range" min="100" max="400" value={Math.round(view.zoom * 100)} onChange={(event) => zoomTo(Number(event.target.value) / 100)} aria-label="Zoom photo" />
                <svg width="16" height="16" viewBox="0 0 24 24" {...stroke}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4M8.5 11h5M11 8.5v5" /></svg>
              </label>
            </div>
            {small
              ? <span className="ig-fl-warn" role="status">This photo is small, so it may look blurry. A bigger one will look better.</span>
              : <span className="ig-fl-hint">Drag your photo to move it. Pinch or use the slider to zoom.</span>}
          </>
        )}

        <div className="ig-fl-field">
          <span><label htmlFor="ig-fl-name">Name on your flyer</label><em>{name.length}/{NAME_MAX}</em></span>
          <input id="ig-fl-name" type="text" value={name} maxLength={NAME_MAX} autoComplete="name" onChange={(event) => { setName(cleanName(event.target.value)); }} placeholder="Your name" />
        </div>

        {error && <p className="ig-fl-error" role="alert">{error}</p>}

        <div className="ig-fl-actions">
          {!photo ? (
            <button type="button" className="ig-fl-primary" disabled={busy || !design} onClick={() => fileRef.current?.click()}><PhotoIcon />{busy ? 'Opening your photo…' : 'Add your photo'}</button>
          ) : (
            <>
              {shareable && <button type="button" className="ig-fl-primary" disabled={busy || !name.trim()} onClick={() => finish('share')}><ShareIcon />{busy ? 'Please wait…' : 'Share'}</button>}
              <button type="button" className={shareable ? 'ig-fl-ghost' : 'ig-fl-primary'} disabled={busy || !name.trim()} onClick={() => finish('save')}><SaveIcon />Download</button>
            </>
          )}
        </div>
        {photo && !name.trim() && <span className="ig-fl-hint" role="status">Add your name to finish your flyer.</span>}
        <span className="ig-fl-hint">Your photo stays on your phone. Ingather never receives it.</span>
        {note}
      </div>
    </div>
  );
}

// The maker over the current page, full screen on phones.
export function FlyerMakerSheet({ onClose, label = 'Make your flyer', ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') { onClose(); return; }
      if (event.key !== 'Tab' || !ref.current) return;
      const items = [...ref.current.querySelectorAll('button:not(:disabled), input:not([tabindex="-1"]), [tabindex="0"], a[href]')];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, [onClose]);
  return createPortal(
    <div className="ig-fl ig-fl-overlay">
      <div className="ig-fl-sheet" role="dialog" aria-modal="true" aria-label={label} ref={ref} tabIndex={-1}>
        <FlyerMaker {...props} onBack={onClose} />
      </div>
    </div>,
    document.body
  );
}

// "Tell your friends you're coming" on the RSVP confirmed card.
export function FlyerInvite({ flyer, name, onOpen }) {
  const { design } = useDesign(flyer.designUrl);
  return (
    <div className="ig-fl-invite">
      <div className="ig-fl-invite-top">
        <span className="ig-fl-invite-thumb" style={{ aspectRatio: `${flyer.width} / ${flyer.height}` }}>
          {design && <FlyerCanvas design={design} config={flyer.config} name={startingName(name) || 'Your name'} width={252} aria-hidden="true" />}
        </span>
        <span className="ig-fl-invite-text">
          <strong>Tell your friends you're coming</strong>
          <span>Add your photo to the "I will be attending" flyer and share it on WhatsApp.</span>
        </span>
      </div>
      <button type="button" className="ig-fl-primary" onClick={onOpen}>Create my flyer</button>
    </div>
  );
}
