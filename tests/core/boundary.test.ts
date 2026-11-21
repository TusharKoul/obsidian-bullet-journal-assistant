import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
test('core never imports obsidian', () => {
  const files = readdirSync('src/core', { recursive: true }).map(String).filter(f => f.endsWith('.ts'));
  expect(files.length).toBeGreaterThan(0);
  for (const f of files) {
    expect(readFileSync(join('src/core', f), 'utf8')).not.toMatch(/from\s+['"]obsidian['"]|require\(\s*['"]obsidian['"]\s*\)/);
  }
});
