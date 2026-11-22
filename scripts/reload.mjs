// Dev loop: build, install into test-vault, reload the plugin in the running
// Obsidian app, then print any JS errors. Needs Obsidian open with test-vault and the
// Obsidian CLI enabled (Settings → General → Command line interface).
// Usage: npm run reload          (one pass)
//        npm run reload:watch    (repeat the pass whenever src/, styles.css or manifest.json change)
import { execSync } from 'node:child_process';
import { watch } from 'node:fs';

const VAULT = 'test-vault';
const PLUGIN_ID = 'bullet-journal-assistant';
const WATCH_PATHS = [
  { path: 'src', recursive: true },
  { path: 'styles.css', recursive: false },
  { path: 'manifest.json', recursive: false },
];
const DEBOUNCE_MS = 300;

function run(cmd) {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
}

// Returns true when every step succeeded.
function reloadOnce() {
  try {
    run('npm run build');
    run('npm run install-vault');
    run(`obsidian vault=${VAULT} plugin:reload id=${PLUGIN_ID}`);
    run(`obsidian vault=${VAULT} dev:errors`);
    return true;
  } catch {
    return false;
  }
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

if (!process.argv.includes('--watch')) {
  process.exit(reloadOnce() ? 0 : 1);
}

let timer = null;
let running = false;
let pending = false;

function trigger() {
  if (running) {
    pending = true;
    return;
  }
  running = true;
  const ok = reloadOnce();
  console.log(ok ? '\n✓ Reloaded. Watching for changes…' : '\n✗ Reload failed. Watching for changes…');
  running = false;
  if (pending) {
    pending = false;
    schedule();
  }
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(trigger, DEBOUNCE_MS);
}

for (const { path, recursive } of WATCH_PATHS) {
  watch(path, { recursive }, schedule);
}
console.log(`Watching ${WATCH_PATHS.map((w) => w.path).join(', ')}. Ctrl+C to stop.`);
trigger();
