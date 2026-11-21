import { Notice } from 'obsidian';
import { dailyNotePath, renderTemplate } from '../core';
import { momentFormatter, todayIso } from './dates';
import type BulletJournalPlugin from './main';
import { collectFromVault, runDailyReview } from './dailyReview';
import { loadTemplate } from './templates';

let inFlight: Promise<void> | null = null;

/** Spec §8: open today's note; if it's missing, review unresolved tasks first, then create it. */
export function openToday(plugin: BulletJournalPlugin): Promise<void> {
  // A second click while the note is being created waits for the first instead of creating twice.
  if (!inFlight) inFlight = run(plugin).finally(() => (inFlight = null));
  return inFlight;
}

async function run(plugin: BulletJournalPlugin): Promise<void> {
  const s = plugin.settings;
  const today = todayIso();
  const path = dailyNotePath(today, s.dailyFolder, s.dailyFilenameFormat, momentFormatter);
  try {
    if (!plugin.vault.exists(path)) {
      await plugin.indexService.ready;
      const { candidates } = await collectFromVault(plugin, today);
      if (candidates.length > 0) {
        await runDailyReview(plugin, { candidates, ensureToday: true, openTodayAfter: true });
        return;
      }
      const tpl = await loadTemplate('daily', s, plugin.vault);
      const content = renderTemplate(tpl, { date: today }, { carried: [] }, momentFormatter);
      await plugin.vault.create(path, content);
    }
    await plugin.vault.open(path);
  } catch (err) {
    console.error('Bullet Journal: Open today failed', err);
    new Notice(`Bullet Journal: couldn't open ${path}: ${err instanceof Error ? err.message : String(err)}`);
  }
}
