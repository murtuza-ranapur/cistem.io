/** Groups: shapes with the same group id move together. */
import * as z from 'zod';
import { shapeById } from '../model';
import { command, Refused } from './command';

/** Give several shapes one group id. A shape already in a group leaves it for this one. */
export const group = command({
  name: 'group', about: 'nothing', does: 'group shapes',
  values: z.object({ shapeIds: z.array(z.string()), groupId: z.string() }),
  apply(canvas, { shapeIds, groupId }) {
    if (shapeIds.length < 2) throw new Refused('a group needs at least two shapes');
    for (const id of shapeIds) {
      const shape = shapeById(canvas, id);
      if (!shape) throw new Refused(`there is no shape called "${id}"`);
      shape.groupId = groupId;
    }
  },
});

export const ungroup = command({
  name: 'ungroup', about: 'nothing', does: 'ungroup shapes',
  values: z.object({ groupId: z.string() }),
  apply(canvas, { groupId }) { for (const s of canvas.shapes) if (s.groupId === groupId) delete s.groupId; },
});
