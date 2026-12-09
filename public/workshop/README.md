# Workshop videos

Admins can now upload all four MP4s from the **Admin / Video Library** section at the bottom of `/learn`. That upload uses cloud storage and publishes each video immediately, without redeploying the site. This folder remains a local static-file option.

Put your finished MP4 files in this folder with these exact names:

| Video | File to upload | Public URL |
| --- | --- | --- |
| Your talking head introduction, shown first | `intro.mp4` | `/workshop/intro.mp4` |
| Cinematic story example | `cinematic-story.mp4` | `/workshop/cinematic-story.mp4` |
| Micro drama example | `micro-drama.mp4` | `/workshop/micro-drama.mp4` |
| Final movie example | `movie-moment.mp4` | `/workshop/movie-moment.mp4` |

For example, on your site the first video will be at `https://your-domain.com/workshop/intro.mp4`.

Use H.264 video with AAC audio in an MP4 container for broad browser support. Keep the introduction legible in a tall mobile crop. The page detects each video after upload and shows its player automatically. Uploading files to this folder in the project requires a new build and deployment; for a live site, place them at the same paths on its static host. The public page defers downloading the video until playback.
