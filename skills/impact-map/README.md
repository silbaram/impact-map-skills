# Impact Map generation skill

See the [installation and usage guide](https://github.com/silbaram/impact-map-skills#readme) and the bundled [map format](FORMAT.md). The fictional examples illustrate the JSON format only.

The agent can validate a generated map with Node.js 24 and Git:

`node "/path/to/installed/impact-map/validate-map.mjs" "/path/to/impact-map.json" "/path/to/repository"`

Review the map before sharing. The skill does not deploy to Jira.