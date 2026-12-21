'use strict';
// Loads the browser build (dist/simple_training_grammar_parser.js) in Node.js.
// The generated file declares a top-level `var simple_training_parser`, so it is
// evaluated in an isolated context and the object is taken from there. This way
// Node.js and the browser use exactly the same file.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PARSER_FILE = path.join(__dirname, '..', 'dist', 'simple_training_grammar_parser.js');

const context = {};
vm.runInNewContext(fs.readFileSync(PARSER_FILE, 'utf8'), context, { filename: PARSER_FILE });

// The grammar's actions throw the built-in SyntaxError for semantic errors
// (e.g. "distance is already defined."), while grammar mismatches throw
// parser.SyntaxError. Both are instances of their context's SyntaxError.
module.exports = context.simple_training_parser;
