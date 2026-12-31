import { App, PluginSettingTab, type Setting, type SettingDefinitionItem } from 'obsidian';
import { isIsoDate } from '../core';
import type BulletJournalPlugin from './main';
import { offerDailyRenames } from './renameDailyNotes';
import { FormatChangeTracker } from './formatChange';
import { readControl, splitList, writeControl, type BujoSettings, type ControlKey } from './settingsModel';

type StringKey = { [K in keyof BujoSettings]: BujoSettings[K] extends string ? K : never }[keyof BujoSettings];
type ListKey = 'projectTasksHeadings' | 'importDateFormats';
type BoolKey = 'autoMonthlyReview' | 'completionSync';
type Row = SettingDefinitionItem<ControlKey>;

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

  getControlValue(key: ControlKey): string | boolean {
    return readControl(this.plugin.settings, key);
  }

  async setControlValue(key: ControlKey, value: string | boolean): Promise<void> {
    writeControl(this.plugin.settings, key, value);
    await this.plugin.saveSettings();
  }

  getSettingDefinitions(): Row[] {
    const text = (key: StringKey, name: string, desc: string) =>
      ({ name, desc, control: { type: 'text' as const, key, placeholder: this.plugin.defaults[key] } });
    const list = (key: ListKey, name: string, desc: string) => ({
      name,
      desc: `${desc} Comma-separated.`,
      control: {
        type: 'text' as const,
        key,
        validate: (v: string) => (splitList(v).length === 0 ? 'Enter at least one.' : undefined),
      },
    });
    const toggle = (key: BoolKey, name: string, desc: string) => ({ name, desc, control: { type: 'toggle' as const, key } });
    const template = (key: ControlKey, name: string) => ({
      name,
      desc: 'Path to a vault note. Leave empty for the built-in template.',
      control: { type: 'text' as const, key, placeholder: 'built-in' },
    });

    return [
      {
        type: 'group',
        heading: 'Folders',
        items: [
          text('dailyFolder', 'Daily notes folder', 'Where daily notes live.'),
          text('monthlyFolder', 'Monthly logs folder', 'Monthly logs are named YYYY-MM.md.'),
          text('futureLogPath', 'Future log file', 'Path of the future log note.'),
          text('projectsFolder', 'Projects folder', 'Notes in this folder count as projects.'),
          text('templatesFolder', 'Templates folder', 'Bare template names below resolve inside this folder.'),
        ],
      },
      {
        type: 'group',
        heading: 'Dates',
        items: [
          {
            name: 'Daily filename format',
            desc: 'Moment format; may contain folders, e.g. YYYY/MM/YYYY-MM-DD. Changing it offers to rename existing daily notes.',
            render: (setting) => this.renderFilenameFormat(setting),
          },
          {
            name: 'Start date',
            desc: 'Daily notes before this date are never scanned automatically. YYYY-MM-DD.',
            control: {
              type: 'text',
              key: 'startDate',
              validate: (v) => (isIsoDate(v.trim()) ? undefined : 'Enter a valid date as YYYY-MM-DD.'),
            },
          },
        ],
      },
      {
        type: 'group',
        heading: 'Templates',
        items: [
          template('templateOverrides.daily', 'Daily note template'),
          template('templateOverrides.monthly', 'Monthly log template'),
          template('templateOverrides.future', 'Future log template'),
          template('templateOverrides.project', 'Project note template'),
        ],
      },
      {
        type: 'group',
        heading: 'Review',
        items: [
          list('projectTasksHeadings', 'Project tasks headings', 'Headings on project pages that hold tasks.'),
          {
            name: 'Revisit delay (days)',
            desc: 'Default revisit date for "This month", counted from today.',
            // Not a 'number' control: those save on blur, so closing settings could lose the value.
            control: {
              type: 'text',
              key: 'revisitDelayDays',
              validate: (v) => {
                const n = Number(v.trim());
                return Number.isInteger(n) && n >= 0 ? undefined : 'Enter a whole number, 0 or more.';
              },
            },
          },
          list('importDateFormats', 'Import filename formats', 'Moment formats to recognise when importing old notes.'),
          toggle('autoMonthlyReview', 'Run monthly review automatically', 'Start the monthly review when a new month begins.'),
          toggle('completionSync', 'Completion sync', 'Keep ticks in sync across copies of a task.'),
        ],
      },
    ];
  }

  /** Rendered by hand because a 'control' can't tell us when editing ends, which is when we offer to rename notes. */
  private renderFilenameFormat(setting: Setting): void {
    const key = 'dailyFilenameFormat';
    setting.addText((t) => {
      t.setPlaceholder(this.plugin.defaults[key]).setValue(this.plugin.settings[key]).onChange(async (v) => {
        this.formatChange.edit(this.plugin.settings[key]);
        await this.setControlValue(key, v);
      });
      // Switching to another app also blurs the field; editing isn't over then.
      t.inputEl.addEventListener('blur', () => { if (t.inputEl.ownerDocument.hasFocus()) this.settleFormatChange(); });
    });
  }
}
