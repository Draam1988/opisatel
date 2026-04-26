import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { sendMessage, miniAppButton, mainMenuButtons } from '@/lib/telegram';
import type { TelegramUpdate, User } from '@/types';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL!;
const SECRET_TOKEN = process.env.TELEGRAM_SECRET_TOKEN!;

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Verify request is from Telegram
  const secretHeader = request.headers.get('x-telegram-bot-api-secret-token');
  if (secretHeader !== SECRET_TOKEN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const update: TelegramUpdate = await request.json();
  const message = update.message;

  if (!message?.text) {
    return NextResponse.json({ ok: true });
  }

  const telegramId = message.from.id;
  const chatId = message.chat.id;
  const text = message.text.trim();

  const db = getServiceClient();

  // Get or create user
  let user = await getUser(db, telegramId);

  const command = text.split(' ')[0].toLowerCase();

  switch (command) {
    case '/start':
      if (!user) {
        user = await createUser(db, telegramId);
        await sendMessage(
          chatId,
          `Привет! 👋 Я <b>Описатель</b> — помогу не забывать рассказывать о своём проекте.\n\nПодключи GitHub-репозиторий и настрой стиль — я буду присылать готовые черновики постов на основе твоих коммитов.`,
          miniAppButton('🚀 Начать', `${APP_URL}/onboarding`)
        );
      } else {
        await sendMessage(
          chatId,
          `С возвращением! 👋\nЧто хочешь сделать?`,
          mainMenuButtons(APP_URL)
        );
      }
      break;

    case '/settings':
      await sendMessage(chatId, '⚙️ Настройки', miniAppButton('Открыть настройки', `${APP_URL}/settings`));
      break;

    case '/generate':
      await sendMessage(chatId, '✍️ Генерация поста', miniAppButton('Сгенерировать', `${APP_URL}/generate`));
      break;

    case '/history':
      await sendMessage(chatId, '📋 История постов', miniAppButton('Открыть историю', `${APP_URL}/history`));
      break;

    default:
      if (user) {
        await sendMessage(chatId, 'Используй кнопки ниже:', mainMenuButtons(APP_URL));
      } else {
        await sendMessage(
          chatId,
          'Привет! Нажми «Начать» чтобы подключить свой проект.',
          miniAppButton('🚀 Начать', `${APP_URL}/onboarding`)
        );
      }
  }

  return NextResponse.json({ ok: true });
}

async function getUser(db: ReturnType<typeof getServiceClient>, telegramId: number): Promise<User | null> {
  const { data } = await db
    .from('users')
    .select('*')
    .eq('telegram_id', telegramId)
    .single();
  return data ?? null;
}

async function createUser(db: ReturnType<typeof getServiceClient>, telegramId: number): Promise<User> {
  const { data, error } = await db
    .from('users')
    .insert({ telegram_id: telegramId })
    .select()
    .single();
  if (error) throw new Error(`Failed to create user: ${error.message}`);
  return data;
}
