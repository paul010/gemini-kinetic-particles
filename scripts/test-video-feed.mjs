import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../data/latest-videos.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { parseLatestVideos, videoTitle, fetchLatestVideos } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
const snapshot = JSON.parse(await readFile(new URL('../data/video-snapshot.json', import.meta.url), 'utf8'));
const parsed = parseLatestVideos(snapshot);
assert.equal(parsed.length, 6);
assert.equal(parsed[0].id, snapshot.videos[0].id);
assert.deepEqual(parseLatestVideos({ ...snapshot, videos: [...snapshot.videos].reverse() }), parsed);
assert.deepEqual(videoTitle('GPT-6 Astra在Terminal-Bench达57.9%  GPT-6 Astra Scores 57.9% on Terminal-Bench'), { zh: 'GPT-6 Astra在Terminal-Bench达57.9%', en: 'GPT-6 Astra Scores 57.9% on Terminal-Bench' });
assert.deepEqual(videoTitle('中文节目'), { zh: '中文节目', en: '中文节目' });
for (const title of [
  'Notebook LM 升级为 Gemini Notebook Notebook LM Upgrades to Gemini Notebook',
  'Notebook LM 升级为 Gemini Notebook',
  '今天试用 Microsoft Copilot Studio',
]) {
  assert.deepEqual(videoTitle(title), { zh: title, en: title });
}
assert.deepEqual(videoTitle('Notebook LM 升级为 Gemini Notebook | Notebook LM Upgrades to Gemini Notebook'), {
  zh: 'Notebook LM 升级为 Gemini Notebook', en: 'Notebook LM Upgrades to Gemini Notebook',
});
for (const separator of [' | ', '｜']) {
  assert.deepEqual(videoTitle(`赫拉利谈AI：决定权还在你手里吗？${separator}Harari on AI: Who Is Really Deciding?`), {
    zh: '赫拉利谈AI：决定权还在你手里吗？', en: 'Harari on AI: Who Is Really Deciding?',
  });
  for (const title of [`工具实测${separator}ChatGPT`, `工具实测${separator}Gemini 3.8`, `工具实测${separator}中文副标题`]) {
    assert.deepEqual(videoTitle(title), { zh: title, en: title });
  }
}
for (const title of ['用AI整理知识：从资料堆到能复用的笔记', '教你配置ChatGPT', '本地Agent实测']) {
  assert.deepEqual(videoTitle(title), { zh: title, en: title });
}
assert.deepEqual(videoTitle('基准表现如何？Gemini Flash: Testing the Results'), { zh: '基准表现如何？', en: 'Gemini Flash: Testing the Results' });
assert.deepEqual(videoTitle('一击，世界变色！Kling 4.5 动作短片｜One Hit Changes Everything｜每日奇观 24'), {
  zh: '一击，世界变色！Kling 4.5 动作短片｜每日奇观 24',
  en: 'One Hit Changes Everything · Daily Wonders 24',
});
assert.deepEqual(videoTitle('两个包子挤地铁，谁先被挤扁？｜AI Rush Hour & Three More Shorts · 每日奇观 23'), {
  zh: '两个包子挤地铁，谁先被挤扁？｜每日奇观 23',
  en: 'AI Rush Hour & Three More Shorts · Daily Wonders 23',
});
assert.deepEqual(videoTitle('选 GPT、Claude 还是本地 AI？先问这三句｜3 Questions Before You Pick an AI Tool'), {
  zh: '选 GPT、Claude 还是本地 AI？先问这三句',
  en: '3 Questions Before You Pick an AI Tool',
});
assert.deepEqual(videoTitle('中文节目｜每日奇观 24'), {
  zh: '中文节目｜每日奇观 24', en: '中文节目｜每日奇观 24',
});
for (const bad of [null, {}, { ...snapshot, channelId: 'other' }, { ...snapshot, videos: [] },
  { ...snapshot, videos: [...snapshot.videos, snapshot.videos[0]] },
  ...['id', 'date', 'publishedAt', 'duration', 'title'].map(key => ({ ...snapshot, videos: [{ ...snapshot.videos[0], [key]: '' }, ...snapshot.videos.slice(1)] }))]) {
  assert.throws(() => parseLatestVideos(bad));
}
const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async () => new Response(JSON.stringify(snapshot), { status: 200 });
  assert.deepEqual(await fetchLatestVideos(), parsed);
  globalThis.fetch = async () => new Response('', { status: 503 });
  await assert.rejects(fetchLatestVideos(), /503/);
  globalThis.fetch = async () => new Response('{broken');
  await assert.rejects(fetchLatestVideos());
} finally { globalThis.fetch = originalFetch; }
console.log('Video feed: parsing, sorting, localization, validation and fetch failure tests passed.');
