#!/bin/sh
# Small dispatcher so `docker run IMAGE <command> [args]` reads naturally.
set -e
cmd="${1:-test}"
[ $# -gt 0 ] && shift
case "$cmd" in
  build)           exec node scripts/build.js "$@" ;;
  check)           exec node scripts/build.js --check ;;
  parse)           exec node bin/parse.js "$@" ;;
  examples)        exec node scripts/examples.js "$@" ;;
  test)            exec npm test --silent ;;
  *)               exec "$cmd" "$@" ;;   # anything else: run it as-is (sh, pegjs, node, ...)
esac
