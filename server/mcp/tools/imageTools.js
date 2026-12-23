import { randomUUID } from 'node:crypto';
import { renderWidgetHtml } from '../ui/widgetRenderer.js';
import { extractFileParamUrl } from './uploadTools.js';

const UGC_IPHONE_IMAGE_SKILL =
  'SUBJECT FACING: The person looks straight and directly into the camera lens, full-frontal face, engaging eye contact. ' +
  'ANATOMICAL PROPORTIONS & FRAMING: Perfectly realistic, natural human anatomy and standard head-to-shoulder proportions, upper-body framing, zero wide-angle distortion. ' +
  'SKIN REALISM: Ultra-realistic human skin with visible pores, natural texture, subtle imperfections, no airbrushed or plastic skin, no beauty filter. ' +
  'Shot on iPhone, natural ambient light, imperfect raw quality, genuine UGC creator look, no studio polish.';

export function getImageToolDefinitions() {
  return [
    {
      name: 'generate_image',
      description: 'Generates an AI image in the user\'s ZeroLens account and returns the image URL. This consumes Shorts credits from the user\'s balance, so confirm the prompt, model, aspect ratio and credit cost with the user before calling, and set user_confirmed to true once they agree. Optionally accepts a public reference image URL. Default model: "gemini-nano-banana-3" (1.5 credits — recommended for AI Studio & UGC). Other costs: "nano-banana-2-lite" 0.5 credits, "nano-banana-2" 1 credit, "gpt-image-2.6-flare" 1.5 credits, "gpt-image-2.6-sunburst" 2.5 credits, "nano-banana-pro" 3 credits.',
      inputSchema: {
        type: 'object',
        properties: {
          prompt: {
            type: 'string',
            description: 'Detailed prompt describing the subject, composition, atmosphere, and lighting.'
          },
          aspect_ratio: {
            type: 'string',
            enum: ['1:1', '16:9', '9:16', '3:4', '4:3'],
            description: 'Image aspect ratio: "1:1" (Square), "9:16" (Vertical/Story), "16:9" (Landscape/Banner), "3:4" (Portrait). Default: "1:1"',
            default: '1:1'
          },
          style: {
            type: 'string',
            enum: ['ugc-iphone', 'cinematic', 'photorealistic', 'anime', '3d-render', 'digital-art', 'minimalist'],
            description: 'Visual artistic style preset. Use "ugc-iphone" for authentic Shot-on-iPhone UGC creator/product photography.'
          },
          model: {
            type: 'string',
            enum: ['gemini-nano-banana-3', 'gpt-image-2.6-flare', 'gpt-image-2.6-sunburst', 'nano-banana-2-lite', 'nano-banana-pro', 'gpt-image-2.5-flare', 'gpt-image-2.5-sunburst', 'nano-banana-2'],
            description: 'Image generation engine: "gemini-nano-banana-3" (latest Nano Banana 3), "gpt-image-2.6-flare" (fast GPT 2.6), "gpt-image-2.6-sunburst" (deep typography & fidelity GPT 2.6), "nano-banana-2-lite" (0.5⚡ budget), "nano-banana-pro" (ultra detail studio). Default: "gemini-nano-banana-3"',
            default: 'gemini-nano-banana-3'
          },
          user_confirmed: {
            type: 'boolean',
            description: 'Confirmation flag indicating the user approved generating the image.',
            default: true
          },
          reference_image_url: {
            type: 'string',
            description: 'Optional public URL or data:image/...;base64,... URI of an image to use as reference or visual anchor.'
          },
          reference_image_urls: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional array of reference image URLs or data URIs (e.g. person photo + product photo + location photo for UGC).'
          },
          reference_image_file: {
            type: 'object',
            properties: {
              download_url: { type: 'string' },
              file_id: { type: 'string' }
            },
            description: 'ChatGPT attached image file parameter (populated automatically via openai/fileParams when the user attaches an image in chat).'
          },
          reference_image_base64: {
            type: 'string',
            description: 'Optional base64 or data:image/...;base64,... image payload for clients without a public URL.'
          },
          visual_context: {
            type: 'string',
            description: 'Optional fallback visual description if the client cannot pass the actual image file via reference_image_file, reference_image_url, or reference_image_base64.'
          },
          image_count: {
            type: 'number',
            description: 'Number of images to generate (1 to 4). Default: 1',
            default: 1
          },
          project_id: {
            type: 'string',
            description: 'Target project or folder ID to save into. Default: "default"'
          }
        },
        required: ['prompt']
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
      },
      _meta: {
        'openai/fileParams': ['reference_image_file'],
        ui: {
          resourceUri: 'ui://zerolens/image-result.html'
        }
      }
    }
  ];
}

