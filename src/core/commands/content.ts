/** What a shape says and holds: its label, logo and property values. */
import * as z from 'zod';
import { command, own } from './command';

/** Change a shape's label. An empty label removes it. */
export const setLabel = command({
  name: 'setLabel', about: 'shape', does: "change a shape's label",
  values: z.object({ label: z.string() }),
  apply(canvas, { label }, edit) {
    const shape = own(canvas, edit, 'label is');
    if (label === '') delete shape.label; else shape.label = label;
  },
});

/** Change the notes kept with a shape. Empty notes remove them. */
export const setNotes = command({
  name: 'setNotes', about: 'shape', does: 'change the notes kept with a shape',
  values: z.object({ notes: z.string() }),
  apply(canvas, { notes }, edit) {
    const shape = own(canvas, edit, 'notes are');
    if (notes === '') delete shape.notes; else shape.notes = notes;
  },
});

/** Set one property of a shape. A value of null clears it, so the kind's default shows again. Whether the value fits is a rule. */
export const setProperty = command({
  name: 'setProperty', about: 'shape', does: 'set one property of a shape',
  values: z.object({ name: z.string(), value: z.unknown() }),
  apply(canvas, { name, value }, edit) {
    const shape = own(canvas, edit, 'properties are');
    const properties = { ...shape.properties };
    if (value === null || value === undefined) delete properties[name]; else properties[name] = value;
    if (Object.keys(properties).length) shape.properties = properties; else delete shape.properties;
  },
});

/** Give a shape its own logo, or (null) go back to its kind's. */
export const setLogo = command({
  name: 'setLogo', about: 'shape', does: 'give a shape its own logo',
  values: z.object({ logo: z.string().nullable() }),
  apply(canvas, { logo }, edit) {
    const shape = own(canvas, edit, 'logo is');
    if (logo === null) delete shape.logo; else shape.logo = logo;
  },
});
