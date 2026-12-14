---
name: complete-issue-resolution-no-ide-agent
description: Enforce end-to-end resolution of every reported issue and every sub-item without skipping, summarizing away, or moving to another point until every sub-item is completed and verified using SQL, shell commands, or direct file edits.
---

# Complete Issue Resolution Standard (No IDE Agent)

1. **Zero-Skip Policy:** Whenever an issue or audit item is raised, list and track **every single sub-item** explicitly. Never skip, gloss over, or close an item while any sub-item remains unresolved.
2. **Sequential Closure:** Resolve sub-items one by one until 100% of the active issue (data fixes, schema constraints/triggers, missing scripts/audio metadata, code/UI fixes, and verification queries) is complete and verified.
3. **Direct Execution Without IDE Agent Credits:** Deliver ready-to-run `SQL` queries/updates, `PowerShell` commands, or exact file edits directly without relying on IDE AI credits.
4. **Explicit Progress & Remaining Sub-Items:** At the end of each response, state clearly:
   - What sub-items of the current issue are completed and verified.
   - What exact sub-items of the current issue remain open and will be tackled next.
5. **No Premature Transition:** Never move to a new issue or mark the current issue finished until all its sub-items are resolved and verified.
