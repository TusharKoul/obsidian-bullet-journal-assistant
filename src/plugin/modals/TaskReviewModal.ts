import { App, Modal } from 'obsidian';
import { monthOf } from '../../core';
import { todayIso } from '../dates';

export interface ReviewChoice { id: string; key: string; label: string; picker?: { kind: 'date' | 'month'; initial: string; months?: string[] } }
export interface ReviewScreen { title: string; subtitle: string; progress: string; choices: ReviewChoice[] }

const MONTH_RE = /^\d{4}-\d{2}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Shows one task per screen. `next()` gives the screen to show, or null when the review is over.
 * `onDone` runs exactly once, from onClose, so closing with Esc commits what was decided.
 */
export class TaskReviewModal extends Modal {
  private screen: ReviewScreen | null = null;
  private picking: ReviewChoice | null = null;
  private done = false;

  constructor(
    app: App,
    private heading: string,
    private next: () => ReviewScreen | null,
    private choose: (choiceId: string, value?: string) => void,
    private onDone: () => void,
  ) {
    super(app);
  }

  onOpen(): void {
    this.modalEl.addClass('bujo-review');
    this.titleEl.setText(this.heading);
    // On window, in the capture phase: re-rendering removes the focused button, so focus can leave the modal.
    window.addEventListener('keydown', this.onKey, true);
    this.advance();
  }

  onClose(): void {
    window.removeEventListener('keydown', this.onKey, true);
    this.contentEl.empty();
    if (this.done) return;
    this.done = true;
    this.onDone();
  }

  private advance(): void {
    this.picking = null;
    this.screen = this.next();
    if (!this.screen) {
      this.close();
      return;
    }
    this.render();
  }

  private pick(c: ReviewChoice, value?: string): void {
    try {
      this.choose(c.id, value);
    } finally {
      this.advance();
    }
  }

  private select(c: ReviewChoice): void {
    if (c.picker) {
      this.picking = c;
      this.render();
    } else {
      this.pick(c);
    }
  }

  private onKey = (ev: KeyboardEvent): void => {
    if (!this.screen || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const t = ev.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return; // Enter is handled on the field
    const c = this.screen.choices.find((x) => x.key === ev.key.toLowerCase());
    if (!c) return;
    ev.preventDefault();
    ev.stopPropagation();
    this.select(c);
  };

  private render(): void {
    const s = this.screen!;
    const el = this.contentEl;
    el.empty();
    el.createDiv({ cls: 'bujo-review-progress', text: s.progress });
    el.createDiv({ cls: 'bujo-review-title', text: s.title });
    el.createDiv({ cls: 'bujo-review-subtitle', text: s.subtitle });
    const row = el.createDiv({ cls: 'bujo-review-choices' });
    for (const c of s.choices) {
      const b = row.createEl('button', { cls: c === this.picking ? 'mod-cta' : '' });
      b.createEl('kbd', { text: c.key });
      b.appendText(` ${c.label}`);
      b.addEventListener('click', () => this.select(c));
    }
    if (this.picking) this.renderPicker(el.createDiv({ cls: 'bujo-review-picker' }), this.picking);
  }

  private renderPicker(el: HTMLElement, c: ReviewChoice): void {
    const p = c.picker!;
    const error = el.createDiv({ cls: 'bujo-review-error' });
    let read: () => string | null;
    let focus: HTMLElement;
    if (p.kind === 'date') {
      const input = el.createEl('input', { type: 'date', value: p.initial });
      read = () => (DATE_RE.test(input.value) ? input.value : null);
      focus = input;
    } else {
      const current = monthOf(todayIso());
      const sel = el.createEl('select');
      for (const m of p.months ?? []) sel.createEl('option', { value: m, text: m });
      sel.value = p.initial;
      const text = el.createEl('input', { type: 'text', placeholder: 'or type YYYY-MM' });
      read = () => {
        const v = text.value.trim() || sel.value;
        return MONTH_RE.test(v) && v > current ? v : null;
      };
      focus = sel;
    }
    const confirm = () => {
      const v = read();
      if (v === null) {
        error.setText(p.kind === 'date' ? 'Pick a date.' : 'Enter a month after this one, as YYYY-MM.');
        return;
      }
      this.pick(c, v);
    };
    el.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      confirm();
    });
    el.createEl('button', { cls: 'mod-cta', text: 'Confirm' }).addEventListener('click', confirm);
    el.prepend(error);
    focus.focus();
  }
}
