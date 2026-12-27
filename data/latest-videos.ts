import type { LocalizedText, VideoItem } from './site';

export const VIDEO_FEED_URL = 'https://raw.githubusercontent.com/paul010/dalei-youtube/master/latest.json';
const CHANNEL_ID = 'UCk9tu0mFtXj_rOEfIncxuJQ';

// Keep the source wording. Split only clear bilingual suffixes; a Chinese-only
// title stays in Chinese instead of inventing an English translation.
export function videoTitle(title: string): LocalizedText {
  // The channel sometimes appends its numbered series to a bilingual title.
  // Preserve the episode number in both languages while splitting the topic.
  const series = title.match(/\s*[|｜·]\s*(每日奇[观觀]\s*(\d+))$/);
  const topic = series ? title.slice(0, series.index).trim() : title;
  // English product names can be part of the Chinese sentence. Require an
  // explicit separator or punctuation boundary, never just the last Han word.
  const split = topic.match(/^(.*[\u3400-\u9fff].*?)\s*[|｜]\s*((?:[A-Z][A-Za-z0-9]|[0-9]+\s+[A-Z])[^\u3400-\u9fff]*)$/)
    ?? topic.match(/^(.*[？！%。])\s*([A-Z][A-Za-z0-9][^\u3400-\u9fff]*)$/);
  // A product name inside a Chinese title is not an English translation.
  // Require multiple English words and keep ambiguous titles intact.
  if (!split || !/[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(split[2])) {
    return { zh: title, en: title };
  }
  const zh = split[1].trim();
  const en = split[2].trim();
  return series
    ? { zh: `${zh}｜${series[1]}`, en: `${en} · Daily Wonders ${series[2]}` }
    : { zh, en };
}

export function parseLatestVideos(data: unknown, limit = 6): VideoItem[] {
  const feed = data as { schemaVersion?: number; channelId?: string; videos?: unknown[] };
  if (!feed || feed.schemaVersion !== 1 || feed.channelId !== CHANNEL_ID || !Array.isArray(feed.videos)) {
    throw new Error('Invalid video feed');
  }
  const seen = new Set<string>();
  const rows = feed.videos.map((row) => {
    const v = row as Record<string, unknown>;
    if (!v || typeof v.id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(v.id) || seen.has(v.id)
      || typeof v.title !== 'string' || !v.title.trim() || v.title.length > 500
      || typeof v.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.date) || !Number.isFinite(Date.parse(v.date))
      || typeof v.publishedAt !== 'string' || !Number.isFinite(Date.parse(v.publishedAt))
      || Date.parse(v.publishedAt) > Date.now()
      || typeof v.duration !== 'string' || !/^\d{1,3}:\d{2}(:\d{2})?$/.test(v.duration)) {
      throw new Error('Incomplete video metadata');
    }
    seen.add(v.id);
    return { id: v.id, title: videoTitle(v.title.trim()), date: v.date, duration: v.duration, publishedAt: v.publishedAt };
  });
  if (rows.length < limit) throw new Error('Incomplete video feed');
  return rows.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, limit);
}

export async function fetchLatestVideos(signal?: AbortSignal): Promise<VideoItem[]> {
  const response = await fetch(VIDEO_FEED_URL, { cache: 'no-store', signal });
  if (!response.ok) throw new Error(`Video feed unavailable: ${response.status}`);
  return parseLatestVideos(await response.json());
}
