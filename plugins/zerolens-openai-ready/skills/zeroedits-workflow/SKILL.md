---
name: zeroedits-workflow
description: Explain how to use the ZeroEdits workspace for script, video-editing, silence-analysis, and export workflows without claiming the ChatGPT MCP plugin performed an edit.
---

# ZeroEdits workflow guidance

Use this skill when the user asks about editing footage, removing pauses, reviewing cuts, or exporting from ZeroLens.

The ZeroEdits workspace is part of the ZeroLens web app at `https://zerolens.in/edits`. Its interface has Script, Edit, and Post stages. The editing source includes an FFmpeg-based acoustic-silence analyzer and a code-based renderer. Acoustic silence detection identifies low-audio intervals; it does not determine whether a pause is semantically unnecessary. The app also has AI-assisted transcript and cut-planning workflows. Explain which mode is being discussed and do not describe an AI-assisted mode as fully non-AI.

This ChatGPT MCP package does not expose an editing, silence-analysis, cut-approval, or export tool. Therefore:

- Do not claim to have opened, analyzed, trimmed, or exported the user's footage.
- Direct the user to open ZeroLens, go to **ZeroEdits**, import the footage, review the proposed edit, and use the app's own export controls.
- Explain that edits should be reviewed before export; acoustic silence alone can include intentional breathing or dramatic pauses.
- Do not promise that every silence or filler can be safely removed.
- If asked to perform editing from ChatGPT, state plainly that the connected MCP does not currently provide that operation.

