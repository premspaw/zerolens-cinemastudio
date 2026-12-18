---
name: zeroedits-workflow
description: Help users choose editing shortcuts, split or trim clips, mix music, transcribe speech and animate text or voiceovers with ZeroLens.
---

# Editing with ZeroLens

Answer in everyday language. Choose the tools internally. When asked to show editing options, call `show_edit_menu` if available. Otherwise list a few examples in chat. The slash search belongs to the ZeroLens panel. A user can also describe the edit in the conversation.

- Use the selected clip from this chat or a confirmed project asset. If needed, ask the user to upload a shareable file at https://zerolens.in/mcp-connection and copy the prepared message with its links. Anyone with a media link can open it.
- Inspect the duration with `ffmpeg_probe_video`. Combine trim, crop, speed, zoom and music changes in one `ffmpeg_edit_video` call where possible. For two separate clips, confirm the split time and the total cost of two trims, then export each range separately.
- For animation templates use `show_edit_menu` with section `animations`. Use `list_templates` with category `featured` to find editor styles and look up the chosen style by ID.
- For an editor draft call `prepare_animation` with the selected template, aspect ratio, `duration_sec` and a short animation brief including the timing and text. Return the exact draft link. Anyone with it can read the brief, so omit private data and media URLs. Opening the link does not spend credits or generate a video.
- For a finished video in chat use the style direction and motion guide to compose an animation, then call `render_motion_video` after approval. For narrated animation use the original audio and time each phrase to the transcript from `transcribe_audio`. Offer a draft link for the actual Generate Motion template.
- Explain the plan and total credit cost. Wait for explicit approval before any paid action. Selecting an example does not authorize a purchase or render.
- Follow each approved job with `check_generation` and share its download link only on success. Report any partial failure separately. A status request never starts another edit.
- The ZeroEdits timeline remains separate. For timeline-only actions such as automatic pause removal, direct the user to https://zerolens.in/edits. Check that the connected tools support a requested action before promising it.

