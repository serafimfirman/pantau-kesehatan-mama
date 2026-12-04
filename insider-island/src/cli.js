#!/usr/bin/env node
// Insider Island CLI.
//   node src/cli.js ingest  [--areas canggu,berawa] [--categories coffee-shops]
//   node src/cli.js refresh [--days 7]
//   node src/cli.js analyze [--force] [--limit 20]
//   node src/cli.js content [--force]
//   node src/cli.js purge
//   node src/cli.js build
//   node src/cli.js pipeline   (refresh → purge → analyze → content → build; for cron/CI)
//   node src/cli.js demo       (seed fictional sample data and build a noindex preview)

import { existsSync, readFileSync } from 'node:fs';
import { openDb, logRun } from './lib/db.js';

// Minimal .env loader (no dependency).
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env) && m[2] !== '') process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const [cmd, ...rest] = process.argv.slice(2);
const flags = {};
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) {
    const key = rest[i].slice(2);
    flags[key] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
  }
}
const csv = (v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()) : undefined);

const db = openDb();
const run = (kind, fn) => logRun(db, kind, fn).then((s) => console.log(kind, JSON.stringify(s)));

const commands = {
  async ingest() {
    const { ingest } = await import('./ingest.js');
    await run('ingest', () => ingest(db, { areas: csv(flags.areas), categories: csv(flags.categories) }));
  },
  async refresh() {
    const { refresh } = await import('./ingest.js');
    await run('refresh', () => refresh(db, { olderThanDays: flags.days ? Number(flags.days) : undefined }));
  },
  async purge() {
    const { purge } = await import('./ingest.js');
    await run('purge', () => purge(db));
  },
  async analyze() {
    const { analyzeAll } = await import('./analyze.js');
    await run('analyze', () => analyzeAll(db, { force: !!flags.force, limit: flags.limit ? Number(flags.limit) : undefined }));
  },
  async content() {
    const { generateContent } = await import('./content.js');
    await run('content', () => generateContent(db, { force: !!flags.force }));
  },
  async build() {
    const { purge } = await import('./ingest.js');
    purge(db);
    const { build } = await import('./build.js');
    await run('build', () => build(db));
  },
  async pipeline() {
    await commands.refresh();
    await commands.purge();
    await commands.analyze();
    await commands.content();
    await commands.build();
  },
  async demo() {
    const { seedDemo } = await import('./demo-seed.js');
    console.log('Seeded demo data:', seedDemo(db));
    const { build } = await import('./build.js');
    await run('build', () => build(db));
  },
};

if (!commands[cmd]) {
  console.log('Usage: node src/cli.js <ingest|refresh|analyze|content|purge|build|pipeline|demo> [flags]');
  process.exit(cmd ? 1 : 0);
}
commands[cmd]().catch((e) => { console.error(e.message); process.exit(1); });
