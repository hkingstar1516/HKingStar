// "Ask about Keyur": keyword retrieval over a knowledge base built at build time
// from this page's own content (see #kb in index.astro). Runs entirely in the
// browser — no model, no network request. Answers are the site's own text.

type Action = { label: string; href?: string; cs?: string };
type Entry = { id: string; title: string; keys: string; text: string; actions: Action[] };

const STOP = new Set(
  'the a an is are was were what which who whom how do does did you your me my i of to in on for and or with about tell show can could have has any some give list his he him keyur hirpara please would like know more much many there their this that these those it its be been from at by as'.split(
    ' ',
  ),
);

const kbEl = document.getElementById('kb');
const dialog = document.getElementById('ask') as HTMLDialogElement | null;
const log = document.getElementById('ask-log');
const form = document.getElementById('ask-form') as HTMLFormElement | null;
const input = document.getElementById('ask-input') as HTMLInputElement | null;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const kb: Entry[] = kbEl ? JSON.parse(kbEl.textContent ?? '[]') : [];
const index = kb.map((e) => ({
  e,
  title: new Set(tokenize(e.title)),
  keys: new Set(tokenize(e.keys)),
  text: new Set(tokenize(e.text)),
}));

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9+#.\- ]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[.\-]+|[.\-]+$/g, ''))
    .filter((t) => t.length > 1 && !STOP.has(t));
}

function search(q: string) {
  const terms = tokenize(q);
  return index
    .map(({ e, title, keys, text }) => {
      let score = 0;
      for (const t of terms) {
        if (title.has(t)) score += 4;
        if (keys.has(t)) score += 3;
        if (text.has(t)) score += 1;
        if (t.length >= 4) {
          for (const k of keys) {
            if (k !== t && k.startsWith(t)) {
              score += 1;
              break;
            }
          }
        }
      }
      return { e, score };
    })
    .filter((r) => r.score >= 2)
    .sort((a, b) => b.score - a.score);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function scrollLogToEnd() {
  if (log) log.scrollTop = log.scrollHeight;
}

function addUser(text: string) {
  const m = document.createElement('div');
  m.className = 'msg user';
  m.textContent = text;
  log?.append(m);
  scrollLogToEnd();
}

function runAction(a: Action) {
  if (a.cs) {
    dialog?.close();
    document.dispatchEvent(new CustomEvent('open-cs', { detail: a.cs }));
    return;
  }
  if (a.href?.startsWith('#')) {
    dialog?.close();
    const target = document.querySelector(a.href);
    const lenis = (window as unknown as { __lenis?: { scrollTo: (t: Element) => void } }).__lenis;
    if (target && lenis) lenis.scrollTo(target);
    else target?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }
}

async function addBot(entry: Entry | null, related: Entry[] = []) {
  const m = document.createElement('div');
  m.className = 'msg bot';
  const dots = document.createElement('span');
  dots.className = 'dots';
  dots.setAttribute('aria-label', 'Searching');
  dots.innerHTML = '<i></i><i></i><i></i>';
  m.append(dots);
  log?.append(m);
  scrollLogToEnd();
  if (!reduce) await wait(450);
  dots.remove();

  const h = document.createElement('h3');
  const p = document.createElement('p');
  m.append(h, p);
  const title = entry ? entry.title : 'Not found on this page';
  const body = entry
    ? entry.text
    : 'I couldn’t find that in this portfolio. Try asking about projects, results, skills, experience, research or contact.';
  h.textContent = title;

  if (reduce) {
    p.textContent = body;
  } else {
    const words = body.split(' ');
    for (let i = 0; i < words.length; i += 3) {
      p.textContent = words.slice(0, i + 3).join(' ');
      scrollLogToEnd();
      await wait(28);
    }
  }

  if (entry && entry.actions.length) {
    const row = document.createElement('div');
    row.className = 'msg-actions';
    for (const a of entry.actions) {
      if (a.href && !a.href.startsWith('#')) {
        const link = document.createElement('a');
        link.href = a.href;
        link.textContent = a.label;
        if (a.href.endsWith('.pdf')) link.setAttribute('download', '');
        if (a.href.startsWith('http')) {
          link.target = '_blank';
          link.rel = 'noopener';
        }
        row.append(link);
      } else {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = a.label;
        b.addEventListener('click', () => runAction(a));
        row.append(b);
      }
    }
    m.append(row);
  }

  if (related.length) {
    const r = document.createElement('p');
    r.className = 'msg-related';
    r.append('Related: ');
    related.forEach((e, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = e.title;
      b.addEventListener('click', () => ask(e.title, e));
      r.append(b);
      if (i < related.length - 1) r.append(', ');
    });
    m.append(r);
  }
  scrollLogToEnd();
}

let busy = false;
async function ask(q: string, direct?: Entry) {
  const query = q.trim();
  if (!query || busy) return;
  busy = true;
  addUser(query);
  if (direct) {
    await addBot(direct);
  } else {
    const hits = search(query);
    await addBot(hits[0]?.e ?? null, hits.slice(1, 3).map((h) => h.e));
  }
  busy = false;
}

function open() {
  if (!dialog) return;
  if (!dialog.open) dialog.showModal();
  input?.focus();
}

// Entry points: hero form, quick tiles, suggestion chips, composer.
document.querySelectorAll<HTMLFormElement>('[data-ask-form]').forEach((f) =>
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const field = f.querySelector<HTMLInputElement>('input');
    const q = field?.value ?? '';
    if (field) field.value = '';
    open();
    void ask(q || 'Who is Keyur?');
  }),
);

document.querySelectorAll<HTMLElement>('[data-ask-id]').forEach((el) =>
  el.addEventListener('click', () => {
    const entry = kb.find((k) => k.id === el.dataset.askId);
    open();
    if (entry) void ask(el.dataset.askLabel ?? entry.title, entry);
  }),
);

document.querySelectorAll<HTMLElement>('[data-ask-q]').forEach((el) =>
  el.addEventListener('click', () => void ask(el.dataset.askQ ?? '')),
);

form?.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = input?.value ?? '';
  if (input) input.value = '';
  void ask(q);
});

dialog?.querySelector('[data-ask-close]')?.addEventListener('click', () => dialog.close());
dialog?.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close();
});
