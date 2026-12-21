#!/usr/bin/env node
'use strict';
// Parse a training description and print the resulting JSON.
//
//   node bin/parse.js "10km 50' 145bpm"
//   node bin/parse.js -f examples/valid/01-easy-run.txt
//   echo "10km 50' 145bpm" | node bin/parse.js
//
// On a parse error the message (and position, if known) goes to stderr and the
// exit code is 1.
const fs = require('fs');
const parser = require('../lib');

function usage() {
  console.error('Usage: parse.js "<description>" | parse.js -f <file> | <stdin> | parse.js');
}

function readInput(args) {
  if (args[0] === '-h' || args[0] === '--help') { usage(); process.exit(0); }
  if (args[0] === '-f' || args[0] === '--file') {
    if (!args[1]) { usage(); process.exit(2); }
    return fs.readFileSync(args[1], 'utf8');
  }
  if (args.length > 0) return args.join(' ');
  return fs.readFileSync(0, 'utf8'); // stdin
}

const input = readInput(process.argv.slice(2)).trim();

try {
  const result = input.length > 0 ? parser.parse(input) : {};
  console.log(JSON.stringify(result, null, 2));
} catch (e) {
  const loc = e.location ? ` (column ${e.location.start.column})` : '';
  console.error(`${e.name || 'Error'}${loc}: ${e.message}`);
  process.exit(1);
}
