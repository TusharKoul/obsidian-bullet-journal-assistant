// Copies the plugin build into <vault>/.obsidian/plugins/bullet-journal-assistant/.
// Usage: node scripts/install.mjs [vaultPath]   (default: test-vault)
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const vault = resolve(process.argv[2] ?? 'test-vault');
const dest = join(vault, '.obsidian', 'plugins', 'bullet-journal-assistant');
mkdirSync(dest, { recursive: true });
for (const f of ['main.js', 'manifest.json', 'styles.css']) {
  if (!existsSync(f)) {
    console.error(`Missing ${f}. Run "npm run build" first.`);
    process.exit(1);
  }
  copyFileSync(f, join(dest, f));
}
console.log(`Installed into ${dest}`);
