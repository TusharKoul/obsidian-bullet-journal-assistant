import { App, normalizePath, TFile, TFolder } from 'obsidian';
import { applyOps, EditConflictError, type FileEdit } from '../core';

/** The only place that touches vault files. Every edit goes through vault.process + applyOps. */
export class VaultAdapter {
  constructor(private app: App) {}

  private file(path: string): TFile | null {
    const f = this.app.vault.getAbstractFileByPath(normalizePath(path));
    return f instanceof TFile ? f : null;
  }

  async read(path: string): Promise<string | null> {
    const f = this.file(path);
    return f ? this.app.vault.read(f) : null;
  }

  exists(path: string): boolean {
    return this.file(path) !== null;
  }

  /** Creates the file, creating any missing parent folders first. */
  async create(path: string, content: string): Promise<TFile> {
    const p = normalizePath(path);
    const slash = p.lastIndexOf('/');
    if (slash > 0) await this.ensureFolder(p.slice(0, slash));
    return this.app.vault.create(p, content);
  }

  private async ensureFolder(folder: string): Promise<void> {
    let cur = '';
    for (const part of folder.split('/')) {
      cur = cur === '' ? part : `${cur}/${part}`;
      const existing = this.app.vault.getAbstractFileByPath(cur);
      if (existing instanceof TFolder) continue;
      if (existing) throw new Error(`${cur} exists and is not a folder`);
      await this.app.vault.createFolder(cur);
    }
  }

  /** Creates the file from `createIfMissing` if needed, then applies the ops atomically. */
  async applyFileEdit(e: FileEdit): Promise<void> {
    let f = this.file(e.path);
    if (!f) {
      if (e.createIfMissing === undefined) {
        const op = e.ops[0] ?? { kind: 'ensureMonthSection', month: '' };
        throw new EditConflictError(e.path, op, 'file missing');
      }
      f = await this.create(e.path, e.createIfMissing);
    }
    if (e.ops.length === 0) return;
    try {
      await this.app.vault.process(f, (c) => applyOps(c, e.ops));
    } catch (err) {
      if (err instanceof EditConflictError && err.path === undefined) err.path = e.path;
      throw err;
    }
  }

  /** Renames through the file manager so links update; creates the target's parent folders first. */
  async rename(from: string, to: string): Promise<void> {
    const f = this.file(from);
    if (!f) throw new Error(`No file at ${from}`);
    const p = normalizePath(to);
    const slash = p.lastIndexOf('/');
    if (slash > 0) await this.ensureFolder(p.slice(0, slash));
    await this.app.fileManager.renameFile(f, p);
  }

  markdownFilesUnder(folder: string): TFile[] {
    const f = normalizePath(folder).replace(/\/+$/, '');
    const prefix = f === '' || f === '/' ? '' : `${f}/`;
    return this.app.vault.getMarkdownFiles().filter((file) => file.path.startsWith(prefix));
  }

  /** Opens the file in the active leaf. */
  async open(path: string): Promise<void> {
    const f = this.file(path);
    if (!f) throw new Error(`No file at ${path}`);
    await this.app.workspace.getLeaf(false).openFile(f);
  }
}
