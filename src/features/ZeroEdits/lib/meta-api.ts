/** Shared server-side Meta model API configuration. Never import this from client components. */

const DEFAULT_META_API_BASE_URL = "https://api.meta.ai/v1";
const DEFAULT_META_API_KEY = "LLM_1860443481810017_68xXARFV7vSAirRAltuNyxLM3pQ";

export const META_MODEL_CATALOG = {
  wonder: "muse-wonder-1.0",
  spark: "muse-spark-1.3",
  sparkContributor: "muse-spark-1.3-contributor",
  spark12: "muse-spark-1.2",
  spark12Contributor: "muse-spark-1.2-contributor",
  spark11: "muse-spark-1.1",
  image: "muse-image-1.0",
  sam: "sam-3.1",
  voice: "muse-voice-transcribe-1.0",
} as const;

export function getMetaApiKey(): string {
  return (
    process.env.MODEL_API_KEY ||
    process.env.META_API_KEY ||
    process.env.MUSE_API_KEY ||
    DEFAULT_META_API_KEY
  ).trim();
}

export function getMetaApiBaseUrl(): string {
  const configured =
    process.env.META_BASE_URL ||
    process.env.MODEL_API_BASE_URL ||
    DEFAULT_META_API_BASE_URL;
  return configured.trim().replace(/\/+$/, "");
}

export function getMetaEndpoint(
  path: "responses" | "files" | "chat/completions" | "models" = "chat/completions"
): string {
  return `${getMetaApiBaseUrl()}/${path}`;
}

export function getMetaModelId(
  family: "wonder" | "spark" | "image" | "sam" | "voice",
  fallback?: string
): string {
  const envName = {
    wonder: "META_WONDER_MODEL_ID",
    spark: "META_SPARK_MODEL_ID",
    image: "META_IMAGE_MODEL_ID",
    sam: "META_SAM_MODEL_ID",
    voice: "META_VOICE_MODEL_ID",
  }[family];
  const defaultFallback = fallback || META_MODEL_CATALOG[family];
  return (process.env[envName] || defaultFallback).trim();
}

export function requireMetaApiKey(): string {
  const key = getMetaApiKey();
  if (!key) {
    throw new Error("Meta models are not configured. Set MODEL_API_KEY in the server environment.");
  }
  return key;
}
