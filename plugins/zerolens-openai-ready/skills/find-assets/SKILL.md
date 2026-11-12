---
name: zerolens-find-assets
description: Search and retrieve saved assets and project information belonging to the connected ZeroLens account.
---

# Find ZeroLens assets

Use `search` to look for a saved ZeroLens asset or supported studio knowledge entry. This is not general public-web search. Use `fetch` with an ID returned by search when the user asks for more detail. Use `list_projects` to list the connected user's projects and `get_project` with a returned or user-known project ID to inspect its recent assets. Use `get_usage` for account usage questions.

Keep account data private. Do not query arbitrary user IDs, infer access to another account, or expose unrelated assets. Cite or link only URLs returned by ZeroLens tools. If no result is returned, say that no matching result was found in the connected account.

