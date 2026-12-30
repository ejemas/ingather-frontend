// Landing page motion (Dec 2026). Small, one-time movements as sections scroll into view.
// Without IntersectionObserver, or with "reduce motion" on, everything simply shows as it is.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

export const canAnimate = () => (
  typeof window !== 'undefined'
  && typeof window.IntersectionObserver === 'function'
  && typeof window.requestAnimationFrame === 'function'
  && typeof window.matchMedia === 'function'
  && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
);

// Marks each [data-reveal] element with data-seen the first time it is on screen (or already passed).
export function useReveal(rootRef, enabled, refresh) {
  useLayoutEffect(() => {
    if (!enabled || !rootRef.current) return undefined;
    const waiting = new Set(rootRef.current.querySelectorAll('[data-reveal]:not([data-seen])'));
    const show = (node) => {
      node.setAttribute('data-seen', '');
      waiting.delete(node);
      observer.unobserve(node);
    };
    const observer = new window.IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting);
      visible.forEach((entry) => show(entry.target));
      // Jumped past some (End key, a menu link, a reload part-way down)? Those are shown too.
      if (visible.length || entries.some((entry) => entry.boundingClientRect.bottom < 0)) {
        [...waiting].filter((node) => node.getBoundingClientRect().bottom < 0).forEach(show);
      }
    }, { rootMargin: '0px 0px -10% 0px' });
    waiting.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [rootRef, enabled, refresh]);
}

// Which section the reader is in, for the dot in the menu.
export function useCurrentSection(ids) {
  const [current, setCurrent] = useState(ids[0]);
  useEffect(() => {
    if (typeof window.IntersectionObserver !== 'function') return undefined;
    const observer = new window.IntersectionObserver((entries) => {
      const hit = entries.find((entry) => entry.isIntersecting);
      if (hit) setCurrent(hit.target.id);
    }, { rootMargin: '-40% 0px -55% 0px' });
    ids.forEach((id) => { const node = document.getElementById(id); if (node) observer.observe(node); });
    return () => observer.disconnect();
  }, [ids]);
  return current;
}

// true while the element is on screen.
function useOnScreen(ref, enabled, threshold = 0.35) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!enabled || !ref.current) return undefined;
    const observer = new window.IntersectionObserver((entries) => setOn(entries[entries.length - 1].isIntersecting), { threshold });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, enabled, threshold]);
  return on;
}

// Counts up once when it comes into view. spoken: screen readers get the final number.
export function CountUp({ to, from = 0, duration = 1100, delay = 0, spoken = false }) {
  const [animate] = useState(canAnimate);
  const [value, setValue] = useState(animate ? from : to);
  const [started, setStarted] = useState(false);
  const ref = useRef(null);
  const on = useOnScreen(ref, animate && !started, 0.6);
  useEffect(() => { if (on) setStarted(true); }, [on]);
  useEffect(() => {
    if (!started) return undefined;
    let frame;
    const begin = window.performance.now() + delay;
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - begin) / duration));
      setValue(Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [started, from, to, duration, delay]);
  return (
    <>
      <b className="ig-lp-num" ref={ref} aria-hidden={spoken || undefined}>{value}</b>
      {spoken && <b className="ig-lp-sr">{to}</b>}
    </>
  );
}

const REST = 1;
const LIVE_STEPS = 12; // then the bars rest until the chart is scrolled back into view

