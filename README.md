# Impact Map Skills

Generate an evidence-backed architecture map from a local Git checkout for import into Impact Map. This repository contains the map-generation skill, not the Jira app.

## 1. Install in your project

Open a terminal in the local Git checkout **you want to map**. If you only have a GitHub URL, clone that repository and open the cloned folder first. A URL or downloaded ZIP alone is not enough to check evidence against a commit. You need Git and Node.js 24. Run the command for your agent:

| Agent | macOS / Linux |
| --- | --- |
| Codex | `npx skills add silbaram/impact-map-skills --skill impact-map -a codex` |
| Claude Code | `npx skills add silbaram/impact-map-skills --skill impact-map -a claude-code` |

In Windows PowerShell, use `npx.cmd` instead of `npx`. No ZIP or manual path setup is needed.

## 2. Ask your agent to make a map

Open the same project in your coding agent. Start a new session if the skill is not listed. Then ask:

> Use the impact-map skill to map this project's current Git commit. Review each workflow against the code from trigger to actual result, validate the JSON, and tell me the file path. Do not edit source code, commit, or upload anything.

## 3. Open the generated map

In Impact Map, choose **Import map**, pick the generated JSON, and review the preview before applying it. The skill does not install or deploy the Jira app.

See the [map format](skills/impact-map/FORMAT.md). The bundled JSON examples are fictional and illustrate the format; their evidence paths do not belong to a real checkout. The validator reads a local commit and checks schema, file paths, and line ranges, not whether the cited code proves a claim.

Only analyze repositories you are authorized to use with your coding agent. The validator runs locally; the agent may send code context to its configured model provider. Review map contents before sharing, since module names and file paths can reveal internal details.