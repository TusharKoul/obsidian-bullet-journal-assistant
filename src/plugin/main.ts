import { Plugin } from 'obsidian';
import { todayIso } from './dates';
import { BujoSettingTab } from './settings';
import { DEFAULT_SETTINGS, mergeSettings, type BujoSettings } from './settingsModel';

export default class BulletJournalPlugin extends Plugin {
  settings!: BujoSettings;
  readonly defaults = DEFAULT_SETTINGS;

  async onload(): Promise<void> {
    await this.loadSettings();
    if (this.settings.startDate === null) {
      this.settings.startDate = todayIso();
      await this.saveSettings();
    }
    this.addSettingTab(new BujoSettingTab(this.app, this));
  }

  async loadSettings(): Promise<void> {
    this.settings = mergeSettings(await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }
}
