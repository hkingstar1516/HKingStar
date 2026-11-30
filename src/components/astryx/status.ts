// Evidence status as an Astryx Token: green = measured / published / in CI,
// orange = built, grey = design only. Labels and meanings come from profile.ts.
import { STATUS, type Status } from '../../data/profile';

export type StatusKey = Status;

const COLOR = { ok: 'green', accent: 'orange', warn: 'gray' } as const;

export function statusToken(status: StatusKey) {
  const s = STATUS[status];
  return { label: s.label, meaning: s.meaning, color: COLOR[s.tone] };
}
