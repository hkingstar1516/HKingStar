// Motion for the portfolio. Restrained by design: smooth scrolling, one intro
// sequence, diagrams that animate only while on screen, and bar charts that
// draw in when they arrive. Nothing runs under prefers-reduced-motion.
import { gsap } from 'gsap';
import Lenis from 'lenis';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Smooth scrolling (Lenis), paused while a dialog is open ---------- */
let lenis: Lenis | null = null;
if (!reduce) {
  lenis = new Lenis({ anchors: { offset: -72 }, lerp: 0.12 });
  gsap.ticker.add((t) => lenis?.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  new MutationObserver(() => {
    if (document.querySelector('dialog[open]')) lenis?.stop();
    else lenis?.start();
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
}

/* ---------- Intro: hero content rises in, once ---------- */
const intro = document.querySelectorAll<HTMLElement>('.hero [data-intro]');
if (!reduce && intro.length) {
  gsap.from(intro, { y: 16, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08, delay: 0.05 });
}

/* ---------- Diagrams: run SMIL + CSS motion only while visible ---------- */
const arts = Array.from(document.querySelectorAll<SVGSVGElement>('svg.art'));
arts.forEach((s) => s.pauseAnimations?.());
if (!reduce && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        const svg = e.target as SVGSVGElement;
        if (e.isIntersecting) {
          svg.classList.add('play');
          svg.unpauseAnimations?.();
        } else {
          svg.classList.remove('play');
          svg.pauseAnimations?.();
        }
      }),
    { threshold: 0.15 },
  );
  arts.forEach((s) => io.observe(s));
}

/* ---------- Bar charts draw in on arrival ---------- */
const bars = document.querySelectorAll<HTMLElement>('[data-bars]');
if ('IntersectionObserver' in window && !reduce) {
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      }),
    { threshold: 0.2 },
  );
  bars.forEach((b) => io.observe(b));
} else {
  bars.forEach((b) => b.classList.add('in'));
}
