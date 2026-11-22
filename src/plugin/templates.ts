import { Notice } from 'obsidian';
import { DEFAULT_TEMPLATES } from '../core';
import { resolveTemplatePath, type BujoSettings, type TemplateKind } from './settingsModel';
import type { VaultAdapter } from './vault';

/** The override file's content if set and present; otherwise the built-in template (with a Notice if the override is missing). */
export async function loadTemplate(kind: TemplateKind, s: BujoSettings, vault: VaultAdapter): Promise<string> {
  const path = resolveTemplatePath(s.templateOverrides[kind], s.templatesFolder);
  if (path === null) return DEFAULT_TEMPLATES[kind];
  const content = await vault.read(path);
  if (content === null) {
    new Notice(`Bullet Journal: template "${path}" not found; using the built-in ${kind} template.`);
    return DEFAULT_TEMPLATES[kind];
  }
  return content;
}
