import { App, Modal } from 'obsidian';

export interface ReviewOption { id: string; label: string; picker?: { kind: 'date' | 'month'; initial: string; min: string } }
export interface ReviewRow { title: string; subtitle: string; options: ReviewOption[]; initial: string }
export interface ReviewPick { id: string; value?: string }

const MONTH_RE = /^\d{4}-\d{2}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

interface RowState { option: ReviewOption; value?: string; error: HTMLElement; valueEl: HTMLElement }

/**
 * Lists every task at once, each with a dropdown for its fate. Apply hands back one pick per row, in row order.
 * `onDone` runs exactly once, from onClose: with the picks after Apply, or null if the modal was dismissed.
 */
export class TaskReviewModal extends Modal {
  private states: RowState[] = [];
  private result: ReviewPick[] | null = null;
  private done = false;

  constructor(app: App, private heading: string, private rows: ReviewRow[], private onDone: (picks: ReviewPick[] | null) => void) {
    super(app);
  }

  onOpen(): void {
    this.modalEl.addClass('bujo-review');
    this.titleEl.setText(this.heading);
    const el = this.contentEl;
    el.createDiv({ cls: 'bujo-review-progress', text: `${this.rows.length} unresolved ${this.rows.length === 1 ? 'task' : 'tasks'}` });
    const list = el.createDiv({ cls: 'bujo-review-list' });
    this.states = this.rows.map((r) => this.renderRow(list.createDiv({ cls: 'bujo-review-row' }), r));
    const footer = el.createDiv({ cls: 'bujo-review-footer' });
    footer.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    footer.createEl('button', { cls: 'mod-cta', text: 'Apply' }).addEventListener('click', () => this.apply());
  }

  onClose(): void {
    this.contentEl.empty();
    if (this.done) return;
    this.done = true;
    this.onDone(this.result);
  }

  private renderRow(el: HTMLElement, r: ReviewRow): RowState {
    const text = el.createDiv({ cls: 'bujo-review-text' });
    text.createDiv({ cls: 'bujo-review-title', text: r.title });
    text.createDiv({ cls: 'bujo-review-subtitle', text: r.subtitle });
    const controls = el.createDiv({ cls: 'bujo-review-controls' });
    const sel = controls.createEl('select', { cls: 'dropdown' });
    for (const o of r.options) sel.createEl('option', { value: o.id, text: o.label });
    sel.value = r.initial;
    const st: RowState = {
      option: r.options.find((o) => o.id === r.initial) ?? r.options[0]!,
      valueEl: controls.createDiv({ cls: 'bujo-review-value' }),
      error: el.createDiv({ cls: 'bujo-review-error' }),
    };
    const show = () => {
      st.valueEl.empty();
      st.error.setText('');
      const p = st.option.picker;
      st.value = p?.initial;
      if (!p) return;
      const input = st.valueEl.createEl('input', { type: p.kind, value: p.initial, attr: { min: p.min } });
      input.addEventListener('input', () => {
        st.value = input.value;
        st.error.setText('');
      });
    };
    sel.addEventListener('change', () => {
      st.option = r.options.find((o) => o.id === sel.value)!;
      show();
    });
    show();
    return st;
  }

  private apply(): void {
    let ok = true;
    for (const st of this.states) {
      const p = st.option.picker;
      if (!p) continue;
      const v = st.value ?? '';
      const valid = p.kind === 'date' ? DATE_RE.test(v) : MONTH_RE.test(v) && v >= p.min;
      st.error.setText(valid ? '' : p.kind === 'date' ? 'Pick a date.' : 'Pick a month after this one.');
      ok &&= valid;
    }
    if (!ok) return;
    this.result = this.states.map((st) => (st.option.picker ? { id: st.option.id, value: st.value } : { id: st.option.id }));
    this.close();
  }
}
