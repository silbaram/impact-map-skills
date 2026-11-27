import { readFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { maxMapBytes, parseMap } from './map-schema.ts';

const usage = 'Usage: node validate-map.mjs <impact-map.json> [repository-directory]';
const [file, repo = '.', ...extra] = process.argv.slice(2);

function git(args, limit, message) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  env.GIT_NO_LAZY_FETCH = '1';
  env.GIT_TERMINAL_PROMPT = '0';
  const result = spawnSync('git', ['--no-replace-objects','--no-optional-locks','-C',repo,...args], {
    env, maxBuffer: limit, timeout: 15_000, windowsHide: true
  });
  if (result.error?.code === 'ENOENT') throw new Error('Git is not available. Install it or add it to PATH.');
  if (result.status !== 0) throw new Error(message);
  return result.stdout;
}

function checkEvidence(map) {
  const objectType = git(['cat-file','-t',map.revision], 1024, 'The map commit is not available in this local Git repository.');
  if (objectType.toString('utf8').trim() !== 'commit') throw new Error('The revision must point to a Git commit.');
  const tree = git(['ls-tree','-r','-z','--full-tree',map.revision], 24 * 1024 * 1024, 'Could not read the pinned commit tree locally.');
  const tracked = new Map();
  for (const entry of tree.toString('utf8').split('\0')) {
    const tab = entry.indexOf('\t');
    if (tab < 0) continue;
    const [mode, type, hash] = entry.slice(0,tab).split(' ');
    if (/^100(?:644|755)$/.test(mode) && type === 'blob' && /^[0-9a-f]{40,64}$/.test(hash)) {
      tracked.set(entry.slice(tab + 1),hash);
    }
  }
  const lineCounts = new Map();
  for (const [i, entry] of [...map.nodes,...map.links].entries()) {
    const field = i < map.nodes.length ? 'Module ' + (i + 1) : 'Connection ' + (i - map.nodes.length + 1);
    const [path, range] = entry.source.split('#');
    const hash = tracked.get(path);
    if (!hash) throw new Error(field + ' evidence is not a regular tracked file at this commit: ' + path);
    if (!range) continue;
    let count = lineCounts.get(hash);
    if (count === undefined) {
      const blob = git(['cat-file','blob',hash], 2 * 1024 * 1024, field + ' line evidence is too large or unavailable. Use the file path without line numbers.');
      if (blob.includes(0)) throw new Error(field + ' line evidence must point to a text file.');
      count = blob.length ? blob.toString('utf8').split('\n').length - Number(blob.at(-1) === 10) : 0;
      lineCounts.set(hash,count);
    }
    const [start, end = start] = range.split('-').map(value => Number(value.slice(1)));
    if (start > end || end > count) throw new Error(field + ' line range is outside the pinned file: ' + entry.source);
  }
}

try {
  if (!file || extra.length) throw new Error(usage);
  const stat = statSync(file);
  if (!stat.isFile() || stat.size > maxMapBytes) throw new Error('Choose a regular map file no larger than 64 KB.');
  const raw = new TextDecoder('utf-8', {fatal:true}).decode(readFileSync(file));
  const map = parseMap(raw);
  checkEvidence(map);
  console.log('Map valid: ' + map.nodes.length + ' modules, ' + map.links.length + ' connections. Evidence exists at ' + map.revision.slice(0,12) + '.');
} catch (error) {
  console.error('Invalid map: ' + (error instanceof Error ? error.message : 'Validation failed.'));
  process.exitCode = 1;
}
