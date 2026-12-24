/**
 * Form fields for a details panel: text, several lines, a number, a choice, a tick box. Each saves as you type,
 * through `onSave(path, value)`; `path` names the value and is the field's `data-path`.
 */
import { useState } from 'react';
import { capitalise } from '../lib/format';

/** What was typed as a number within its limits. Not a number: the least it can be, or 0. */
export function within(text: string, min?: number, max?: number): number {
  const n = text.trim() === '' ? NaN : Number(text);
  if (!Number.isFinite(n)) return min ?? 0;
  return Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
}

interface Common { path: string; label: string; wide?: boolean }
const Label = ({ label, wide, children, className }: { label: string; wide?: boolean; children: React.ReactNode; className?: string }) => (
  <label className={[className, wide && 'wide'].filter(Boolean).join(' ') || undefined}>{capitalise(label)}{children}</label>
);

/** A text field. `required` fields can't be left blank: emptied, they go back to what they were. */
export function TextField({ path, label, wide, value, placeholder, list, required, onSave }: Common & {
  value: string; placeholder?: string; list?: string; required?: boolean; onSave: (path: string, v: string) => void;
}) {
  const [before, setBefore] = useState('');
  return (
    <Label label={label} wide={wide}>
      <input data-path={path} type="text" value={value} placeholder={placeholder} list={list}
        onFocus={() => setBefore(value)}
        onChange={e => onSave(path, e.target.value)}
        onBlur={() => { if (required && !value.trim()) onSave(path, before); }} />
    </Label>
  );
}

/** Several lines of text (Enter starts a new line); grows with its content up to a few lines. */
export function TextAreaField({ path, label, wide, value, placeholder, rows = 2, onSave }: Common & {
  value: string; placeholder?: string; rows?: number; onSave: (path: string, v: string) => void;
}) {
  const lines = Math.min(6, Math.max(rows, value.split('\n').length));
  return (
    <Label label={label} wide={wide}>
      <textarea data-path={path} value={value} placeholder={placeholder} rows={lines} className="textarea-field"
        onChange={e => onSave(path, e.target.value)} />
    </Label>
  );
}

/** A number: stored as you type, kept within its limits (junk reads as the least it can be, or 0); the field shows what was stored once you leave it. */
export function NumberField({ path, label, wide, value, min, max, step, onSave }: Common & {
  value: unknown; min?: number; max?: number; step?: number; onSave: (path: string, v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Label label={label} wide={wide}>
      <input data-path={path} type="number" step={step ?? 'any'} min={min} max={max}
        value={draft ?? String(value ?? '')}
        onChange={e => { setDraft(e.target.value); onSave(path, within(e.target.value, min, max)); }}
        onBlur={() => setDraft(null)} />
    </Label>
  );
}

/** A select whose options carry their value explicitly, so relabelling an option never changes what it stores. */
export function SelectField({ path, label, wide, value, options, labelOf = o => o, className, empty, int, onSave }: Common & {
  value: string; options: string[]; labelOf?: (o: string) => string; className?: string;
  /** label for an empty option that stores null */
  empty?: string;
  /** store the option as a number (an index) */
  int?: boolean;
  onSave: (path: string, v: string | number | null) => void;
}) {
  return (
    <Label label={label} wide={wide}>
      <select data-path={path} className={className} value={value}
        onChange={e => { const v = e.target.value; onSave(path, v === '' && (empty !== undefined || int) ? null : int ? +v : v); }}>
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map(o => <option key={o} value={o}>{labelOf(o)}</option>)}
      </select>
    </Label>
  );
}

export function CheckField({ path, label, wide, value, onSave }: Common & { value: boolean; onSave: (path: string, v: boolean) => void }) {
  return (
    <label className={'check' + (wide ? ' wide' : '')}>
      <input data-path={path} type="checkbox" checked={value} onChange={e => onSave(path, e.target.checked)} />{label}
    </label>
  );
}
