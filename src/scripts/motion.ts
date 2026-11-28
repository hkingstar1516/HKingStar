// Motion layer: GSAP (SplitText, ScrambleText, ScrollTrigger) for headings and
// numbers, a token-streaming agent trace, and cursor spotlight on cards.
// Everything is progressive: without JS or with reduced motion the static
// content stays as rendered.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin);

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Smooth scrolling (Lenis), synced with ScrollTrigger ---------- */
let lenis: Lenis | null = null;
if (!reduce) {
  lenis = new Lenis({ anchors: { offset: -84 }, lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis?.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
  // Pause page scrolling while any dialog is open.
  document.querySelectorAll('dialog').forEach((dlg) =>
    new MutationObserver(() => {
      if (document.querySelector('dialog[open]')) lenis?.stop();
      else lenis?.start();
    }).observe(dlg, { attributes: true, attributeFilter: ['open'] }),
  );
}

/* ---------- Intro: nav drops in, hero elements rise in sequence ---------- */
if (!reduce) {
  gsap.from('.site-header .bar', { y: -40, opacity: 0, duration: 0.9, ease: 'power3.out' });
  gsap.from('.hero [data-intro]', { y: 26, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07, delay: 0.25 });
  gsap.from('.hero .avatar', { scale: 0.6, rotate: -20, duration: 1.1, ease: 'back.out(1.6)', delay: 0.1 });
}

/* ---------- Cursor spotlight on cards (works with reduced motion: no movement) ---------- */
let spotRaf = 0;
document.addEventListener('pointermove', (e) => {
  const card = (e.target as Element | null)?.closest<HTMLElement>('.spotlight');
  if (!card || spotRaf) return;
  spotRaf = requestAnimationFrame(() => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
    spotRaf = 0;
  });
});

/* ---------- Results panel: type the real lines once, like a model streaming tokens ---------- */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function streamOnce(list: HTMLElement) {
  const parts = Array.from(list.querySelectorAll<HTMLElement>('[data-type]'));
  const texts = parts.map((p) => p.textContent ?? '');
  parts.forEach((p) => (p.textContent = ''));
  list.classList.add('streaming');
  for (let i = 0; i < parts.length; i++) {
    const el = parts[i];
    const text = texts[i];
    const caret = document.createElement('span');
    caret.className = 'caret';
    const typed = document.createTextNode('');
    el.replaceChildren(typed, caret);
    let pos = 0;
    while (pos < text.length) {
      pos = Math.min(text.length, pos + 1 + ((Math.random() * 3) | 0));
      typed.data = text.slice(0, pos);
      await wait(14 + Math.random() * 26);
    }
    caret.remove();
    await wait(60);
  }
}

const trace = document.querySelector<HTMLElement>('[data-trace]');
if (trace && !reduce) {
  // Start when the panel is on screen; the full text is already in the HTML for no-JS and screen readers.
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) {
      io.disconnect();
      void streamOnce(trace);
    }
  });
  io.observe(trace);
}

/* ---------- GSAP text motion ---------- */
if (!reduce) {
  document.fonts.ready.then(() => {
    // Hero / page headline: words rise out of a blur.
    document.querySelectorAll<HTMLElement>('[data-split]').forEach((el) => {
      SplitText.create(el, {
        type: 'words',
        wordsClass: 'sw',
        onSplit: (self) =>
          gsap.from(self.words, {
            yPercent: 60,
            opacity: 0,
            filter: 'blur(8px)',
            duration: 0.9,
            ease: 'power3.out',
            stagger: 0.05,
          }),
      });
    });

    // Section headings reveal as they scroll into view.
    document.querySelectorAll<HTMLElement>('[data-split-scroll]').forEach((el) => {
      SplitText.create(el, {
        type: 'words',
        wordsClass: 'sw',
        onSplit: (self) =>
          gsap.from(self.words, {
            yPercent: 40,
            opacity: 0,
            duration: 0.7,
            ease: 'power2.out',
            stagger: 0.04,
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          }),
      });
    });

    // Numbers decode like model output.
    document.querySelectorAll<HTMLElement>('[data-scramble]').forEach((el) => {
      const text = el.textContent ?? '';
      ScrollTrigger.create({
        trigger: el,
        start: 'top 92%',
        once: true,
        onEnter: () =>
          gsap.to(el, {
            duration: 1.3,
            scrambleText: { text, chars: '01<>/\\[]{}=+*#%', speed: 0.5, revealDelay: 0.25 },
          }),
      });
    });
  });
}

