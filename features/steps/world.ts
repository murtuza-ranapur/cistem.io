/** What every scenario starts with: an editor, the kinds of shape it knows, and the last refusal (if any). */
import { setWorldConstructor, World } from '@cucumber/cucumber';
import { openEditor, change, type Editor } from '../../src/core/editor';
import { Refused, type Edit } from '../../src/core/edits';
import { emptyCanvas, shapeById, type Definitions, type Project, type Shape } from '../../src/core/model';
import type { Catalogue } from '../../src/core/properties';
import { catalogueOf, type CanvasKind } from '../../src/core/kind';
import { capabilities } from '../../src/capabilities';
import { styles } from '../../src/styles';
import type { Styles } from '../../src/core/style';

export class CoreWorld extends World {
  editor: Editor = openEditor(emptyCanvas('canvas'));
  definitions: Definitions = {};
  refusal: string | null = null;
  project: Project = { id: 'project', name: 'Project', canvases: [] };
  /** The style sets; a scenario may change an app default. */
  styles: Styles = { fields: structuredClone(styles.fields), types: styles.types };

  /** Kinds of canvas a scenario made up, by id. A canvas of one of them is checked against that kind's catalogue. */
  kinds: Record<string, CanvasKind> = {};

  /** Copying: what was copied, the kinds this canvas does not take, and how many copies the last paste left out. */
  clip: Shape[] = [];
  untaken = new Set<string>();
  left = 0;

  get catalogue(): Catalogue {
    const kind = this.kinds[this.editor.current.kind];
    const definitions = kind ? catalogueOf(kind, this.definitions, capabilities).definitions : this.definitions;
    return { definitions, capabilities, project: this.project, styles: this.styles };
  }

  /** Apply an edit that the scenario expects to work. */
  apply(edit: Edit) { this.editor = change(this.editor, edit, this.catalogue); }

  /** Apply an edit that may be refused, remembering why. */
  attempt(edit: Edit) {
    this.refusal = null;
    try { this.apply(edit); } catch (e) { if (!(e instanceof Refused)) throw e; this.refusal = e.message; }
  }

  shape(id: string): Shape {
    const s = shapeById(this.editor.current, id);
    if (!s) throw new Error(`there is no shape called "${id}" on the canvas`);
    return s;
  }
}
setWorldConstructor(CoreWorld);
