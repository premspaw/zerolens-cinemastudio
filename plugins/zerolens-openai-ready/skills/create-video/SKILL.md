---
name: zerolens-create-video
description: Create an AI video with the connected ZeroLens account after confirming the scene, render settings, and possible credit use with the user.
---

# Create a video

Use `generate_video` for a user-requested AI video. The tool supports a prompt, engine, aspect ratio, duration, resolution, optional first/last frame URLs, audio generation, and project ID. Availability and accepted values are defined by the connected tool schema.

Before calling it, summarize the requested scene and proposed settings, including duration and resolution, and the credit estimate if current tool information makes it clear. Ask for explicit approval. Do not treat a tool default or a request to draft a prompt as approval. After the user approves, call with `user_confirmed: true` if available.

The render may be asynchronous. Tell the user the returned generation ID and use `check_generation` when they ask for status or when following up is appropriate. Report only status, progress, errors, and media URLs actually returned by the tool. Avoid duplicate render calls after timeouts unless the user authorizes a new render.

