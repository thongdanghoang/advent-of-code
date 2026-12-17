// Download an Advent of Code puzzle into <year>/day<day>/ as problem.md + input.txt.
//
//   node scripts/fetch.mjs <year> <day>
//
// Run it again after solving part 1 to get part 2 into problem.md.
// An existing input.txt is never downloaded again: your input does not change.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const SESSION_FILE = join(homedir(), '.adventofcode.session');
const USER_AGENT = 'aoc-fetch-script'; // AoC likes tools to carry contact info; add yours here if you want
const LOGIN_HELP = `Log in at https://adventofcode.com, open DevTools (F12) > Application > Cookies,
and save the value of the "session" cookie to ${SESSION_FILE}`;

async function main() {
  const [year, day] = process.argv.slice(2).map(Number);
  if (!Number.isInteger(year) || !Number.isInteger(day)) {
    throw new Error('Usage: node scripts/fetch.mjs <year> <day>');
  }
  if (!existsSync(SESSION_FILE)) throw new Error(`No session cookie found.\n${LOGIN_HELP}`);
  const session = readFileSync(SESSION_FILE, 'utf8').trim();

  const url = `https://adventofcode.com/${year}/day/${day}`;
  const page = await get(url, session);
  // Logged-out pages only ever show part 1, so don't let one overwrite problem.md.
  if (page.includes('/auth/login')) throw new Error(`The session cookie has expired.\n${LOGIN_HELP}`);
  const articles = page.match(/<article class="day-desc">.*?<\/article>/gs);
  if (!articles) throw new Error(`No puzzle text found at ${url}`);

  const dir = `${year}/day${day}`;
  mkdirSync(join(ROOT, dir), { recursive: true });

  writeFileSync(join(ROOT, dir, 'problem.md'), toMarkdown(articles.join('\n'), url));
  console.log(`wrote ${dir}/problem.md`);

  const input = join(ROOT, dir, 'input.txt');
  if (existsSync(input)) {
    console.log(`kept  ${dir}/input.txt (already there)`);
  } else {
    writeFileSync(input, await get(`${url}/input`, session));
    console.log(`wrote ${dir}/input.txt`);
  }
}

async function get(url, session) {
  const res = await fetch(url, { headers: { cookie: `session=${session}`, 'user-agent': USER_AGENT } });
  const body = await res.text();
  if (res.status === 404) throw new Error(`${url} does not exist or is not unlocked yet.`);
  if (res.status === 400 || res.status === 500) {
    throw new Error(`AoC rejected the session cookie (HTTP ${res.status}).\n${LOGIN_HELP}`);
  }
  if (!res.ok) throw new Error(`${url} returned HTTP ${res.status}`);
  return body;
}

const ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const decode = (text) => text.replace(/&(\w+);/g, (raw, name) => ENTITIES[name] ?? raw);

// AoC only uses a handful of tags. Unknown ones are dropped and their text kept.
function toMarkdown(html, baseUrl) {
  let out = '';
  let depth = 0; // list nesting
  let code = false;
  let pre = null; // text of the <pre> being read
  let href = '';

  // Start a new block, aligned with the current list item. The first one stays on the bullet's line.
  const block = () => {
    if (!/(^|\n) *- $/.test(out)) out = `${out.trimEnd()}\n\n${'  '.repeat(depth)}`;
  };

  for (const [token, tag, attrs] of html.matchAll(/<(\/?\w+)((?:"[^"]*"|[^">])*)>|[^<]+/g)) {
    if (pre !== null && tag !== '/pre') {
      // Code fences can't hold bold text, so highlighting inside examples is lost.
      if (!tag) pre += decode(token);
      continue;
    }
    switch (tag) {
      case undefined: {
        const text = decode(token);
        if (code) out += `\`${text}\``;
        else if (text.trim() || !/\s$/.test(out)) {
          out += text.replace(/\s*\n\s*/g, ' ').replace(/[\\`*_<]/g, '\\$&');
        }
        break;
      }
      case 'h2':
        block();
        out += '## ';
        break;
      case '/h2':
      case 'p':
      case '/p':
        block();
        break;
      case 'em':
      case '/em':
        out += '**';
        break;
      case 'code':
        code = true;
        break;
      case '/code':
        code = false;
        break;
      case 'a':
        href = new URL(decode(attrs.match(/href="([^"]*)"/)?.[1] ?? ''), baseUrl).href;
        out += '[';
        break;
      case '/a':
        out += `](${href})`;
        break;
      case 'ul':
      case 'ol':
        block();
        depth++;
        break;
      case '/ul':
      case '/ol':
        depth--;
        block();
        break;
      case 'li':
        if (!out.endsWith('\n\n')) out = `${out.trimEnd()}\n`;
        out += `${'  '.repeat(depth - 1)}- `;
        break;
      case 'pre':
        block();
        pre = '';
        break;
      case '/pre':
        out += ['```', ...pre.replace(/\n$/, '').split('\n'), '```'].join(`\n${'  '.repeat(depth)}`);
        pre = null;
        block();
        break;
    }
  }
  return `${out.trim()}\n`;
}

try {
  await main();
} catch (error) {
  console.error(error.cause ? `${error.message}: ${error.cause.message}` : error.message);
  process.exitCode = 1;
}
