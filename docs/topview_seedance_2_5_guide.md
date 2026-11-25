# ByteDance Seedance 2.5 API & Pricing Guide (Topview)

> **Provider**: Topview AI Platform (`https://platform-backend.topview.ai`)  
> **Model**: `bytedance/seedance-2.5` (`text-to-video`, `image-to-video`, `omni-reference-to-video` / Multi-Ref)  
> **Auth**: Bearer Token via `TOPVIEW_API_PLATFORM_KEY` (server-side environment variable)  
> **Reference Docs**:
> - Model Docs: https://platform.topview.ai/docs/models/bytedance/seedance-2.5
> - Text-to-Video LLM Spec: https://platform.topview.ai/llms/models/bytedance/seedance-2.5/text-to-video.txt
> - Omni-Reference-to-Video LLM Spec: https://platform.topview.ai/llms/models/bytedance/seedance-2.5/omni-reference-to-video.txt

---

## 1. Pricing & Billing Summary

Topview uses **the same per-second rate across all 3 modes** (*Text to Video*, *Image to Video*, and *Omni Reference to Video*), billed on actual `completion_tokens` (catalog rate: **$8.56 USD / million completion tokens**; e.g. estimated 720p 16:9 24fps display price **$0.1849 / sec**).

> Exchange baseline below: **1 USD = ₹96 INR** (`1 Short ⚡ = ₹1 INR`).

| Resolution | Reference Video | Topview Price (USD/s) | Topview (INR/s @ ₹96) | +15% Retail (Shorts/s) | Discount | Official Price (USD/s) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **480p** | No | **$0.0770 / s** | ₹7.39 / s | **9 ⚡/s** | 25% off | $0.1027 / s |
| **480p** | Yes | **$0.0461 / s** | ₹4.43 / s | **6 ⚡/s** | 25% off | $0.0614 / s |
| **720p** | No | **$0.1733 / s** | ₹16.64 / s | **20 ⚡/s** | 25% off | $0.2311 / s |
| **720p** | Yes | **$0.1037 / s** | ₹9.96 / s | **12 ⚡/s** | 25% off | $0.1382 / s |
| **1080p** | No | **$0.4265 / s** | ₹40.94 / s | **48 ⚡/s** | 25% off | $0.5686 / s |
| **1080p** | Yes | **$0.2552 / s** | ₹24.50 / s | **29 ⚡/s** | 25% off | $0.3402 / s |
| **4K** | No | **$0.7090 / s** | ₹68.06 / s | **79 ⚡/s** | 20% off | $0.8862 / s |
| **4K** | Yes | **$0.4345 / s** | ₹41.71 / s | **48 ⚡/s** | 20% off | $0.5432 / s |

### Billing & Settlement Rules
- Submission **reserves** funds (`data.billing_state = "RESERVED"`). Reservations can be higher than final cost (especially when `duration = -1` auto-duration is used, which reserves conservatively up to 30s).
- Completion settles actual token usage (`data.billing_state = "CAPTURED"`). Always read **`data.charged_usd`** (exact decimal string) for the final cost.
- Confirmed failure returns the full hold (`data.billing_state = "RELEASED"`).
- `status === "payment_required"` means settlement needs more balance (`amount_due_usd`, `additional_charge_usd`, `shortfall_usd`); top up the workspace and settlement retries automatically without resubmitting.

---

## 2. Authentication & Endpoints

### Required Environment Variable
```bash
TOPVIEW_API_PLATFORM_KEY=your_topview_platform_api_key
```
Required key permissions: `models:generate` and `requests:read`.

### Headers
```http
Authorization: Bearer <TOPVIEW_API_PLATFORM_KEY>
Content-Type: application/json
Idempotency-Key: <unique-uuid-per-task>
```

### Prediction Endpoints
| Mode | Endpoint (`POST`) |
| :--- | :--- |
| **Text-to-Video** | `https://platform-backend.topview.ai/api/v1/models/bytedance/seedance-2.5/text-to-video/predictions` |
| **Image-to-Video** | `https://platform-backend.topview.ai/api/v1/models/bytedance/seedance-2.5/image-to-video/predictions` |
| **Omni Reference to Video** *(Video Edit / Multi-Ref)* | `https://platform-backend.topview.ai/api/v1/models/bytedance/seedance-2.5/omni-reference-to-video/predictions` |
| **Poll Status** (`GET`) | `https://platform-backend.topview.ai/api/v1/predictions/{id}` |

> **Omni Reference to Video Requirements**: Requires `prompt` (`content[].text`) and at least 1 `reference_video` (`content[].type = "video_url"`, `role = "reference_video"`, `1–10` videos). Also accepts up to `30` `reference_image`s and up to `10` `reference_audio`s. Used for both multi-reference generation and video editing/transformation.

