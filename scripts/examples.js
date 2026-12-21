#!/usr/bin/env node
'use strict';
// Runs every examples/**/NAME.txt through the parser and compares the result with
// examples/**/NAME.json.
//
// For valid inputs the .json file holds the parsed object. For invalid inputs it holds
//   { "error": { "name": ..., "message": ..., "location": ... } }
//
//   node scripts/examples.js           compare, exit 1 on any mismatch
//   node scripts/examples.js --update  (re)write the .json files
const fs = require('fs');
const path = require('path');
const parser = require('../lib');

const EXAMPLES = path.join(__dirname, '..', 'examples');
const update = process.argv.includes('--update');

function run(text) {
  try {
    return parser.parse(text);
  } catch (e) {
    return {
      error: {
        name: e.name,
        message: e.message,
        location: e.location ? { start: e.location.start, end: e.location.end } : null,
      },
    };
  }
}

function listTxt(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return listTxt(p);
    return d.name.endsWith('.txt') ? [p] : [];
  }).sort();
}

let failures = 0;
for (const txt of listTxt(EXAMPLES)) {
  const jsonFile = txt.replace(/\.txt$/, '.json');
  const rel = path.relative(EXAMPLES, txt);
  const actual = JSON.stringify(run(fs.readFileSync(txt, 'utf8').trim()), null, 2) + '\n';

  if (update) {
    fs.writeFileSync(jsonFile, actual);
    console.log(`updated  ${rel}`);
    continue;
  }
  const expected = fs.existsSync(jsonFile) ? fs.readFileSync(jsonFile, 'utf8') : null;
  if (expected === actual) {
    console.log(`ok       ${rel}`);
  } else {
    failures++;
    console.log(`FAIL     ${rel}${expected === null ? ' (missing .json)' : ''}`);
    console.log(`  got: ${actual.trim().split('\n').join('\n       ')}`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} example(s) failed. If the change is intended, run: npm run examples:update`);
  process.exit(1);
}
