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
  'video/quicktime': { ext: 'mov', maxBytes: MAX_VIDEO_BYTES, kind: 'video' },
  'video/webm': { ext: 'webm', maxBytes: MAX_VIDEO_BYTES, kind: 'video' },
  'audio/wav': { ext: 'wav', maxBytes: MAX_AUDIO_BYTES, kind: 'audio' },
  'audio/mpeg': { ext: 'mp3', maxBytes: MAX_AUDIO_BYTES, kind: 'audio' }
};

/**
 * Extracts a usable URL or data URI from a string or a ChatGPT openai/fileParams object
 * ({ download_url, file_id }).
 */
export function extractFileParamUrl(value) {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'object') {
    const candidate = value.download_url || value.url || value.uri || '';
    return typeof candidate === 'string' ? candidate.trim() : '';
  }
  return '';
}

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
    },
    {
      name: 'upload_media_base64',
      description:
        'Directly uploads an image, audio, or short video clip (base64 or data URI) to ZeroLens cloud storage and returns a public media_url. Use this in Claude / ChatGPT / MCP clients that do not have curl/shell access to PUT files to create_upload_url. Free (0 credits).',
      inputSchema: {
        type: 'object',
        properties: {
          filename: {
            type: 'string',
            description: 'Original filename (e.g. "product.png", "person.jpg", "voice.wav").'
          },
          content_type: {
            type: 'string',
            enum: Object.keys(ALLOWED_UPLOAD_TYPES),
            description: 'MIME type of the file.'
          },
          base64_data: {
            type: 'string',
            description: 'Raw base64 string or full data:<mime>;base64,... URI of the file.'
          }
        },
        required: ['filename', 'content_type', 'base64_data']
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

export async function executeUploadMediaBase64(args, user, deps = {}) {
  if (!user?.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const rawFilename = String(args?.filename || '').trim() || 'upload.bin';
  let contentType = String(args?.content_type || '').trim().toLowerCase();
  let rawB64 = String(args?.base64_data || '').trim();
  const dataUriMatch = rawB64.match(/^data:([^;]+);base64,(.+)$/i);
  if (dataUriMatch) {
    if (!contentType) contentType = dataUriMatch[1].trim().toLowerCase();
    rawB64 = dataUriMatch[2].trim();
  }

  const spec = ALLOWED_UPLOAD_TYPES[contentType];
  if (!spec) {
    throw new Error(
      `Unsupported content_type "${contentType}". Allowed: ${Object.keys(ALLOWED_UPLOAD_TYPES).join(', ')}.`
    );
  }
  if (!rawB64) {
    throw new Error('Missing or empty base64_data parameter.');
  }

  const buf = Buffer.from(rawB64, 'base64');
  if (!buf.length) {
    throw new Error('Invalid base64_data: decoded buffer is empty.');
  }
  if (buf.length > spec.maxBytes) {
    const maxMb = Math.round(spec.maxBytes / (1024 * 1024));
    throw new Error(`Decoded file (${buf.length} bytes) exceeds the ${maxMb} MB limit for ${spec.kind}.`);
  }

  const safeUserId = String(user.id).replace(/[^a-zA-Z0-9_-]/g, '');
  const key = `users/${safeUserId}/uploads/${randomUUID()}.${spec.ext}`;
  const createUrl = deps.createPublicR2UploadUrl || createPublicR2UploadUrl;

  const presigned = await createUrl({
    key,
    contentType,
    contentLength: buf.length,
    expiresIn: UPLOAD_EXPIRES_SECONDS
  });
  if (!presigned?.uploadUrl || !presigned?.publicUrl) {
    throw new Error('Cloud storage (R2) is not configured for uploads on this server.');
  }

  const putHeaders = presigned.headers || {
    'Content-Type': contentType,
    'Content-Length': String(buf.length)
  };
  const putResp = await fetch(presigned.uploadUrl, {
    method: 'PUT',
    headers: putHeaders,
    body: buf
  });
  if (!putResp.ok) {
    throw new Error(`Upload to cloud storage failed (${putResp.status}).`);
  }

  return {
    media_url: presigned.publicUrl,
    filename: rawFilename,
    content_type: contentType,
    size_bytes: buf.length,
    instructions: 'Pass this media_url directly to generate_image (reference_image_url / reference_image_urls) or generate_video (first_frame_url / reference_image_urls / reference_audio_urls).'
  };
}
