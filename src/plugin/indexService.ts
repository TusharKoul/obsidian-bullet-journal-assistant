import { TFile, type App, type Plugin, type TAbstractFile } from 'obsidian';
import { TaskIndex } from '../core';
import type { VaultAdapter } from './vault';

const isMd = (f: TAbstractFile): f is TFile => f instanceof TFile && f.extension === 'md';

/** Keeps the core TaskIndex in step with the vault's markdown files. */
export class IndexService {
  readonly index = new TaskIndex();
  /** Settles once the first build has finished (or failed). */
  ready: Promise<void>;
  private markReady!: () => void;

  constructor(private app: App, private vault: VaultAdapter) {
    this.ready = new Promise((r) => (this.markReady = r));
  }

  async build(): Promise<void> {
    const { vault } = this.app;
    await Promise.all(vault.getMarkdownFiles().map(async (f) => this.index.updateFile(f.path, await vault.cachedRead(f))));
  }

  async refresh(path: string): Promise<void> {
    const content = await this.vault.read(path);
    if (content === null) this.index.removeFile(path);
    else this.index.updateFile(path, content);
  }

  register(plugin: Plugin): void {
    const { vault, workspace } = this.app;
    workspace.onLayoutReady(() => {
      void this.build()
        .catch((err) => console.error('Bullet Journal: index build failed', err))
        .finally(() => this.markReady());
    });
    plugin.registerEvent(vault.on('modify', (f) => { if (isMd(f)) void this.refresh(f.path); }));
    plugin.registerEvent(vault.on('create', (f) => { if (isMd(f)) void this.refresh(f.path); }));
    plugin.registerEvent(vault.on('delete', (f) => { if (isMd(f)) this.index.removeFile(f.path); }));
    plugin.registerEvent(vault.on('rename', (f, oldPath) => {
      if (isMd(f)) this.index.renameFile(oldPath, f.path);
      else if (oldPath.endsWith('.md')) this.index.removeFile(oldPath);
    }));
  }
}