// Bars grow in, then drift up and down for a while as if new guests are arriving.
export function LiveBars({ bars, className }) {
  const [animate] = useState(canAnimate);
  const ref = useRef(null);
  const on = useOnScreen(ref, animate);
  const [grown, setGrown] = useState(!animate);
  const [scales, setScales] = useState(() => bars.map(() => REST));
  const [hover, setHover] = useState(false);

  useEffect(() => { if (on) setGrown(true); }, [on]);

  useEffect(() => {
    if (!on || hover) return undefined;
    let steps = 0;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      steps += 1;
      if (steps >= LIVE_STEPS) {
        setScales(bars.map(() => REST));
        window.clearInterval(timer);
        return;
      }
      // Tall bars mostly dip and short ones mostly climb, so nothing leaves the chart.
      setScales(bars.map(([height]) => {
        const top = Math.min(1.3, 100 / height);
        return Math.round((0.8 + Math.random() * (top - 0.8)) * 100) / 100;
      }));
    }, 1700);
    return () => window.clearInterval(timer);
  }, [on, hover, bars]);

  return (
    <div className={`${className}${grown ? ' is-in' : ''}`} ref={ref} onPointerEnter={() => { setHover(true); setScales(bars.map(() => REST)); }} onPointerLeave={() => setHover(false)}>
      {bars.map(([height, color, label], i) => (
        <div key={`${height}-${color}`} className="ig-lp-livebar" style={{ height: `${height}%` }}>
          <i style={{ background: color, transform: `scaleY(${grown ? scales[i] : 0})`, transitionDelay: grown && scales[i] === REST ? `${i * 45}ms` : '0ms' }} />
          {label && <span>{label}</span>}
        </div>
      ))}
    </div>
  );
}

const ARRIVALS = [['Tunde Bakare', '9:39'], ['Emeka Chukwu', '9:40'], ['Ifeoma Nwosu', '9:41'], ['Adaeze Okafor', '9:42']];

// Hero: a few guests check in one after another, the count follows, then it rests on 642.
export function HeroLive({ total, check }) {
  const [animate] = useState(canAnimate);
  const last = ARRIVALS.length - 1;
  const [step, setStep] = useState(animate ? 0 : last);
  useEffect(() => {
    if (!animate || step >= last) return undefined;
    const timer = window.setTimeout(() => setStep((n) => n + 1), step === 0 ? 2600 : 2200);
    return () => window.clearTimeout(timer);
  }, [animate, step, last]);
  const [name, time] = ARRIVALS[step];
  return (
    <>
      <div className="ig-lp-livecard" aria-hidden="true">
        <div className="ig-lp-livecard-top"><span>Live check-ins</span><span className="ig-lp-dot is-pulse" /></div>
        <div className="ig-lp-livecard-num">
          <span>{step === 0 && animate ? <CountUp to={total - last} duration={900} /> : <b className="ig-lp-num is-tick" key={step}>{total - last + step}</b>}</span>
          <span>guests in</span>
        </div>
        <div className="ig-lp-livecard-bar"><div /></div>
        <div className="ig-lp-livecard-row"><span>First-timers</span><strong>118</strong></div>
      </div>
      <div className="ig-lp-hero-toast" aria-hidden="true">
        <span className="ig-lp-hero-toast-icon" key={`i${step}`}>{check}</span>
        <span className="ig-lp-hero-toast-text" key={step}><strong>{name}</strong> checked in, {time}</span>
      </div>
    </>
  );
}

const DRAW = ['Tunde Bakare', 'Ifeoma Nwosu', 'Emeka Chukwu', 'Adaeze Okafor', 'Musa Ibrahim', 'Tunde Bakare', 'Ifeoma Nwosu', 'Emeka Chukwu', 'Chiamaka Eze'];

// Gift draw: names spin past, slow down and stop on the winner.
export function GiftDraw() {
  const [animate] = useState(canAnimate);
  const ref = useRef(null);
  const last = DRAW.length - 1;
  const [step, setStep] = useState(animate ? 0 : last);
  const [started, setStarted] = useState(false);
  const on = useOnScreen(ref, animate && !started, 0.9);
  useEffect(() => { if (on) setStarted(true); }, [on]);
  useEffect(() => {
    if (!started || step >= last) return undefined;
    const timer = window.setTimeout(() => setStep((n) => n + 1), 110 + step * step * 6);
    return () => window.clearTimeout(timer);
  }, [started, step, last]);
  const won = step === last;
  return (
    <div className={`ig-lp-gifttoast${won ? ' has-won' : ''}`} ref={ref} aria-hidden="true">
      <span><strong>{DRAW[step]}</strong>{won && ' won a gift'}</span>
      <span className="ig-lp-giftchip">Gifted</span>
    </div>
  );
}
