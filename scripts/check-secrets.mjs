import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const excluded = new Set(['.git', 'node_modules', 'coverage', 'playwright-report', 'test-results', 'data', '__pycache__']);
const blocked = /(?:^|\/)(?:\.env(?!\.example$)(?:\..*)?|[^/]+\.(?:pem|p12|pfx|key|log|local)|id_(?:rsa|ed25519))$/i;
const checks = [
  ['private key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
  ['provider token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{25,}|sk-(?:proj-)?[A-Za-z0-9_-]{24,}|AIza[A-Za-z0-9_-]{35}|xox[baprs]-[A-Za-z0-9-]{15,})\b/],
  ['AWS access key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['credential assignment', /^\s*(?:[A-Z0-9_]*(?:API_KEY|TOKEN|SECRET|PASSWORD))\s*=\s*["']?[A-Za-z0-9_+/.=-]{12,}/im]
];

function walk(folder = '') {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap(entry => {
    if (excluded.has(entry.name)) return [];
    const path = folder ? folder + '/' + entry.name : entry.name;
    return entry.isDirectory() ? walk(path) : [path];
  });
}

const git = args => execFileSync('git', args, { cwd: root, maxBuffer: 10 * 1024 * 1024 });
const staged = process.argv.includes('--staged');
const paths = staged ? git(['ls-files', '-z']).toString().split('\0').filter(Boolean) : walk();
let failed = false;
for (const path of paths) {
  if (blocked.test(path)) {
    console.error('Archivo sensible o local: ' + path);
    failed = true;
    continue;
  }
  const content = staged ? git(['show', ':' + path]) : readFileSync(join(root, path));
  if (content.includes(0)) {
    if (/^docs\/[a-z-]+\.png$/.test(path) && content.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) continue;
    console.error('Archivo binario sin revisar: ' + path);
    failed = true;
    continue;
  }
  for (const [label, pattern] of checks) {
    if (!pattern.test(content.toString('utf8'))) continue;
    console.error(path + ' (' + label + ')');
    failed = true;
  }
}
if (failed) process.exitCode = 1;
else console.log('Sin coincidencias en ' + paths.length + ' archivos (' + (staged ? 'índice de Git' : 'directorio') + ').');
