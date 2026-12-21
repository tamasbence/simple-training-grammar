#!/usr/bin/env node
'use strict';
// Compiles src/simple_training_grammar.peg into dist/simple_training_grammar_parser.js.
//
// The output is a plain browser script that defines one global:
//   var simple_training_parser = (function () { ... return { SyntaxError, parse }; })();
// This is the same form the PEG.js online playground produces and is byte-for-byte
// identical to the parser shipped with the original web app.
//
//   node scripts/build.js          write dist/simple_training_grammar_parser.js
//   node scripts/build.js --check  exit 1 if dist/ is out of date with src/
const fs = require('fs');
const path = require('path');
const peg = require('pegjs');

const ROOT = path.join(__dirname, '..');
const GRAMMAR = path.join(ROOT, 'src', 'simple_training_grammar.peg');
const OUTPUT = path.join(ROOT, 'dist', 'simple_training_grammar_parser.js');
const EXPORT_VAR = 'simple_training_parser';

const grammar = fs.readFileSync(GRAMMAR, 'utf8');
let source;
try {
  source = peg.generate(grammar, { output: 'source', format: 'bare' });
} catch (e) {
  const loc = e.location ? ` (line ${e.location.start.line}, column ${e.location.start.column})` : '';
  console.error(`Grammar error${loc}: ${e.message}`);
  process.exit(1);
}
const output = `var ${EXPORT_VAR} = ${source};`;

if (process.argv.includes('--check')) {
  const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8') : '';
  if (current !== output) {
    console.error(`${path.relative(ROOT, OUTPUT)} is out of date. Run: npm run build`);
    process.exit(1);
  }
  console.log(`${path.relative(ROOT, OUTPUT)} is up to date.`);
} else {
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  fs.writeFileSync(OUTPUT, output);
  console.log(`Wrote ${path.relative(ROOT, OUTPUT)}`);
}
