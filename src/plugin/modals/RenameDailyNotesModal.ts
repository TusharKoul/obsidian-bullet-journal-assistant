import { App, Modal } from 'obsidian';
import type { RenamePlan } from '../../core';

const EXAMPLES = 3;
const notes = (n: number) => `${n} daily ${n === 1 ? 'note' : 'notes'}`;

/** Asks before renaming daily notes. `onDone` runs exactly once, from onClose: true only after Rename. */
export class RenameDailyNotesModal extends Modal {
  private confirmed = false;
  private done = false;

  constructor(app: App, private folder: string, private plan: RenamePlan, private onDone: (confirmed: boolean) => void) {
    super(app);
  }

  onOpen(): void {
    const { renames, conflicts } = this.plan;
    this.titleEl.setText('Rename daily notes?');
    const el = this.contentEl;
    el.createEl('p', { text: `Rename ${notes(renames.length)} to the new filename format?` });
    const list = el.createEl('ul');
    for (const r of renames.slice(0, EXAMPLES)) list.createEl('li', { text: `${this.name(r.from)} → ${this.name(r.to)}` });
    if (renames.length > EXAMPLES) list.createEl('li', { text: `…and ${renames.length - EXAMPLES} more` });
    if (conflicts.length > 0) {
      el.createEl('p', { text: `${notes(conflicts.length)} will be skipped because their new names would clash with an existing note or with each other.` });
    }
    const footer = el.createDiv({ cls: 'modal-button-container' });
    footer.createEl('button', { text: 'Not now' }).addEventListener('click', () => this.close());
    footer.createEl('button', { cls: 'mod-cta', text: 'Rename' }).addEventListener('click', () => {
      this.confirmed = true;
      this.close();
    });
  }

  /** Path inside the daily folder, without `.md`, so folder changes in the format stay visible. */
  private name(path: string): string {
    const f = this.folder.replace(/\/+$/, '');
    const rest = f === '' ? path : path.slice(f.length + 1);
    return rest.replace(/\.md$/, '');
  }

  onClose(): void {
    this.contentEl.empty();
    if (this.done) return;
    this.done = true;
    this.onDone(this.confirmed);
  }
}
