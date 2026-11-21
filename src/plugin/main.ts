import { Plugin } from 'obsidian';
import { dailyNotePath } from '../core';
import { momentFormatter, todayIso } from './dates';
import { runDailyReview } from './dailyReview';
import { IndexService } from './indexService';
import { openToday } from './openToday';
import { newProject, ProjectResolver } from './projects';
import { BujoSettingTab } from './settings';
import { DEFAULT_SETTINGS, mergeSettings, type BujoSettings } from './settingsModel';
import { VaultAdapter } from './vault';

export default class BulletJournalPlugin extends Plugin {
  settings!: BujoSettings;
  readonly defaults = DEFAULT_SETTINGS;
  vault!: VaultAdapter;
  indexService!: IndexService;
  projects!: ProjectResolver;

  async onload(): Promise<void> {
    this.vault = new VaultAdapter(this.app);
    await this.loadSettings();
    if (this.settings.startDate === null) {
      this.settings.startDate = todayIso();
      await this.saveSettings();
    }
    this.projects = new ProjectResolver(this.app, () => this.settings);
    this.indexService = new IndexService(this.app, this.vault);
    this.indexService.register(this);
    this.addSettingTab(new BujoSettingTab(this.app, this));
    this.addCommand({ id: 'open-today', name: 'Open today', callback: () => void openToday(this) });
    this.addCommand({
      id: 'review-unresolved',
      name: 'Review unresolved tasks',
      callback: () => void runDailyReview(this, { ensureToday: this.todayExists(), openTodayAfter: false }),
    });
    this.addCommand({ id: 'new-project', name: 'New project', callback: () => newProject(this) });
    this.addRibbonIcon('notebook-pen', 'Bullet Journal: open today', () => void openToday(this));
  }

  private todayExists(): boolean {
    const s = this.settings;
    return this.vault.exists(dailyNotePath(todayIso(), s.dailyFolder, s.dailyFilenameFormat, momentFormatter));
  }

  async loadSettings(): Promise<void> {
    this.settings = mergeSettings(await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }
}
