import type { Platform, Tone } from '@/types';

const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL!;
const N8N_API_KEY = process.env.N8N_API_KEY!;

export interface GenerationResult {
  success: true;
  post_id: string;
}

export interface GenerationError {
  error: string;
}

export async function triggerGeneration(
  userId: string,
  platform?: Platform,
  tone?: Tone
): Promise<GenerationResult> {
  const res = await fetch(N8N_WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': N8N_API_KEY,
    },
    body: JSON.stringify({ user_id: userId, platform, tone }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`n8n error: ${res.status} ${text}`);
  }

  const data = (await res.json()) as GenerationResult | GenerationError;

  if ('error' in data) {
    throw new Error(data.error);
  }

  return data;
}