/* ---------- Animated SVG graphics: play only while on screen ---------- */
const arts = document.querySelectorAll<SVGSVGElement>('svg.art');
if (reduce) {
  arts.forEach((svg) => svg.pauseAnimations?.());
} else if ('IntersectionObserver' in window) {
  const artIO = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        const svg = e.target as SVGSVGElement;
        if (e.isIntersecting) {
          svg.classList.add('play');
          svg.unpauseAnimations?.();
        } else {
          svg.classList.remove('play');
          svg.pauseAnimations?.();
        }
      });
    },
    { rootMargin: '80px' },
  );
  arts.forEach((svg) => artIO.observe(svg));
  // Graphics inside a case-study dialog start when the dialog opens.
  document.querySelectorAll<HTMLDialogElement>('.cs-dialog').forEach((dlg) => {
    const svgs = dlg.querySelectorAll<SVGSVGElement>('svg.art');
    new MutationObserver(() => {
      svgs.forEach((svg) => {
        svg.classList.toggle('play', dlg.open);
        if (dlg.open) svg.unpauseAnimations?.();
        else svg.pauseAnimations?.();
      });
    }).observe(dlg, { attributes: true, attributeFilter: ['open'] });
  });
}

/* ---------- Pointer effects (fine pointers only, never under reduced motion) ---------- */
const finePointer = matchMedia('(pointer: fine)').matches;
if (!reduce && finePointer) {
  // Magnetic buttons
  document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      gsap.to(el, { x: dx * 0.25, y: dy * 0.35, duration: 0.3, ease: 'power3.out' });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.5, ease: 'elastic.out(1, 0.4)' }));
  });

  // 3D tilt on project cards
  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(card, { rotateY: px * 7, rotateX: -py * 7, y: -4, transformPerspective: 900, duration: 0.4, ease: 'power2.out' });
    });
    card.addEventListener('pointerleave', () => gsap.to(card, { rotateY: 0, rotateX: 0, y: 0, duration: 0.6, ease: 'power3.out' }));
  });

  // Soft glow that follows the cursor across the page
  const glow = document.createElement('div');
  glow.className = 'cursor-glow';
  glow.setAttribute('aria-hidden', 'true');
  document.body.prepend(glow);
  const gx = gsap.quickTo(glow, 'x', { duration: 0.6, ease: 'power3.out' });
  const gy = gsap.quickTo(glow, 'y', { duration: 0.6, ease: 'power3.out' });
  window.addEventListener('pointermove', (e) => {
    gx(e.clientX);
    gy(e.clientY);
    glow.classList.add('on');
  });
  document.addEventListener('pointerleave', () => glow.classList.remove('on'));
}

/* ---------- Scroll-linked motion ---------- */
if (!reduce) {
  // Experience timeline draws as you scroll through it.
  document.querySelectorAll<HTMLElement>('.tl-line').forEach((line) => {
    gsap.fromTo(
      line,
      { scaleY: 0 },
      { scaleY: 1, ease: 'none', scrollTrigger: { trigger: line.parentElement, start: 'top 75%', end: 'bottom 55%', scrub: 0.6 } },
    );
  });

  // Hero depth: background layers drift slower than the content.
  const hero = document.querySelector<HTMLElement>('.hero');
  if (hero) {
    const st = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
    gsap.to(hero.querySelector('.aurora'), { yPercent: 25, ease: 'none', scrollTrigger: st });
    gsap.to(hero.querySelector('canvas.neural'), { yPercent: 18, ease: 'none', scrollTrigger: st });
    gsap.to(hero.querySelector('.hero-inner'), { yPercent: -6, opacity: 0.35, ease: 'none', scrollTrigger: st });
  }
}