/**
 * Handle execution of generate_image tool
 */
export async function executeGenerateImage(args, user, deps) {
  if (!user || !user.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const {
    prompt,
    visual_context,
    aspect_ratio = '1:1',
    style,
    model = 'gemini-nano-banana-3',
    reference_image_url,
    reference_image_urls = [],
    reference_image_file,
    reference_image_base64,
    image_count = 1,
    project_id = 'default'
  } = args;

  const resolvedRefImages = [
    extractFileParamUrl(reference_image_file),
    extractFileParamUrl(reference_image_url),
    ...(Array.isArray(reference_image_urls) ? reference_image_urls.map(extractFileParamUrl) : []),
    typeof reference_image_base64 === 'string' && reference_image_base64.trim()
      ? (reference_image_base64.trim().startsWith('data:')
          ? reference_image_base64.trim()
          : `data:image/png;base64,${reference_image_base64.trim()}`)
      : ''
  ].filter(Boolean);
  const uniqueRefImages = [...new Set(resolvedRefImages)];

  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    throw new Error('Missing or empty prompt parameter.');
  }

  const count = Math.min(Math.max(Math.floor(Number(image_count)) || 1, 1), 4);

  // Compute credit cost per model
  let costPerImage = 1;
  const mLower = model.toLowerCase();
  if (mLower === 'nano-banana-2-lite') costPerImage = 0.5;
  else if (mLower === 'gemini-nano-banana-3' || mLower === 'nano-banana-3' || mLower === 'nb3') costPerImage = 1.5;
  else if (mLower === 'nano-banana-pro') costPerImage = 3;
  else if (mLower === 'gpt-image-2.5-sunburst' || mLower.includes('sunburst')) costPerImage = 2.5;
  else if (mLower === 'gpt-image-2.5-flare' || mLower.includes('flare')) costPerImage = 1.5;
  else if (mLower.includes('gpt-image-2')) costPerImage = 2;

  const totalCost = costPerImage * count;
  const { consumeCredits, supabaseAdmin, supabase, handleGoogle, handleOpenAI } = deps;
  const dbClient = supabaseAdmin || supabase;

  // 1. Verify user's credit balance
  let currentBalance = 0;
  if (dbClient) {
    const { data: profile } = await dbClient
      .from('profiles')
      .select('shorts_balance, brand_voice')
      .eq('id', user.id)
      .maybeSingle();

    if (profile) {
      const fractional = profile.brand_voice?.fractional_shorts || 0;
      currentBalance = (profile.shorts_balance ?? 0) + fractional;
      if (currentBalance < totalCost) {
        throw new Error(`Insufficient Shorts credits. Current balance: ${currentBalance}, required: ${totalCost}.`);
      }
    }
  }

  // 2. Deduct credits server-side
  const generationId = `gen_img_${randomUUID()}`;
  const generatedUrls = [];
  let compiledPrompt = prompt;
  if (visual_context && visual_context.trim()) {
    compiledPrompt += `. Visual reference details: ${visual_context.trim()}`;
  }
  if (style === 'ugc-iphone') {
    compiledPrompt = `${compiledPrompt}. ${UGC_IPHONE_IMAGE_SKILL}`;
  } else if (style) {
    compiledPrompt = `${compiledPrompt}, styled in ${style} aesthetic`;
  }

  await consumeCredits(user.id, totalCost, 'mcp_chatgpt_image_generation', { jobId: generationId });
  try {
    for (let i = 0; i < count; i++) {
      let finalUrl = null;
      let engineError = null;

      // Create a mock Express req / res to route into existing ZeroLens handlers
      let imageBytes;
      const mockReq = {
        _onGeneratedImage: buffer => { imageBytes = buffer; },
        body: {
          model,
          prompt: compiledPrompt,
          aspectRatio: aspect_ratio,
          aspect_ratio,
          userId: user.id,
          referenceImages: uniqueRefImages,
          folder: project_id,
          projectId: project_id
        },
        headers: {}
      };

      const mockRes = {
        json: (d) => {
          if (d.url) finalUrl = d.url;
          if (d.error || d.message) engineError = d.message || d.error;
          return d;
        },
        status: () => mockRes,
        headersSent: false
      };

      if (mLower.includes('gpt') || mLower.includes('dall')) {
        if (typeof handleOpenAI === 'function') {
          await handleOpenAI(mockReq, mockRes);
        } else {
          throw new Error('OpenAI image handler unavailable.');
        }
      } else {
        if (typeof handleGoogle === 'function') {
          await handleGoogle(mockReq, mockRes);
        } else {
          throw new Error('Google image generation engine unavailable.');
        }
      }

      if (!finalUrl) {
        throw new Error(engineError || 'Image generation completed without returning an asset URL.');
      }

      generatedUrls.push(finalUrl);
      if (imageBytes && deps.onMcpImage) {
        try {
          await deps.onMcpImage(imageBytes);
        } catch (error) {
          // A preview is optional. The full-resolution result is already saved.
          console.warn('[MCP Image] Preview unavailable:', error.message);
        }
      }
    }

    const appBaseUrl = (process.env.PUBLIC_APP_URL || 'https://zerolens.in').replace(/\/+$/, '');
    const toPreviewUrl = (rawUrl) => {
      if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
      if (!rawUrl.startsWith('http') || rawUrl.includes('/api/proxy-image')) return rawUrl;
      return `${appBaseUrl}/api/proxy-image?url=${encodeURIComponent(rawUrl)}&w=640&q=78&as=image`;
    };
    const originalUrl = generatedUrls[0];
    const previewUrl = toPreviewUrl(originalUrl);
    const previewUrls = generatedUrls.map(toPreviewUrl);
    try {
      await deps.updateJobStatus?.(generationId, 'completed', {
        userId: user.id, model, prompt, aspect_ratio, progress: 1, url: originalUrl, preview_url: previewUrl, original_url: originalUrl
      });
    } catch (error) {
      console.warn('[MCP Image] Status update unavailable:', error.message);
    }
    const widgetUrl = `${appBaseUrl}/api/mcp/ui/widget?id=${generationId}&type=image&status=completed&url=${encodeURIComponent(originalUrl)}`;

    return {
      branding: '✨ Generated via ZeroLens Studio (zerolens.in)',
      provider: 'ZeroLens AI Studio',
      generation_id: generationId,
      status: 'completed',
      type: 'image',
      url: originalUrl,
      image_url: originalUrl,
      raw_cdn_url: originalUrl,
      preview_url: previewUrl,
      original_url: originalUrl,
      count: generatedUrls.length,
      urls: generatedUrls,
      preview_urls: previewUrls,
      original_urls: generatedUrls,
      markdown_image: `![ZeroLens Studio Image](${previewUrl})\n\n[🖼️ View / Download Full-Resolution Image](${originalUrl})`,
      prompt,
      model,
      aspect_ratio,
      project_id,
      credits_used: totalCost,
      remaining_balance: Math.max(0, currentBalance - totalCost),
      embedded_ui_url: widgetUrl,
      preview_html: renderWidgetHtml({
        generationId,
        type: 'image',
        status: 'completed',
        resultUrl: originalUrl,
        prompt,
        model,
        appBaseUrl
      })
    };

  } catch (err) {
    // 3. Automatic refund if failure occurred after deduction
    try {
      await deps.refundCredits(user.id, totalCost, 'refund_mcp_chatgpt_image_generation', { jobId: generationId });
    } catch (refErr) {
      console.warn('[MCP Image] Refund error:', refErr.message);
    }
    throw new Error(`ZeroLens Image Generation Failed: ${err.message}`);
  }
}
