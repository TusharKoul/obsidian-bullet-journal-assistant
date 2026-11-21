import { Plugin } from 'obsidian';
import { dailyNotePath } from '../core';
import { momentFormatter, todayIso } from './dates';
import { runDailyReview } from './dailyReview';
import { IndexService } from './indexService';
import { openToday } from './openToday';
import { BujoSettingTab } from './settings';
import { DEFAULT_SETTINGS, mergeSettings, type BujoSettings } from './settingsModel';
import { VaultAdapter } from './vault';

export default class BulletJournalPlugin extends Plugin {
  settings!: BujoSettings;
  readonly defaults = DEFAULT_SETTINGS;
  vault!: VaultAdapter;
  indexService!: IndexService;

  async onload(): Promise<void> {
    this.vault = new VaultAdapter(this.app);
    await this.loadSettings();
    if (this.settings.startDate === null) {
      this.settings.startDate = todayIso();
      await this.saveSettings();
    }
    this.indexService = new IndexService(this.app, this.vault);
    this.indexService.register(this);
    this.addSettingTab(new BujoSettingTab(this.app, this));
    this.addCommand({ id: 'open-today', name: 'Open today', callback: () => void openToday(this) });
    this.addCommand({
      id: 'review-unresolved',
      name: 'Review unresolved tasks',
      callback: () => void runDailyReview(this, { ensureToday: this.todayExists(), openTodayAfter: false }),
    });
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
