// Motion layer: GSAP (SplitText, ScrambleText, ScrollTrigger) for headings and
// numbers, a token-streaming agent trace, and cursor spotlight on cards.
// Everything is progressive: without JS or with reduced motion the static
// content stays as rendered.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin);

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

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
