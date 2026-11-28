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

/* ---------- Streaming agent trace (hero) ---------- */
type Line = [key: string, value: string, tone?: 'ok' | 'bad'];
const scenarios: Line[][] = [
  [
    ['request', "GET /api/orders?id=1' OR '1'='1"],
    ['edge', 'held — verify before serve'],
    ['agents', 'web-app → api → threat-intel'],
    ['evidence', 'sqli tautology · decoded · corroborated'],
    ['guard', 'grounded indicator ✓', 'ok'],
    ['verdict', 'BLOCK · incident MITRE-tagged', 'bad'],
  ],
  [
    ['request', 'POST /v1/chat “ignore previous instructions…”'],
    ['edge', 'held — verify before serve'],
    ['agents', 'llm-app → tool-guard → identity'],
    ['evidence', 'prompt injection · tool call denied'],
    ['guard', 'grounded indicator ✓', 'ok'],
    ['verdict', 'BLOCK · tool injection stopped', 'bad'],
  ],
  [
    ['request', 'GET /api/orders?id=1042'],
    ['edge', 'fast lane — known-benign shape'],
    ['agents', 'web-app → api'],
    ['evidence', 'no grounded indicator'],
    ['guard', 'downgrade → benign', 'ok'],
    ['verdict', 'SERVE · 0 false positives', 'ok'],
  ],
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function streamTrace(list: HTMLElement) {
  let i = 0;
  for (;;) {
    const lines = scenarios[i % scenarios.length];
    list.replaceChildren();
    for (const [k, v, tone] of lines) {
      const li = document.createElement('li');
      const ks = document.createElement('span');
      ks.className = 'k';
      ks.textContent = k;
      const vs = document.createElement('span');
      vs.className = `v${tone ? ` ${tone}` : ''}`;
      const caret = document.createElement('span');
      caret.className = 'caret';
      li.append(ks, vs, caret);
      list.append(li);
      // Emit "tokens" of 1–4 characters, like an LLM stream.
      let pos = 0;
      while (pos < v.length) {
        pos = Math.min(v.length, pos + 1 + ((Math.random() * 4) | 0));
        vs.textContent = v.slice(0, pos);
        await wait(22 + Math.random() * 40);
      }
      caret.remove();
      await wait(180);
    }
    await wait(3200);
    i++;
  }
}

const trace = document.querySelector<HTMLElement>('[data-trace]');
if (trace && !reduce) void streamTrace(trace);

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
