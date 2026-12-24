---
name: og
description: Prepare and validate the Nascente link preview and game banner.
---

## Brand-asset pass: share images

Keep the existing game identity in `src/lib/og/site.json`. Reuse the approved art when updating a card. Use [the publishing steps](references/publish.md) to stage complete files and publish them in order.

For asynchronous brand work, do not call the task tools. In particular, no `wait_tasks` or `get_task_output` on the brand task. A task still preparing the files refreshes `/workspace/.grok/og-pending`. The marker is stale after 10 minutes. Remove your own marker on completion, including failure.

## Verification

Run the check from the project root after publishing the assets.

```sh
node scripts/brand-check.mjs --game
```

Inspect the resulting title, image, dimensions and public paths. If an asset is unavailable, keep any valid existing card and report the missing file. Do not commit staging files or local markers.
