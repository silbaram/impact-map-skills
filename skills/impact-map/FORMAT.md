# Impact Map JSON: versions 1 and 2

Version 1 has five required keys: `version` (1), `name` (up to 80
characters), `revision` (full Git commit hash), `nodes`, and `links`.
See `example.json` for shape only: it is synthetic and does not reference a
real repository.

- 1–12 nodes: `id`, `name`, `zone`, `weight`, `note`, `source`.
- 0–30 directed links: `from`, `to`, `note`, `source`. Both endpoints must
  exist. No duplicates or self-links.
- IDs start with a lowercase letter and allow lowercase letters, digits and
  hyphens (up to 36 characters). Node names allow up to 36 characters.
- Zones: `Web`, `Services`, `Data`, `External`. Weight: 1–3.
- Notes and paths are single-line and up to 240 characters. Use evidence like
  `src/orders.ts#L40-L56` or `db/schema.sql`. Paths must resolve to normal
  files in the pinned commit. No raw code, URLs, extra fields or coordinates.
- The browser and the validator share the format check. The local validator
  additionally checks file existence and line bounds against Git. It does not
  prove that the quoted location supports the module or dependency; review
  those judgments before importing.


Optional flow views: add a root views array with 1–6 objects, each containing
id, name and links. A view's links array lists 1–10 existing directed links as
"from:to"; the view cannot invent nodes or edges. First view opens by default.
Without views, the map opens in its existing grouped structure.
View names allow up to 48 characters. View IDs use the same rules as node IDs.
The link list chooses what to display; it is not a runtime trace or a timestamped sequence.

## Project-specific groups (version 2)

See example-v2.json for a synthetic example. Version 2 contains the same fields plus a required groups array. Use 1 to 12 nonempty
groups in display order. A group contains only id (the same ID rules as modules)
and name (up to 32 characters). IDs and names must be unique (names ignore case).
Each node keeps its zone field, now pointing to a declared group ID. For example,
a group {"id":"engine","name":"Game Engine"} is referenced by "zone":"engine".
Each node belongs to one group. Every declared group must contain at least one node.
A ticket never changes these groups, the map should be updated as a separate revision.
Legacy version 1 files keep the original Web/Services/Data/External behavior.

## Review before importing

The file must be UTF-8 and at most 64 KB. For a dependency, `from` is the
module making the evidenced call, read, write, or dispatch; `to` is its
target. Arrow movement in the viewer only reinforces this direction; it
does not represent traffic volume, timing, or ticket severity. The app owns
the layout and visual styling; neither belongs in a map file.
