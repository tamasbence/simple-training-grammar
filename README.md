# Simple Training Grammar

A small language for writing down a training session in one line, and a
[PEG.js](https://pegjs.org/) grammar that turns it into structured JSON.

```
8km 40' (4 x 1000m 3'30"/1k / 2' Z1; 2km Z1)
```

becomes

```json
{
  "distance": 8000,
  "time": 2400,
  "subintervals": [
    {
      "distance": 1000,
      "intensity": { "speed": { "type": "speed", "value": 17.142857142857142, "unit": "km/h", "category": "external" } },
      "rest": { "time": 120, "intensity": { "zone_5": { "type": "zone_5", "value": 1, "unit": "AU", "category": "internal" } } },
      "number_of_sets": 4
    },
    {
      "distance": 2000,
      "intensity": { "zone_5": { "type": "zone_5", "value": 1, "unit": "AU", "category": "internal" } },
      "number_of_sets": 1
    }
  ]
}
```

The output is normalized: distances are in metres, times in seconds and speeds in
km/h, so it can be stored and analysed directly.

## Background

This repository holds the description-parsing part of a larger project: a
cloud-based training log for athletes and coaches. The service runs on a custom web
server built from a fork of [Voilà](https://github.com/voila-dashboards/voila), with
a PostgreSQL database behind it.

The project, including the language and this grammar, was designed and written by
hand in 2018. This repository publishes the grammar and its generated parser
unchanged. The packaging around them (build and example scripts, CLI, Dockerfile and
this README) was added later, to make them easy to reuse.

### Architecture

```
┌─────────────────────────────── Browser ───────────────────────────────┐
│                                                                       │
│  Training entry form            Analysis pages                        │
│  ┌──────────────────────────┐   ┌──────────────────────────────────┐  │
│  │ date, sport, boat, RPE,  │   │ rendered notebook output         │  │
│  │ weather, location ...    │   │ (charts, tables)                 │  │
│  │                          │   └────────────────▲─────────────────┘  │
│  │ description: ___________ │                    │                    │
│  │      │                   │                    │                    │
│  │      ▼  on every keystroke                    │                    │
│  │  simple_training_parser  │ ◄── this repo      │                    │
│  │      │                   │                    │                    │
│  │      ├─► error + position shown in the form   │                    │
│  │      └─► JSON            │                    │                    │
│  └──────┬───────────────────┘                    │                    │
└─────────┼────────────────────────────────────────┼────────────────────┘
          │ text + JSON + form fields              │ HTML
          ▼                                        │
┌──────────────── Custom web server (fork of Voilà, Tornado) ───────────┐
│                                                                       │
│  Custom handlers                        Voilà notebook rendering      │
│  ├─ login / logout, Google OAuth2       ├─ runs analysis notebooks    │
│  ├─ users                               │  on a Jupyter kernel        │
│  ├─ /api/custom/training                └─ returns only the output,   │
│  ├─ /api/custom/dailyactivity              no code cells              │
│  ├─ /api/custom/hashtags, locations                 ▲                 │
│  └─ static files (entry forms, JS)                  │                 │
│        │                                            │                 │
└────────┼────────────────────────────────────────────┼─────────────────┘
         │ psycopg2                                   │ queries
         ▼                                            │
┌──────────────────────────── PostgreSQL ─────────────┴─────────────────┐
│  users · trainings (original text + parsed JSON + form fields)        │
│  daily activity · locations · hashtags                                │
└───────────────────────────────────────────────────────────────────────┘
```

The flow, end to end:

1. The athlete fills in the entry form. The description field is parsed in the
   browser as they type.
2. On save, the original text, the parsed JSON and the structured form fields go to
   the server's custom API, which writes them to PostgreSQL.
3. The analysis pages embed Jupyter notebooks that Voilà renders on the server. The
   notebooks query the database, work with the stored JSON, and send back only their
   output, such as charts and tables.

### Why Voilà?

Analysing training is the core of the app, and Jupyter notebooks are a natural
place to do that analysis in Python, with pandas, plotting libraries and quick
iteration. [Voilà](https://github.com/voila-dashboards/voila) turns notebooks into
web pages that show only the output. An analysis can go from exploratory notebook to
a page athletes can use with no rewrite. Choosing Voilà was also partly an
experiment, to see how far it could go as the base of a real application.

A training log needs more than dashboards, though. Voilà does not provide custom
data-entry forms, authentication, user handling or a JSON API, so the project uses
a fork of Voilà. It keeps the notebook rendering and extends the Tornado server
with custom handlers for login (including Google OAuth2), users, training and
daily-activity entries, hashtags and locations, plus the static pages for the entry
forms. PostgreSQL sits behind both sides.

### Why a training description language?

Training data is semi-structured. A session might be a steady 12 km row, a pyramid
of intervals with timed rests, or a gym session of sets and repetitions. Each has
its own targets: pace, heart rate, stroke rate or load. Fixed forms are either too
rigid for this variety or too slow to fill in.

The language lets you write a whole session in one short line. It is designed around
rowing, but it also covers running, cycling, paddling, weight training and other
sports. It reads much like the shorthand coaches already put on whiteboards.

### How it is used

- **Live validation while you type.** The parser runs in the browser on every
  keystroke of the training entry form. As soon as a description stops parsing, the
  form says so and names the problem, such as an unexpected character at a given
  column, a value out of range, or a field given twice. Mistakes get fixed at entry
  time, not discovered later.
- **Stored twice.** Each entry keeps the text the athlete wrote and the JSON parsed
  from it. The text keeps the description readable and editable. The JSON makes it
  queryable: total volume, time in each intensity zone, pace trends, and so on.
- **Analysis-ready output.** The units are normalized and the structure is
  consistent: intervals, sets, rests and intensity targets. Later analysis can treat
  any session the same way, whoever wrote it and however they wrote it.

### What the language does not cover

Some details of a training session are recorded outside the description, in regular
form fields: the date, sport, boat type, overall RPE, weather and location. This is
a deliberate design choice. These details are well structured and needed for every
entry, so dedicated fields capture them more reliably than free text. The
description language handles the part that varies from session to session: what was
actually done, and how hard.

## Repository layout

```
.
├── src/
│   └── simple_training_grammar.peg        # the grammar: the file you edit
├── dist/
│   └── simple_training_grammar_parser.js  # generated parser (browser script, committed)
├── lib/
│   └── index.js                           # loads the dist parser in Node.js
├── bin/
│   └── parse.js                           # CLI: description in, JSON out
├── scripts/
│   ├── build.js                           # compiles src/*.peg into dist/*.js
│   └── examples.js                        # checks every example against its expected JSON
├── examples/
│   ├── valid/      NN-name.txt + NN-name.json (input + expected output)
│   ├── invalid/    NN-name.txt + NN-name.json (input + expected error)
│   └── browser.html                       # live demo page
├── Dockerfile
├── docker-entrypoint.sh
└── package.json
```

The generated parser is committed, so you can use it without installing anything.
Rebuild it only after you change the grammar.

## Requirements

Use either:

- **Node.js 14 or newer** and npm, or
- **Docker** only (see [Using Docker](#using-docker)).

## Installing PEG.js

This project uses **PEG.js 0.10.0**, the version that generated the committed parser.

As a project dependency (recommended; this is what `npm run build` uses):

```sh
npm install          # installs pegjs@0.10.0 from package.json
```

As a global command-line tool, if you want to call `pegjs` directly:

```sh
npm install --global pegjs@0.10.0
pegjs --version      # PEG.js 0.10.0
```

> PEG.js is no longer maintained. Its community fork [Peggy](https://peggyjs.org/)
> is largely compatible. This repo stays on PEG.js 0.10.0 so that the output matches
> the parser already in use.

## Compiling the grammar (PEG → JS)

```sh
npm run build        # src/simple_training_grammar.peg → dist/simple_training_grammar_parser.js
npm run check:build  # fails if dist/ is out of date with src/
```

`scripts/build.js` calls the PEG.js API with `format: "bare"` and assigns the result
to a global variable:

```js
var simple_training_parser = (function () { /* ... */ return { SyntaxError, parse }; })();
```

This is the same output as the PEG.js online playground, with the export variable set
to `simple_training_parser`. It matches the committed file byte for byte.

If you would rather use the global `pegjs` CLI, the closest equivalents are:

```sh
# Browser global (sets window.simple_training_parser)
pegjs --format globals -e simple_training_parser \
      -o simple_training_grammar_parser.js src/simple_training_grammar.peg

# CommonJS module (module.exports = { SyntaxError, parse })
pegjs --format commonjs -o parser.cjs.js src/simple_training_grammar.peg
```

Both work, but the files differ slightly from `dist/` because of the module wrapper.

## Usage

### Command line

```sh
node bin/parse.js "10km 50' 145bpm"               # as an argument
node bin/parse.js -f examples/valid/02-steady-row.txt   # from a file
echo "10km 50' 145bpm" | node bin/parse.js         # from stdin
npm run parse -- "10km 50' 145bpm"                 # through npm
```

The JSON goes to stdout. On an invalid description, the error goes to stderr and the
exit code is `1`:

```
$ node bin/parse.js "4 x 1000m"
SyntaxError (column 3): Expected "°C" but "x" found.
```

Quote the description in single quotes, or escape `"` and `'`, because the language
uses both (`3'30"`).

### Node.js

```js
const parser = require('./lib');       // or require('simple-training-grammar')

try {
  const training = parser.parse("10km 50' 145bpm");
  console.log(training.distance);      // 10000
} catch (e) {
  console.error(e.message, e.location); // location is set for grammar mismatches
}
```

### Browser

```html
<script src="dist/simple_training_grammar_parser.js"></script>
<script>
  const training = simple_training_parser.parse("10km 50' 145bpm");
</script>
```

To try it live, open `examples/browser.html` directly from disk.

### Errors

`parse` throws a `SyntaxError` in two cases:

| Kind | Example input | Message | `location` |
|---|---|---|---|
| The text doesn't match the grammar | `10km 50 minutes` | `Expected "°C" but "m" found.` | set |
| A value is out of range or defined twice | `10km 250bpm`, `10km 12km` | `Heart rate must be between 80 and 220.`, `distance is already defined.` | `null` |

## Language reference

A description is a whitespace-separated list of items. Each item can appear at most
once per level (two distances is an error). Different intensity kinds combine into
one `intensity` object.

### Volume

| Write | Meaning | JSON |
|---|---|---|
| `12km`, `5.25km`, `800m` | distance | `"distance": 12000` (metres) |
| `50'` | minutes | `"time": 3000` (seconds) |
| `45"` | seconds (0–59) | `"time": 45` |
| `3'30"`, `6'45.3"` | min'sec" | `"time": 210`, `405.3` |
| `3:30`, `3:30.5` | mm:ss | `"time": 210`, `210.5` |
| `1h05'00"`, `1:05:00.0` | hours | `"time": 3900` |
| `12 reps` | repetitions | `"repetitions": 12` |

### Intensity (optionally prefixed with `@`)

| Write | JSON key | Notes |
|---|---|---|
| `250W` | `power` | 0–1400 |
| `80%W` | `percent_power` | |
| `14.5km/h`, `4m/s` | `speed` | m/s is converted to km/h |
| `90%km/h`, `90%m/s` | `percent_speed` | |
| `2'05"/500m`, `4'00"/1000m`, `4'00"/1k` | `speed` | pace, converted to km/h |
| `40kg` | `weight` | 0–500 |
| `70%1RM` | `percent_1rm` | |
| `120DF` | `drag_factor` | rowing ergometer |
| `288/88`, `288cm/88cm`, `3.76m/1.16m` | `oar_length` + `oar_inboard` | cm |
| `30%R` | `percent_resistant` | |
| `22spm`, `90/min` | `cadence` | |
| `55ml/kg/min` | `vo2` | 25–90 |
| `80%VO2max` | `percent_vo2max` | |
| `145bpm`, `145hr` | `heart_rate` | 80–220 |
| `65%hrmax` | `percent_hrmax` | |
| `60%SmO2` | `percent_smo2` | |
| `2.1mmol` | `lactate` | 0–25 |
| `Z0` … `Z5` | `zone_5` | 5-zone model; `Z0` = recovery |
| `3.5AU` | `other_intensity` | |
| `7RPE` | `rpe` | 1–10 |
| `8 @ 70%1RM` | `repetitions` + `intensity` | reps at intensity |

### Structure

| Write | Meaning |
|---|---|
| `( A ; B ; C )` | subintervals, in order, as `"subintervals": [...]` |
| `4 x ...` | number of sets, only inside parentheses (`"number_of_sets"`, defaults to 1) |
| `... / 2' Z1` | rest after the interval (time, distance, reps, intensity), only inside parentheses |

### Environment

| Write | JSON |
|---|---|
| `^ ^> > ,> , <, < <^` followed by 0–7 `-` | `wind_direction` (degrees as a string: `"0"`, `"45"`, …) and `wind_speed` |
| `x` + dashes, or `*` | variable wind direction |
| `=<<`, `=>>>` (1–5 markers) | `current_direction` and `current_speed` |
| `=`, `=*` | no or unknown current |
| `_`, `~`, `~~`, `~~~` | `wave_size` 0–3 |
| `18°C` | `temperature` |

### Comments and tags

| Write | JSON |
|---|---|
| `##free text##` | `"comment": "free text"` |
| `#race`, `#boat=1x` | `"tags": { "race": null, "boat": "1x" }` |

## Examples

Each `examples/**/NAME.txt` holds one input. Its `NAME.json` holds the exact output,
or `{ "error": ... }` for the files in `invalid/`.

| File | Input |
|---|---|
| `valid/01-easy-run` | `10km 50' 145bpm` |
| `valid/02-steady-row` | `12km 1h05'00" 2'05"/500m 20spm Z2` |
| `valid/03-intervals-with-rest` | `8km 40' (4 x 1000m 3'30"/1k / 2' Z1; 2km Z1)` |
| `valid/04-weights` | `(3 x 8 @ 70%1RM / 2'; 3 x 10 @ 40kg / 1'30") 7RPE` |
| `valid/05-environment` | `6km 35' ^>-- =<< ~~ 18°C ##windy, choppy water##` |
| `valid/06-race-with-tags` | `2000m 6'45.3" 32spm 9RPE #race #boat=1x` |
| `valid/07-oar-rigging-and-internal` | `10km 288/88 22spm 65%hrmax 2.1mmol` |
| `invalid/01-duplicate-distance` | `10km 12km` |
| `invalid/02-heart-rate-out-of-range` | `10km 250bpm` |
| `invalid/03-sets-outside-parentheses` | `4 x 1000m` |
| `invalid/04-unknown-token` | `10km 50 minutes` |

For example, `valid/05-environment.json`:

```json
{
  "distance": 6000,
  "time": 2100,
  "wind_direction": "45",
  "wind_speed": 20,
  "current_direction": "=<",
  "current_speed": 4,
  "wave_size": 2,
  "temperature": 18,
  "comment": "windy, choppy water"
}
```

Reproduce them locally:

```sh
npm install
npm run examples            # parse every example and compare it with its .json
npm test                    # check:build + examples
```

To add an example, create `examples/valid/08-my-case.txt` and run
`npm run examples:update`. Then review the generated `.json` before you commit it.
If you change the grammar, run `npm run build`, then `npm run examples` to see which
outputs changed.

## Using Docker

The image contains Node.js, the project dependencies and the global `pegjs` CLI.

```sh
docker build -t simple-training-grammar .

# Run the test suite (default command)
docker run --rm simple-training-grammar

# Parse a description
docker run --rm simple-training-grammar parse "10km 50' 145bpm"
echo "10km 50' 145bpm" | docker run --rm -i simple-training-grammar parse

# Recompile after you edit the grammar on the host; the result lands in ./dist
docker run --rm -v "$PWD/src:/app/src" -v "$PWD/dist:/app/dist" simple-training-grammar build

# Check your local examples against your local grammar and parser
docker run --rm -v "$PWD/src:/app/src" -v "$PWD/dist:/app/dist" \
           -v "$PWD/examples:/app/examples" simple-training-grammar test

# Use the pegjs CLI directly
docker run --rm -v "$PWD:/work" -w /work simple-training-grammar \
           pegjs --format commonjs -o parser.cjs.js src/simple_training_grammar.peg

# Get a shell
docker run --rm -it simple-training-grammar sh
```

The commands the entrypoint understands are `build`, `check`, `parse`, `examples` and
`test`. Any other command, such as `pegjs`, `node` or `sh`, runs unchanged.

On Linux, files written through a bind mount are owned by root. To keep your own
ownership, add `--user "$(id -u):$(id -g)"`.

## Author

Bence Tamas

## License

[MIT](LICENSE) © 2018–2026 Bence Tamas
