import type { CommitRef } from '@/types';

const API = 'https://api.github.com';

function headers(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export async function validateRepo(token: string, repo: string): Promise<boolean> {
  try {
    const res = await fetch(`${API}/repos/${repo}`, { headers: headers(token) });
    return res.status === 200;
  } catch {
    return false;
  }
}

export async function getCommits(
  token: string,
  repo: string,
  since: Date,
  until: Date
): Promise<CommitRef[]> {
  const params = new URLSearchParams({
    since: since.toISOString(),
    until: until.toISOString(),
    per_page: '100',
  });

  const res = await fetch(`${API}/repos/${repo}/commits?${params}`, {
    headers: headers(token),
  });

  if (res.status === 404) throw new Error('Репозиторий не найден');
  if (res.status === 401) throw new Error('Токен недействителен');
  if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);

  const data = await res.json() as Array<{
    sha: string;
    commit: { message: string; author: { date: string } };
  }>;

  return data
    .filter((c) => {
      // Exclude devlog-only commits
      const msg = c.commit.message.toLowerCase();
      return !msg.startsWith('devlog:');
    })
    .map((c) => ({
      sha: c.sha.slice(0, 7),
      message: c.commit.message.split('\n')[0],
      date: c.commit.author.date,
    }));
}

export async function getDevlog(token: string, repo: string): Promise<string | null> {
  const res = await fetch(`${API}/repos/${repo}/contents/devlog.md`, {
    headers: headers(token),
  });

  if (res.status === 404) return null;
  if (!res.ok) return null;

  const data = await res.json() as { content?: string; encoding?: string };

  if (data.encoding === 'base64' && data.content) {
    return Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf-8');
  }

  return null;
}
