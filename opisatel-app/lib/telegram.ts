const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!;
const API_BASE = `https://api.telegram.org/bot${BOT_TOKEN}`;

async function callApi(method: string, body: Record<string, unknown>): Promise<void> {
  const res = await fetch(`${API_BASE}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Telegram API error [${method}]: ${text}`);
  }
}

export async function sendMessage(
  chatId: number,
  text: string,
  replyMarkup?: Record<string, unknown>
): Promise<void> {
  await callApi('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

export function miniAppButton(text: string, url: string) {
  return {
    inline_keyboard: [[{ text, web_app: { url } }]],
  };
}

export function inlineButtons(buttons: Array<{ text: string; callback_data: string }>) {
  return {
    inline_keyboard: [buttons.map((b) => ({ text: b.text, callback_data: b.callback_data }))],
  };
}

export function mainMenuButtons(appUrl: string) {
  return {
    inline_keyboard: [
      [{ text: '✍️ Сгенерировать сейчас', web_app: { url: `${appUrl}/generate` } }],
      [{ text: '📋 История постов', web_app: { url: `${appUrl}/history` } }],
      [{ text: '⚙️ Настройки', web_app: { url: `${appUrl}/settings` } }],
    ],
  };
}
