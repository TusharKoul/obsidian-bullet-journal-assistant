import { App, Modal } from 'obsidian';

/** One text input. Enter or the button submits; Esc cancels without calling `onSubmit`. */
export class NameModal extends Modal {
  constructor(app: App, private heading: string, private placeholder: string, private onSubmit: (name: string) => void) {
    super(app);
  }

  onOpen(): void {
    this.titleEl.setText(this.heading);
    const input = this.contentEl.createEl('input', { type: 'text', attr: { placeholder: this.placeholder } });
    input.addClass('bujo-name-input');
    input.style.width = '100%';
    const submit = () => {
      const value = input.value;
      this.close();
      this.onSubmit(value);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        submit();
      }
    });
    const footer = this.contentEl.createDiv({ cls: 'modal-button-container' });
    footer.createEl('button', { cls: 'mod-cta', text: 'Create' }).addEventListener('click', submit);
    window.setTimeout(() => input.focus(), 0);
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
