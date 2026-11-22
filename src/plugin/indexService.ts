import { TFile, type App, type Plugin, type TAbstractFile } from 'obsidian';
import { TaskIndex } from '../core';

const isMd = (f: TAbstractFile): f is TFile => f instanceof TFile && f.extension === 'md';

/** Keeps the core TaskIndex in step with the vault's markdown files. */
export class IndexService {
  readonly index = new TaskIndex();
  /** Settles once the first build has finished (or failed). */
  ready: Promise<void>;
  private markReady!: () => void;

  constructor(private app: App) {
    this.ready = new Promise((r) => (this.markReady = r));
  }

  async build(): Promise<void> {
    const { vault } = this.app;
    await Promise.all(vault.getMarkdownFiles().map(async (f) => this.index.updateFile(f.path, await vault.cachedRead(f))));
  }

  /**
   * Re-reads one file into the index. The path is taken from the file after the read, so a rename that lands while
   * the read is pending (common during bulk renames, which rewrite links) never re-adds the old path.
   */
  async refresh(target: string | TFile): Promise<void> {
    let file: TFile;
    if (typeof target === 'string') {
      const found = this.app.vault.getAbstractFileByPath(target);
      if (!(found instanceof TFile)) {
        this.index.removeFile(target);
        return;
      }
      file = found;
    } else {
      file = target;
    }
    const content = await this.app.vault.read(file);
    this.index.updateFile(file.path, content);
  }

  register(plugin: Plugin): void {
    const { vault, workspace } = this.app;
    workspace.onLayoutReady(() => {
      void this.build()
        .catch((err) => console.error('Bullet Journal: index build failed', err))
        .finally(() => this.markReady());
    });
    plugin.registerEvent(vault.on('modify', (f) => { if (isMd(f)) void this.refresh(f); }));
    plugin.registerEvent(vault.on('create', (f) => { if (isMd(f)) void this.refresh(f); }));
    plugin.registerEvent(vault.on('delete', (f) => { if (isMd(f)) this.index.removeFile(f.path); }));
    plugin.registerEvent(vault.on('rename', (f, oldPath) => {
      if (isMd(f)) this.index.renameFile(oldPath, f.path);
      else if (oldPath.endsWith('.md')) this.index.removeFile(oldPath);
    }));
  }
}
