# Contribute to the "Quick start" page

The page asks some questions. Then it shows the commands and the MCP config for the answers, in order.
All questions, agents, companion servers and commands are in JSON files in `data/`. To change the page, you change these files. You do not change JavaScript.

| File | What it holds |
| --- | --- |
| `data/agents.json` | One entry for each AI agent: its setup and check blocks |
| `data/companions.json` | Other MCP servers that users can set up next to mcpify (not through it) |
| `data/questions.json` | The questions, in order |
| `data/paths.json` | The commands for each result path, the main server and the word sets |
| `data/*.schema.json` | The rules of each file. Your editor uses them for autocomplete and errors. |
| `engine/` | The small JavaScript engine that reads the files. Change it only for a new kind of rule. |

The engine is the one of the llmify page, with a few general additions (see the end of this file).
Only `engine/derived.js` is special to mcpify.

## Templates

A text can contain names in braces. The engine puts in the value.

- An answer: `{pkg}`, `{project}`, `{packages}`, `{root}`, `{docs}`.
- A derived value (see `engine/derived.js`): `{dist}`, `{projectName}`, `{firstPackage}`, `{server}`, `{serverNames}`, `{agentNames}`, `{companionNames}`, `{companionNotes}`.
- A constant from `vars` in `paths.json`: `{mcpify}`, `{mcpifyPin}`.
- The plain words of a word set of `paths.json`: `{words.target}`.
- In a block with `forEach: "server"`: `{serverName}`, `{serverCommand}`, `{serverArgs}` (a list).
- A filter after a bar: `{dist|quote}` (a shell word), `{serverArgs|shell}` (shell words with spaces between), `{serverArgs|json}` (a one-line JSON list, also valid TOML), `{serverName|json}` (a JSON string).

## Conditions

A `when` object shows a step, a path, a block or a command word only when the answers match. All keys must match.

- `{"role": "library"}`: the answer is this value.
- `{"role": ["library", "app"]}`: the answer is one of these values.
- `{"docs": true}`: the answer is filled. `false`: the answer is empty.
- `{"agents": "claude"}`: for a list answer, the list has this value.
- `{"any": [{...}, {...}]}`: one of the conditions matches. `{"not": {...}}`: the condition does not match.

## Add an agent

1. Open `data/agents.json` and copy an entry.
2. Change `id` and `name`.
3. In `blocks`, give the block (or a list of blocks) of each slot. The slots today are `setup` and `check`. A block has the format of `paths.json`; its title defaults to the agent name.
4. For the setup, use `"forEach": "server"`, so that the block shows mcpify and each chosen companion server:
   - terminal lines: `"code": "<cli> mcp add {serverName} -- {serverCommand} {serverArgs|shell}"`;
   - one JSON document: `"wrap"` with the document and `{items}`, `"code"` with one entry, `"join": ",\n"`;
   - TOML: `"code"` with one table, `"join": "\n\n"`.
5. Give a `label` for the code box: `Terminal`, or the file, for example `Add to .cursor/mcp.json`.
6. Run the test (see below). It checks that each setup holds exactly the planned servers, that JSON parses and that TOML is well formed.

## Add a companion server

1. Open `data/companions.json` and add an entry: `id`, `name`, a one-line `description`, the official `link`, the `serverName`, the `command`, the `args` and optional `notes`.
2. That is all. The page shows it in the question "Add other MCP servers?", and each agent setup gets it as its own server entry.

Add only servers with an official page. Do not add a server for a library: mcpify serves any installed library with `--package`.

## Add a question

1. Open `data/questions.json` and add a step in the correct position. Give an `id`, a `kind`, a `question` and a `summary`. Add a `when` condition if the step is only for some answers.
2. Kinds:
   - `choice`: one of the `options`. The answer is the option value, under the step id.
   - `pick`: tick boxes for the items of a data list (`"from": "agents"` or `"companions"`). `"checked": "all"` ticks all at the start. `"optional": true` lets the user go on with none. The answer is the list of ids, under the step id.
   - `fields`: text boxes. Give each a `key`, a `label` and a default `value`. To check the value, give a `check` (`package`, `packages`, `repo`, `folder` or `url`) and an `error` text. Give an `example` so that the test also tries a second value.
3. Use the answer in `paths.json` as `{key}`, or in a `when` condition.

## Add a path

1. Open `data/paths.json` and add an entry under `paths` with a `when` condition. The first path that matches gives the result.
2. Add `groups`. Each group has a `heading`, an optional `intro` and `blocks`.
3. A block has a `title` and a `note`, a `code`, or a `command`:
   - `code`: a text, or a list of lines.
   - `command`: a list of words. A long command goes on more lines. A word is a template, `{"quote": "..."}`, `{"flag": "--name", "value": "{answer}"}` (left out when empty), `{"flag": "--package", "list": "{packages}"}` (the flag once per comma item) or `{"use": "target"}`. An object word can have a `when`.
4. To add a slot of the chosen agents, use `{"insert": "agentBlock", "slot": "setup"}`.

## Change the "What next" list

The result screen ends with a "What next" list. It comes from `next` in `data/paths.json`.

- An item has a `title` and a `text`, and an optional `href` and `link` (the link text).
- Add a `when` condition to show an item only for some answers.
- Templates such as `{pkg}` work in each text.
- Each path must show 3 or more items. The test checks this.

## Test

```sh
npm install
npm test
```

The tests in `test/landing/`:

- `flow-data.test.ts` checks each data file against its schema, each template name and filter, and the links between the files.
- `flow-paths.test.ts` walks every path through the questions (each agent set, with and without companions) and checks each result.
- `flow-commands.test.ts` runs the mcpify commands with the built CLI: `inspect` in a fixture app, the server arguments of the setup with `inspect` (serve would start a server), a compare with `mcpify config`, and on the library path `init` (with and without `--dry-run`), `build:mcp` and `inspect --dist` in a fixture repo.

To see the page, serve the `landing/` folder, then open `/start/`:

```sh
python3 -m http.server --directory landing 8000
```

## Changes to the llmify engine

- `pick` steps replace `agents` steps: tick boxes for any data list (`from`, `checked`, `optional`).
- Data lists: `agents.json` and `companions.json` (`ITEM_LISTS` in `engine/items.js`).
- Agent blocks by slot (`blocks` in `agents.json`, `{"insert": "agentBlock", "slot": ...}`) replace `install` by source kind.
- `forEach` takes a list of `LISTS` in `engine/derived.js`, with `join` and `wrap`.
- Command words: `list` (a flag per comma item) and `when`. `{words.<set>}` gives the plain words of a set.
- Filters `shell` and `json`, and the check `packages`.