### Seedance 2.0 Fast (`bytedance/seedance-2.0-fast`)
- **Endpoints**: `https://platform-backend.topview.ai/api/v1/models/bytedance/seedance-2.0-fast/{text-to-video|image-to-video|omni-reference-to-video}/predictions`
- **Catalog rate**: `$4.76 USD / million completion tokens` (estimated 720p 16:9 24fps display price: **$0.1028 / sec**).
- **Limits**: `resolution`: `"480p"` | `"720p"` only; `duration`: `4–15` seconds (or `-1`).

> **Important**: The API path selects the model and mode — do **not** pass a `model` field in the JSON body (`additionalProperties: false`).  
> **Key affinity**: You must poll `GET /api/v1/predictions/{id}` with the **same API key** that created the task.

---

## 3. Request Schema

### Top-Level Fields
| Field | Required | Type | Default | Options / Notes |
| :--- | :---: | :--- | :---: | :--- |
| `content` | **Yes** | `object[]` | — | Multimodal content array (`minItems: 1`) |
| `duration` | No | `integer` | `5` | `4–30` seconds, or `-1` for automatic duration |
| `resolution` | No | `string` | `"720p"` | `"480p"`, `"720p"`, `"1080p"`, `"4k"` (`"4k"` requires `draft_task`; `"480p"` for draft) |
| `ratio` | No | `string` | `"adaptive"` | `"adaptive"`, `"16:9"`, `"9:16"`, `"1:1"`, `"4:3"`, `"3:4"`, `"21:9"` (I2V schema defaults to `"adaptive"`) |
| `generate_audio` | No | `boolean` | — | `true` / `false` (Playground form defaults to `true`) |
| `seed` | No | `integer` | — | Random seed |
| `watermark` | No | `boolean` | — | Add watermark (`true` / `false`) |
| `return_last_frame` | No | `boolean` | — | Return `data.last_frame_url` after settlement |
| `camera_fixed` | No | `boolean` | — | Lock camera (`true` / `false`) |
| `draft` | No | `boolean` | — | Set `true` with `resolution: "480p"` to create a draft |
| `omni_reference_task_type` | No | `string` | — | Reference-generation task type |
| `service_tier` | No | `string` | — | Requested processing tier |
| `execution_expires_after` | No | `integer` | — | Task execution expiry setting |
| `priority` | No | `integer` | — | Task processing priority |
| `output_format` | No | `string` | — | Output file format |
| `frames` | No | `integer` | — | Requested number of video frames |
| `tools` | No | `object[]` | — | Model tool configuration |
| `safety_identifier` | No | `string` | — | Caller-provided safety identifier |

### Multimodal `content[]` Items
| `type` | Payload Field | `role` Examples | Constraints |
| :--- | :--- | :--- | :--- |
| `"text"` | `text: "..."` | — | Prompt (`1–10000` chars) |
| `"image_url"` | `image_url: { url }` | `"first_frame"`, `"last_frame"`, `"reference_image"` | PNG/JPEG/WebP only; ≤ 20 MiB; ≤ 40 MP; 300–6000 px/side; aspect 0.4–2.5 |
| `"video_url"` | `video_url: { url }` | `"reference_video"` | Public media URL |
| `"audio_url"` | `audio_url: { url }` | `"reference_audio"` | Public media URL |
| `"draft_task"` | `draft_task: { id }` | — | Succeeded `480p` draft prediction ID from the same workspace/model |

---

## 4. Draft → Finalize Workflow (480p → 1080p / 4K)

1. Submit a draft with `draft: true` and `resolution: "480p"`.
2. Wait until `status === "completed"` and grab `data.id` (`DRAFT_PREDICTION_ID`).
3. Submit to the **same** model endpoint with `draft_task` and `resolution: "1080p"` or `"4k"`:
```json
{
  "content": [
    {
      "type": "draft_task",
      "draft_task": { "id": "DRAFT_PREDICTION_ID" }
    }
  ],
  "resolution": "4k"
}
```
The final video inherits the prompt, references, aspect ratio, and duration, and is billed as a new task at the selected resolution.

---

## 5. Output Schema & Polling Rules

### Polling Response (`data`)
| Field | Type | Description |
| :--- | :--- | :--- |
| `data.id` | `string` | Platform task ID (persist immediately before polling) |
| `data.status` | `string` | `"created"` \| `"processing"` \| `"payment_required"` \| `"completed"` \| `"failed"` |
| `data.outputs` | `string[]` | HTTPS result URLs (empty until `completed`) |
| `data.charged_usd` | `string` | Actual USD cost (exact decimal string) |
| `data.billing_state` | `string` | `"RESERVED"` \| `"CAPTURED"` \| `"RELEASED"` |
| `data.error` | `string` | Error or payment-required message (`""` when none) |
| `data.urls.get` | `string` | Authenticated polling URL |
| `data.last_frame_url` | `string` | Optional last-frame URL when `return_last_frame: true` |

