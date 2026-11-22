import { App, Modal } from 'obsidian';
import type { RenamePlan } from '../../core';

const EXAMPLES = 3;
const notes = (n: number) => `${n} daily ${n === 1 ? 'note' : 'notes'}`;
const name = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** Asks before renaming daily notes. `onDone` runs exactly once, from onClose: true only after Rename. */
export class RenameDailyNotesModal extends Modal {
  private confirmed = false;
  private done = false;

  constructor(app: App, private plan: RenamePlan, private onDone: (confirmed: boolean) => void) {
    super(app);
  }

  onOpen(): void {
    const { renames, conflicts } = this.plan;
    this.titleEl.setText('Rename daily notes?');
    const el = this.contentEl;
    el.createEl('p', { text: `Rename ${notes(renames.length)} to the new filename format?` });
    const list = el.createEl('ul');
    for (const r of renames.slice(0, EXAMPLES)) list.createEl('li', { text: `${name(r.from)} → ${name(r.to)}` });
    if (renames.length > EXAMPLES) list.createEl('li', { text: `…and ${renames.length - EXAMPLES} more` });
    if (conflicts.length > 0) {
      el.createEl('p', { text: `${notes(conflicts.length)} will be skipped because a note with the new name already exists.` });
    }
    const footer = el.createDiv({ cls: 'modal-button-container' });
    footer.createEl('button', { text: 'Not now' }).addEventListener('click', () => this.close());
    footer.createEl('button', { cls: 'mod-cta', text: 'Rename' }).addEventListener('click', () => {
      this.confirmed = true;
      this.close();
    });
  }

  onClose(): void {
    this.contentEl.empty();
    if (this.done) return;
    this.done = true;
    this.onDone(this.confirmed);
  }
}
