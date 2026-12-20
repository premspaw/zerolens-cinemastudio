import { randomUUID } from 'node:crypto';
import { createPublicR2UploadUrl } from '../../../services/storageService.js';

const UPLOAD_EXPIRES_SECONDS = 600; // 10 minutes
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
const MAX_AUDIO_BYTES = 50 * 1024 * 1024;

export const ALLOWED_UPLOAD_TYPES = {
  'image/jpeg': { ext: 'jpg', maxBytes: MAX_IMAGE_BYTES, kind: 'image' },
  'image/png': { ext: 'png', maxBytes: MAX_IMAGE_BYTES, kind: 'image' },
  'image/webp': { ext: 'webp', maxBytes: MAX_IMAGE_BYTES, kind: 'image' },
  'video/mp4': { ext: 'mp4', maxBytes: MAX_VIDEO_BYTES, kind: 'video' },
  'audio/wav': { ext: 'wav', maxBytes: MAX_AUDIO_BYTES, kind: 'audio' },
  'audio/mpeg': { ext: 'mp3', maxBytes: MAX_AUDIO_BYTES, kind: 'audio' }
};

export function getUploadToolDefinitions() {
  return [
    {
      name: 'create_upload_url',
      description:
        'Call this first when the user attached a file in chat. Then PUT the file to upload_url (curl --upload-file), then pass media_url to any other tool. Free (0 credits). Supports JPEG/PNG/WEBP (up to 25 MB), MP4 video (up to 200 MB), and WAV/MP3 audio (up to 50 MB).',
      inputSchema: {
        type: 'object',
        properties: {
          filename: {
            type: 'string',
            description: 'Original filename of the attached file (e.g. "photo.png", "clip.mp4", "voice.wav").'
          },
          content_type: {
            type: 'string',
            enum: Object.keys(ALLOWED_UPLOAD_TYPES),
            description: 'MIME content type: image/jpeg, image/png, image/webp, video/mp4, audio/wav, or audio/mpeg.'
          },
          size_bytes: {
            type: 'number',
            description: 'Exact file size in bytes (max 25 MB for images, 200 MB for video, 50 MB for audio). Used to lock Content-Length on the presigned PUT URL.'
          }
        },
        required: ['filename', 'content_type', 'size_bytes']
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false
      },
      provided_tool_annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false
      }
    }
  ];
}

export async function executeCreateUploadUrl(args, user, deps = {}) {
  if (!user?.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const rawFilename = String(args?.filename || '').trim();
  if (!rawFilename) {
    throw new Error('Missing or empty filename parameter.');
  }

  const contentType = String(args?.content_type || '').trim().toLowerCase();
  const spec = ALLOWED_UPLOAD_TYPES[contentType];
  if (!spec) {
    throw new Error(
      `Unsupported content_type "${contentType}". Allowed: ${Object.keys(ALLOWED_UPLOAD_TYPES).join(', ')}.`
    );
  }

  const sizeBytes = Number(args?.size_bytes);
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    throw new Error('size_bytes must be a positive number representing the exact file size in bytes.');
  }
  if (sizeBytes > spec.maxBytes) {
    const maxMb = Math.round(spec.maxBytes / (1024 * 1024));
    throw new Error(
      `File size (${sizeBytes} bytes) exceeds the ${maxMb} MB limit for ${spec.kind} uploads (${contentType}).`
    );
  }

  const safeUserId = String(user.id).replace(/[^a-zA-Z0-9_-]/g, '');
  const key = `users/${safeUserId}/uploads/${randomUUID()}.${spec.ext}`;
  const createUrl = deps.createPublicR2UploadUrl || createPublicR2UploadUrl;

  const presigned = await createUrl({
    key,
    contentType,
    contentLength: Math.floor(sizeBytes),
    expiresIn: UPLOAD_EXPIRES_SECONDS
  });
  if (!presigned?.uploadUrl || !presigned?.publicUrl) {
    throw new Error('Cloud storage (R2) is not configured for presigned uploads on this server.');
  }

  const headers = presigned.headers || {
    'Content-Type': contentType,
    'Content-Length': String(Math.floor(sizeBytes))
  };
  const headerFlags = Object.entries(headers)
    .map(([k, v]) => `-H "${k}: ${v}"`)
    .join(' ');

  return {
    upload_url: presigned.uploadUrl,
    media_url: presigned.publicUrl,
    method: 'PUT',
    headers,
    expires_in: presigned.expiresIn || UPLOAD_EXPIRES_SECONDS,
    curl_example: `curl -X PUT --upload-file "${rawFilename.replace(/"/g, '')}" "${presigned.uploadUrl}" ${headerFlags}`,
    instructions:
      'PUT the raw file bytes to upload_url with the exact headers returned above (within 10 minutes), then pass media_url to generate_image, generate_video, edit_video, stitch_movie_clips, or any other tool.'
  };
}
