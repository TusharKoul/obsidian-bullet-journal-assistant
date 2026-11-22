import { App, PluginSettingTab, Setting } from 'obsidian';
import { isIsoDate } from '../core';
import type BulletJournalPlugin from './main';
import { offerDailyRenames } from './renameDailyNotes';
import { FormatChangeTracker } from './formatChange';
import type { BujoSettings, TemplateKind } from './settingsModel';

type StringKey = { [K in keyof BujoSettings]: BujoSettings[K] extends string ? K : never }[keyof BujoSettings];
type ListKey = 'projectTasksHeadings' | 'importDateFormats';
type BoolKey = 'autoMonthlyReview' | 'completionSync';

const splitList = (v: string): string[] => v.split(',').map((s) => s.trim()).filter((s) => s !== '');

export class BujoSettingTab extends PluginSettingTab {
  private formatChange = new FormatChangeTracker();

  constructor(app: App, private plugin: BulletJournalPlugin) {
    super(app, plugin);
  }

  /** Closing settings ends editing too, even if the field never saw a blur. */
  hide(): void {
    this.settleFormatChange();
    super.hide();
  }

  private settleFormatChange(): void {
    const change = this.formatChange.settle(this.plugin.settings.dailyFilenameFormat);
    if (change) offerDailyRenames(this.plugin, change.from, change.to);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const s = this.plugin.settings;
    const save = () => this.plugin.saveSettings();

    const text = (key: StringKey, name: string, desc: string) =>
      new Setting(containerEl).setName(name).setDesc(desc).addText((t) =>
        t.setPlaceholder(String(this.defaultOf(key))).setValue(s[key]).onChange(async (v) => {
          s[key] = v.trim() === '' ? String(this.defaultOf(key)) : v.trim();
          await save();
        }),
      );
    const list = (key: ListKey, name: string, desc: string) =>
      new Setting(containerEl).setName(name).setDesc(`${desc} Comma-separated.`).addText((t) =>
        t.setValue(s[key].join(', ')).onChange(async (v) => {
          const items = splitList(v);
          if (items.length === 0) return;
          s[key] = items;
          await save();
        }),
      );
    const toggle = (key: BoolKey, name: string, desc: string) =>
      new Setting(containerEl).setName(name).setDesc(desc).addToggle((t) =>
        t.setValue(s[key]).onChange(async (v) => {
          s[key] = v;
          await save();
        }),
      );

    new Setting(containerEl).setName('Folders').setHeading();
    text('dailyFolder', 'Daily notes folder', 'Where daily notes live.');
    text('monthlyFolder', 'Monthly logs folder', 'Monthly logs are named YYYY-MM.md.');
    text('futureLogPath', 'Future log file', 'Path of the future log note.');
    text('projectsFolder', 'Projects folder', 'Notes in this folder count as projects.');
    text('templatesFolder', 'Templates folder', 'Bare template names below resolve inside this folder.');

    new Setting(containerEl).setName('Dates').setHeading();
    new Setting(containerEl)
      .setName('Daily filename format')
      .setDesc('Moment format; may contain folders, e.g. YYYY/MM/YYYY-MM-DD. Changing it offers to rename existing daily notes.')
      .addText((t) => {
        t.setPlaceholder(this.defaultOf('dailyFilenameFormat')).setValue(s.dailyFilenameFormat).onChange(async (v) => {
          this.formatChange.edit(s.dailyFilenameFormat);
          s.dailyFilenameFormat = v.trim() === '' ? this.defaultOf('dailyFilenameFormat') : v.trim();
          await save();
        });
        // Switching to another app also blurs the field; editing isn't over then.
        t.inputEl.addEventListener('blur', () => { if (t.inputEl.ownerDocument.hasFocus()) this.settleFormatChange(); });
      });
    text('titleDateFormat', 'Title date format', 'Moment format for the H1 of the default daily template.');
    new Setting(containerEl)
      .setName('Start date')
      .setDesc('Daily notes before this date are never scanned automatically. YYYY-MM-DD.')
      .addText((t) =>
        t.setValue(s.startDate ?? '').onChange(async (v) => {
          const val = v.trim();
          const ok = isIsoDate(val);
          t.inputEl.toggleClass('bujo-invalid', !ok);
          if (!ok) return;
          s.startDate = val;
          await save();
        }),
      );

    new Setting(containerEl).setName('Templates').setHeading();
    const kinds: [TemplateKind, string][] = [
      ['daily', 'Daily note template'],
      ['monthly', 'Monthly log template'],
      ['future', 'Future log template'],
      ['project', 'Project note template'],
    ];
    for (const [kind, name] of kinds) {
      new Setting(containerEl)
        .setName(name)
        .setDesc('Path to a vault note. Leave empty for the built-in template.')
        .addText((t) =>
          t.setPlaceholder('built-in').setValue(s.templateOverrides[kind]).onChange(async (v) => {
            s.templateOverrides[kind] = v.trim();
            await save();
          }),
        );
    }

    new Setting(containerEl).setName('Review').setHeading();
    list('projectTasksHeadings', 'Project tasks headings', 'Headings on project pages that hold tasks.');
    new Setting(containerEl)
      .setName('Revisit delay (days)')
      .setDesc('Default revisit date for "This month", counted from today.')
      .addText((t) =>
        t.setValue(String(s.revisitDelayDays)).onChange(async (v) => {
          const n = Number(v.trim());
          if (!Number.isInteger(n) || n < 0) return;
          s.revisitDelayDays = n;
          await save();
        }),
      );
    list('importDateFormats', 'Import filename formats', 'Moment formats to recognise when importing old notes.');
    toggle('autoMonthlyReview', 'Run monthly review automatically', 'Start the monthly review when a new month begins.');
    toggle('completionSync', 'Completion sync', 'Keep ticks in sync across copies of a task.');
  }

  private defaultOf(key: StringKey): string {
    return (this.plugin.defaults as BujoSettings)[key] as string;
  }
}
