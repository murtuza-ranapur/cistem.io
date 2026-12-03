/** What every scenario starts with: an editor, the kinds of shape it knows, and the last refusal (if any). */
import { setWorldConstructor, World } from '@cucumber/cucumber';
import { openEditor, change, type Editor } from '../../src/core/editor';
import { Refused, type Edit } from '../../src/core/edits';
import { emptyCanvas, shapeById, type Definitions, type Project, type Shape } from '../../src/core/model';
import type { Catalogue } from '../../src/core/properties';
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

  get catalogue(): Catalogue { return { definitions: this.definitions, capabilities, project: this.project, styles: this.styles }; }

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
