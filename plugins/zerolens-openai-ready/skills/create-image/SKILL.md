---
name: zerolens-create-image
description: Create an AI image with the connected ZeroLens account after confirming the image brief, options, and possible credit use with the user.
---

# Create an image

Use `generate_image` for a user-requested AI image. The tool supports a prompt, aspect ratio, style, model, optional public reference image URL or visual context, image count, and project ID.

Before calling it, summarize the proposed image, selected model and format, number of images, and credit estimate if the tool's current pricing information makes it clear. Ask the user to approve the render. Do not infer approval from a request to prepare a prompt or from a tool default. After explicit approval, call the tool with `user_confirmed: true` if that field is available.

Report the actual tool result and returned image links. Do not claim image generation succeeded until a completed result is returned. Do not invent model capabilities, costs, quality guarantees, or output URLs.

