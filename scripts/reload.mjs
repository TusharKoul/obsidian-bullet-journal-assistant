// Dev loop: build, install into test-vault, reload the plugin in the running
// Obsidian app, then print any JS errors. Needs Obsidian open with test-vault and the
// Obsidian CLI enabled (Settings → General → Command line interface).
// Usage: npm run reload
import { execSync } from 'node:child_process';

const VAULT = 'test-vault';
const PLUGIN_ID = 'bullet-journal-assistant';

function run(cmd) {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
}

try {
  execSync('command -v obsidian', { stdio: 'ignore' });
} catch {
  console.error(
    'The "obsidian" CLI was not found. Enable it in Obsidian under Settings → General → ' +
      'Command line interface, then open a new terminal.',
  );
  process.exit(1);
}

try {
  run('npm run build');
  run('npm run install-vault');
  run(`obsidian vault=${VAULT} plugin:reload id=${PLUGIN_ID}`);
  run(`obsidian vault=${VAULT} dev:errors`);
} catch {
  process.exit(1);
}
