/** Every style set and style type, for the catalogue. */
import type { Styles } from '../core/style';
import { common, fill, line, canvas } from './sets';
import { styleTypes } from './types';

export const styles: Styles = {
  sets: Object.fromEntries([common, fill, line, canvas].map(s => [s.name, s])),
  types: Object.fromEntries(styleTypes.map(t => [t.type, t])),
};
