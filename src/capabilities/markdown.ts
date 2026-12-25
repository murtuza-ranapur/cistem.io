import * as z from 'zod';
import type { Capability, SaidLine, SaidRun } from '../core/properties';

/** What is bold, slanted, code or a link within a line. An image is not drawn: it is named. */
const INLINE = /(`[^`]+`)|(\*\*[^*]+\*\*|__[^_]+__)|(!\[[^\]]*\]\([^)]*\))|(\[[^\]]*\]\([^)]*\))|(\*[^*\s][^*]*\*|(?<![\w])_[^_]+_(?![\w]))/g;
function inline(text: string, all: Partial<SaidRun> = {}): SaidRun[] {
  const runs: SaidRun[] = [];
  const plain = (t: string) => { if (t) runs.push({ ...all, text: t.replace(/\\([\\`*_{}[\]()#+\-.!>|])/g, '$1') }); };
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    plain(text.slice(at, m.index)); at = m.index + m[0].length;
    if (m[1]) runs.push({ ...all, text: m[1].slice(1, -1), code: true });
    else if (m[2]) runs.push({ ...all, text: m[2].slice(2, -2), bold: true });
    else if (m[3]) runs.push({ ...all, text: 'image', quiet: true });
    else if (m[4]) runs.push({ ...all, text: m[4].slice(1, m[4].indexOf('](')), link: true });
    else runs.push({ ...all, text: m[5].slice(1, -1), italic: true });
  }
  plain(text.slice(at));
  return runs;
}
const named = (what: string): SaidLine => ({ runs: [{ text: what, quiet: true }] });

/**
 * Markdown as lines of words: a line for each paragraph, heading, list item and quote, with what is bold, slanted,
 * code or a link. What cannot be said on a line (a table, a code block, an image) is named, not drawn. Blank lines
 * are dropped.
 */
export function markdownLines(value: unknown): SaidLine[] {
  if (typeof value !== 'string') return [];
  const out: SaidLine[] = [];
  /** A paragraph still being read: its lines join into one. */
  let open: string | null = null;
  const close = () => { if (open !== null) { out.push({ runs: inline(open) }); open = null; } };
  const src = value.split('\n');
  for (let i = 0; i < src.length; i++) {
    const line = src[i].replace(/\s+$/, ''), t = line.trim();
    let m: RegExpExecArray | null;
    if (/^(```|~~~)/.test(t)) { close(); const fence = t.slice(0, 3); while (++i < src.length && !src[i].trim().startsWith(fence)); out.push(named('code')); }
    else if (t.startsWith('|')) { close(); while (i + 1 < src.length && src[i + 1].trim().startsWith('|')) i++; out.push(named('table')); }
    else if (!t || /^(-{3,}|\*{3,}|_{3,})$/.test(t)) close();
    else if ((m = /^#{1,6}\s+(.*)$/.exec(t))) { close(); out.push({ runs: inline(m[1], { bold: true }) }); }
    else if ((m = /^[-*+]\s+\[( |x|X)\]\s+(.*)$/.exec(t))) { close(); out.push({ lead: m[1] === ' ' ? '☐ ' : '☑ ', runs: inline(m[2]) }); }
    else if ((m = /^[-*+]\s+(.*)$/.exec(t))) { close(); out.push({ lead: '• ', runs: inline(m[1]) }); }
    else if ((m = /^(\d+)[.)]\s+(.*)$/.exec(t))) { close(); out.push({ lead: m[1] + '. ', runs: inline(m[2]) }); }
    else if ((m = /^>\s?(.*)$/.exec(t))) { close(); const said = m[1].replace(/^\[![^\]]*\]\s*/, ''); if (said) out.push({ runs: inline(said) }); }
    else {
      // a line break kept on purpose (two spaces, or a backslash, at the end of the line before) starts a new line
      const hard = open !== null && /( {2}|\\)$/.test(src[i - 1]);
      if (hard) close();
      open = open === null ? t.replace(/\\$/, '') : `${open} ${t.replace(/\\$/, '')}`;
    }
  }
  close();
  return out.filter(l => l.runs.some(r => r.text.trim()));
}

export const markdown: Capability = {
  type: 'markdown',
  called: 'text',
  schema: z.string(),
  lines: markdownLines,
};
