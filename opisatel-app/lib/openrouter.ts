const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface CompletionResult {
  content: string;
  model: string;
  tokens_used: number;
  cost_usd: number;
}

const COST_PER_TOKEN: Record<string, { input: number; output: number }> = {
  'openai/gpt-4o-mini': { input: 0.00000015, output: 0.0000006 },
  'openai/gpt-4o': { input: 0.000005, output: 0.000015 },
  'anthropic/claude-3-haiku': { input: 0.00000025, output: 0.00000125 },
  'anthropic/claude-3-5-haiku': { input: 0.0000008, output: 0.000004 },
  'anthropic/claude-3-5-haiku-20241022': { input: 0.0000008, output: 0.000004 },
};

const DEFAULT_MODEL = 'anthropic/claude-3-5-haiku';

export async function complete(messages: ChatMessage[], maxTokens = 1000): Promise<CompletionResult> {
  if (!OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY not set');

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://opisatel.app',
      'X-Title': 'Opisatel',
    },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      messages,
      max_tokens: maxTokens,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenRouter error ${res.status}: ${text}`);
  }

  const data = await res.json() as {
    choices: Array<{ message: { content: string } }>;
    model: string;
    usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
  };

  const content = data.choices[0]?.message?.content ?? '';
  if (!content) throw new Error('Empty response from OpenRouter');

  const model = data.model ?? DEFAULT_MODEL;
  const usage = data.usage ?? { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
  const rates = COST_PER_TOKEN[model] ?? COST_PER_TOKEN[DEFAULT_MODEL];
  const cost_usd = usage.prompt_tokens * rates.input + usage.completion_tokens * rates.output;

  return { content, model, tokens_used: usage.total_tokens, cost_usd };
}
