import { Notice, TFile, type App } from 'obsidian';
import { renderTemplate, type ResolveProject } from '../core';
import { momentFormatter, todayIso } from './dates';
import type BulletJournalPlugin from './main';
import { NameModal } from './modals/NameModal';
import type { BujoSettings } from './settingsModel';
import { loadTemplate } from './templates';

const BAD_NAME = /[\\/:*?"<>|#^[\]]/;

/** Decides which notes are projects (spec §6) and resolves links to them. */
export class ProjectResolver {
  constructor(private app: App, private settings: () => BujoSettings) {}

  private folder(): string {
    return this.settings().projectsFolder.replace(/^\/+|\/+$/g, '');
  }

  /**
   * A project is `type: project` in frontmatter, or a note below the projects folder that isn't inside
   * another project's folder. A project's folder is one holding its folder note, `<X>/<X>.md`, so
   * meeting notes next to `Projects/Abacus/Abacus.md` aren't projects.
   */
  isProjectFile(f: TFile): boolean {
    if (f.extension !== 'md') return false;
    if (this.app.metadataCache.getFileCache(f)?.frontmatter?.type === 'project') return true;
    const root = this.folder();
    if (root !== '' && !f.path.startsWith(`${root}/`)) return false;
    const folders = f.path.slice(root === '' ? 0 : root.length + 1).split('/').slice(0, -1);
    let dir = root;
    for (const name of folders) {
      dir = dir === '' ? name : `${dir}/${name}`;
      const note = `${dir}/${name}.md`;
      if (note === f.path) return true;
      if (this.app.vault.getAbstractFileByPath(note) instanceof TFile) return false;
    }
    return true;
  }

  resolve: ResolveProject = (target, sourcePath) => {
    const f = this.app.metadataCache.getFirstLinkpathDest(target, sourcePath);
    return f && this.isProjectFile(f) ? f.path : null;
  };

  /** Projects whose `status` is `active` or missing, sorted by name. Used by the monthly review (Phase 5). */
  listActive(): { path: string; linktext: string }[] {
    return this.app.vault.getMarkdownFiles()
      .filter((f) => this.isProjectFile(f))
      .filter((f) => {
        const status: unknown = this.app.metadataCache.getFileCache(f)?.frontmatter?.status;
        return status === undefined || status === null || status === 'active';
      })
      .sort((a, b) => a.basename.localeCompare(b.basename) || a.path.localeCompare(b.path))
      .map((f) => ({ path: f.path, linktext: this.app.metadataCache.fileToLinktext(f, '') }));
  }
}

/** "New project": creates `<projectsFolder>/<Name>/<Name>.md` from the project template and opens it. */
export function newProject(plugin: BulletJournalPlugin): void {
  new NameModal(plugin.app, 'New project', 'Project name', (raw) => void createProject(plugin, raw)).open();
}

async function createProject(plugin: BulletJournalPlugin, raw: string): Promise<void> {
  const name = raw.trim();
  if (name === '') return;
  if (BAD_NAME.test(name)) {
    new Notice('Bullet Journal: a project name can\'t contain any of \\ / : * ? " < > | # ^ [ ]');
    return;
  }
  const s = plugin.settings;
  const folder = s.projectsFolder.replace(/^\/+|\/+$/g, '');
  const path = `${folder === '' ? '' : `${folder}/`}${name}/${name}.md`;
  try {
    if (plugin.vault.exists(path)) {
      new Notice(`Bullet Journal: ${path} already exists. Opening it.`);
    } else {
      const tpl = await loadTemplate('project', s, plugin.vault);
      await plugin.vault.create(path, renderTemplate(tpl, { date: todayIso(), title: name }, {}, momentFormatter));
    }
    await plugin.vault.open(path);
  } catch (err) {
    console.error('Bullet Journal: New project failed', err);
    new Notice(`Bullet Journal: couldn't create ${path}: ${err instanceof Error ? err.message : String(err)}`);
  }
}
