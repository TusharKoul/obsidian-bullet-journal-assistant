// Copies package.json's version into manifest.json and versions.json, and stages both.
// `npm version` runs this after it bumps package.json and before it commits and tags.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const writeJson = (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);

const { version } = readJson('package.json');

const manifest = readJson('manifest.json');
manifest.version = version;
writeJson('manifest.json', manifest);

const versions = readJson('versions.json');
versions[version] = manifest.minAppVersion;
writeJson('versions.json', versions);

execSync('git add manifest.json versions.json', { stdio: 'inherit' });
