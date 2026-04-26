export interface User {
  id: string;
  telegram_id: number;
  github_token: string | null;
  github_repo: string | null;
  created_at: string;
  is_active: boolean;
}

export interface Settings {
  id: string;
  user_id: string;
  platform: Platform;
  tone: Tone;
  post_length: PostLength;
  cron_schedule: string;
  is_cron_enabled: boolean;
  author_style: string | null;
  updated_at: string;
}

export interface Post {
  id: string;
  user_id: string;
  content: string;
  platform: Platform;
  source_commits: CommitRef[];
  period_from: string | null;
  period_to: string | null;
  created_at: string;
}

export interface UsageLog {
  id: string;
  user_id: string;
  generated_at: string;
  model: string | null;
  tokens_used: number | null;
  cost_usd: number | null;
  status: 'success' | 'error';
  error_message: string | null;
}

export interface CommitRef {
  sha: string;
  message: string;
  date: string;
}

export type Platform = 'twitter' | 'linkedin' | 'telegram' | 'habr' | 'text';
export type Tone = 'technical' | 'popular' | 'personal';
export type PostLength = 'short' | 'medium' | 'long';

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export interface TelegramMessage {
  message_id: number;
  from: TelegramUser;
  chat: { id: number; type: string };
  text?: string;
  date: number;
}

export interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  message?: TelegramMessage;
  data?: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export interface GenerateRequest {
  platform?: Platform;
  tone?: Tone;
}

export interface GenerateResponse {
  success: true;
  post_id: string;
}

export interface ApiError {
  error: string;
}
