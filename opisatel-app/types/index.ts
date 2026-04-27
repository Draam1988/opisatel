export interface User {
  id: string;
  telegram_id: number;
  created_at: string;
  is_active: boolean;
}

export interface Publisher {
  id: string;
  user_id: string;
  name: string;
  github_token: string | null;
  github_repo: string | null;
  platform: Platform;
  tone: Tone;
  post_length: PostLength;
  cron_schedule: string;
  is_cron_enabled: boolean;
  author_style: string | null;
  is_serial: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Post {
  id: string;
  user_id: string;
  publisher_id: string | null;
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
  publisher_id: string | null;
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
  regenerate?: boolean;
  extra_context?: string;
}

export interface GenerateResponse {
  success: true;
  post_id: string;
}

export interface ApiError {
  error: string;
}
