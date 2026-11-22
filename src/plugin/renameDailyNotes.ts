import { Notice } from 'obsidian';
import { planDailyRenames, type RenamePlan } from '../core';
import { momentFormatter } from './dates';
import type BulletJournalPlugin from './main';
import { RenameDailyNotesModal } from './modals/RenameDailyNotesModal';

/** After the daily filename format changes, offers to rename notes named in the old format. Silent if there are none. */
export function offerDailyRenames(plugin: BulletJournalPlugin, oldFormat: string, newFormat: string): void {
  const folder = plugin.settings.dailyFolder;
  const paths = plugin.vault.markdownFilesUnder(folder).map((f) => f.path);
  const plan = planDailyRenames(paths, folder, oldFormat, newFormat, momentFormatter);
  if (plan.renames.length === 0) return;
  new RenameDailyNotesModal(plugin.app, folder, plan, (ok) => { if (ok) void applyRenames(plugin, plan); }).open();
}

async function applyRenames(plugin: BulletJournalPlugin, plan: RenamePlan): Promise<void> {
  let renamed = 0;
  let failed = 0;
  for (const r of plan.renames) {
    try {
      await plugin.vault.rename(r.from, r.to);
      renamed++;
    } catch (err) {
      console.error(`Bullet Journal: could not rename ${r.from} to ${r.to}`, err);
      failed++;
    }
  }
  const skipped = plan.conflicts.length + failed;
  new Notice(`Bullet Journal: renamed ${renamed} daily ${renamed === 1 ? 'note' : 'notes'}${skipped > 0 ? `, skipped ${skipped}` : ''}.`);
}
