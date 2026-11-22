import { vi } from 'vitest';

vi.mock('obsidian', () => ({ TFile: class {} }));

import { IndexService } from '../../src/plugin/indexService';

const NOTE = '- [ ] Draft the budget ^t1111\n';

test('a refresh that resolves after a rename indexes the new path, not the old one', async () => {
  const file = { path: 'J/2026-11-17.md', extension: 'md' };
  let release!: (c: string) => void;
  const app = { vault: { read: () => new Promise<string>((r) => (release = r)) } };
  const svc = new IndexService(app as never);
  svc.index.updateFile(file.path, NOTE);

  const pending = svc.refresh(file as never);
  file.path = 'J/2026-11-17 (Tuesday).md';
  svc.index.renameFile('J/2026-11-17.md', file.path);
  release(NOTE);
  await pending;

  expect(svc.index.copiesOf('t1111').map((c) => c.path)).toEqual(['J/2026-11-17 (Tuesday).md']);
});
