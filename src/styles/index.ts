/** Every style field and style type, for the catalogue. */
import type { Styles } from '../core/style';
import { styleFields } from './fields';
import { styleTypes } from './types';

export const styles: Styles = {
  fields: Object.fromEntries(styleFields.map(f => [f.name, f])),
  types: Object.fromEntries(styleTypes.map(t => [t.type, t])),
};