### Retention & Reliability Rules
- **Idempotency**: Always send a unique `Idempotency-Key` per task. If a `POST` times out or returns `5xx`, retry with the **exact same `Idempotency-Key` and request body** — never generate a new key for a retry.
- **Polling**: Poll every **2–5 seconds** with backoff up to 15s; handle `429` and `5xx` with exponential backoff + `Retry-After`. Do **not** retry `400`, `401`, `403`, or `404`.
- **File Retention**: Generated files and uploaded/imported assets are retained for **60 days**; signed URLs expire sooner (~1 hour), so download/persist outputs promptly to R2/GCS.

---

## 6. Reference Snippets

### cURL (Image-to-Video)
```bash
: "${TOPVIEW_API_PLATFORM_KEY:?Set TOPVIEW_API_PLATFORM_KEY first}"
export REQUEST_KEY="${REQUEST_KEY:-$(uuidgen)}"

curl --fail-with-body 'https://platform-backend.topview.ai/api/v1/models/bytedance/seedance-2.5/image-to-video/predictions' \
  -H "Authorization: Bearer $TOPVIEW_API_PLATFORM_KEY" \
  -H "Idempotency-Key: $REQUEST_KEY" \
  -H 'Content-Type: application/json' \
  --data '{
    "content": [
      { "type": "text", "text": "A blue paper boat floating on a calm pond" },
      { "type": "image_url", "role": "first_frame", "image_url": { "url": "https://example.com/reference.png" } }
    ],
    "duration": 5,
    "resolution": "720p",
    "ratio": "adaptive"
  }'

# Poll
curl --fail-with-body 'https://platform-backend.topview.ai/api/v1/predictions/REQUEST_ID' \
  -H "Authorization: Bearer $TOPVIEW_API_PLATFORM_KEY"
```

### Node.js (ESM) Helper Pattern
```javascript
import { randomUUID } from 'node:crypto';

const TOPVIEW_BASE = 'https://platform-backend.topview.ai/api/v1';

export async function submitTopviewSeedance25({ mode = 'image-to-video', payload, idempotencyKey = randomUUID() }) {
  const apiKey = process.env.TOPVIEW_API_PLATFORM_KEY;
  if (!apiKey) throw new Error('TOPVIEW_API_PLATFORM_KEY is not set');

  const endpoint = `${TOPVIEW_BASE}/models/bytedance/seedance-2.5/${mode}/predictions`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(120_000),
  });

  if (!res.ok) throw new Error(`Topview submit HTTP ${res.status}`);
  const body = await res.json();
  if (body.code !== 200) throw new Error(JSON.stringify(body));
  return { taskId: body.data.id, idempotencyKey };
}

export async function pollTopviewPrediction(taskId, { timeoutMs = 1_800_000 } = {}) {
  const apiKey = process.env.TOPVIEW_API_PLATFORM_KEY;
  const deadline = Date.now() + timeoutMs;
  let interval = 3000;
  let failures = 0;

  while (Date.now() < deadline) {
    let res;
    try {
      res = await fetch(`${TOPVIEW_BASE}/predictions/${encodeURIComponent(taskId)}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(60_000),
      });
    } catch { /* transient network error */ }

    if (!res || res.status === 429 || res.status >= 500) {
      if (++failures > 8) throw new Error(`Topview polling failed for ${taskId}`);
      const retryAfter = res?.headers.get('Retry-After');
      const delay = retryAfter && /^\d+$/.test(retryAfter)
        ? Number(retryAfter) * 1000
        : Math.min(60_000, 1000 * 2 ** failures);
      await new Promise(r => setTimeout(r, delay));
      continue;
    }

    if (!res.ok) throw new Error(`Topview poll HTTP ${res.status} for ${taskId}`);
    const body = await res.json();
    if (body.code !== 200) throw new Error(JSON.stringify(body));

    failures = 0;
    const task = body.data;
    if (task.status === 'completed') return task;
    if (task.status === 'payment_required') throw new Error(`Topview payment_required: ${JSON.stringify(task)}`);
    if (task.status === 'failed') throw new Error(`Topview failed: ${task.error || JSON.stringify(task)}`);

    await new Promise(r => setTimeout(r, interval));
    interval = Math.min(15_000, interval * 1.25);
  }
  throw new Error(`Topview polling timed out for ${taskId}`);
}
```

---

## 7. Error Codes

| HTTP | Meaning | Action |
| :---: | :--- | :--- |
| `400` | Invalid or unsupported parameters | Check schema (`additionalProperties: false`) — no charge |
| `401` | Missing or invalid credentials | Verify `TOPVIEW_API_PLATFORM_KEY` |
| `403` | Missing `models:generate` / `requests:read` permission or model access | Check key permissions in Topview |
| `404` | Task/resource not found or created by a different API key | Query with the original creating key |
| `409` | Idempotency or version conflict | Check original request & `Idempotency-Key` |
| `429` | Rate/concurrency limit reached | Wait and retry with backoff |
| `5xx` | Temporary server error | Retry `POST` with the **same** `Idempotency-Key` & body, or poll `GET` |

