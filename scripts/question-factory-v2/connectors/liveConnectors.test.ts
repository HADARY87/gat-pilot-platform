import { describe, expect, it, vi } from 'vitest';
import { runFactoryCli } from '../cli';
import { extractDraftCards } from '../extraction';
import { DEFAULT_FIXTURE_SOURCES, SourceRegistry } from '../sourceRegistry';
import type { SourceRegistryEntry } from '../types';
import { parseTelegramExport, stripPersonalIdentifiers, type TelegramChannelExport } from './telegramConnector';
import { fetchWebSource } from './webConnector';
import { fetchYouTubeSource, type HttpResponseLike } from './youtubeConnector';

function mockResponse(body: string, status = 200): HttpResponseLike {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return body;
    },
    async json() {
      return JSON.parse(body) as unknown;
    },
  };
}

const YT_TRANSCRIPT_XML = `
<transcript>
  <text start="12" dur="5">موجة ترددها 5 هرتز وطولها الموجي 2 متر، ما سرعتها؟</text>
  <text start="18" dur="4">أ) 10 م/ث</text>
  <text start="22" dur="4">ب) 2.5 م/ث</text>
  <text start="26" dur="4">ج) 7 م/ث</text>
  <text start="30" dur="4">د) 0.4 م/ث</text>
  <text start="35" dur="4">الإجابة: أ</text>
</transcript>
`;

const TELEGRAM_EXPORT_FIXTURE: TelegramChannelExport = {
  name: 'قناة تجميعات الفيزياء المصرحة',
  type: 'public_channel',
  id: 123456,
  messages: [
    {
      id: 101,
      type: 'message',
      date: '2026-12-26T10:00:00Z',
      from: 'Teacher Ali',
      from_id: 'user99999',
      text: 'سؤال قديم قبل last_checked',
    },
    {
      id: 102,
      type: 'message',
      date: '2026-12-27T09:00:00Z',
      from: 'Teacher Ali',
      from_id: 'user99999',
      photo: 'photos/mirror_q102.jpg',
      text: [
        'في الشكل المجاور، زاوية السقوط على مرآة مستوية 35 درجة، ما زاوية الانعكاس؟ تواصل @teacher_handle أو +966501234567 أو ali@example.com\n',
        'أ) 35 درجة\n',
        'ب) 55 درجة\n',
        'ج) 70 درجة\n',
        'د) 17.5 درجة\n',
        'الإجابة: أ',
      ],
    },
    {
      id: 103,
      type: 'message',
      date: '2026-12-27T09:10:00Z',
      from: 'Student X',
      from_id: 'user88888',
      text: 'سؤال غير مكتمل بدون خيارات ولا إجابة عن موضوع عام؟',
    },
    {
      id: 104,
      type: 'message',
      date: '2026-12-27T09:15:00Z',
      from: 'Teacher Ali',
      from_id: 'user99999',
      photo: 'photos/mirror_q102.jpg',
      text: [
        'في الشكل المجاور، زاوية السقوط على مرآة مستوية 35 درجة، ما زاوية الانعكاس؟ تواصل @teacher_handle أو +966501234567 أو ali@example.com\n',
        'أ) 35 درجة\n',
        'ب) 55 درجة\n',
        'ج) 70 درجة\n',
        'د) 17.5 درجة\n',
        'الإجابة: أ',
      ],
    },
  ],
};

const WEB_HTML_FIXTURE = `
<html>
  <body>
    <article class="question-card">
      <p>عند اقتراب مصدر صوتي من مراقب ساكن فإن التردد المسموع في تأثير دوبلر:</p>
      <p>أ) يزداد</p>
      <p>ب) ينقص</p>
      <p>ج) يبقى ثابتاً</p>
      <p>د) ينعدم</p>
      <p>الإجابة: أ</p>
    </article>
    <div class="question">
      <p>في الشكل المجاور لعدسة محدبة بعدها البؤري 10 سم وجسم على بعد 20 سم، أين تتكون الصورة؟</p>
      <p>A) 10 cm</p>
      <p>B) 5 cm</p>
      <p>C) 30 cm</p>
      <p>D) 20 cm</p>
    </div>
  </body>
</html>
`;

describe('Question Factory v2 — Live Connectors (Offline Fixture Tests)', () => {
  it('YouTube connector uses API metadata + transcript when YOUTUBE_API_KEY is set and respects last_checked & rate limits', async () => {
    const source: SourceRegistryEntry = {
      ...DEFAULT_FIXTURE_SOURCES[0],
      url: 'https://www.youtube.com/watch?v=abc12345',
      lastChecked: '2026-12-26T00:00:00Z',
    };

    const sleepSpy = vi.fn(async () => {});
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('googleapis.com/youtube/v3/videos')) {
        const isOld = url.includes('old99999');
        return mockResponse(
          JSON.stringify({
            items: [
              {
                id: isOld ? 'old99999' : 'abc12345',
                snippet: {
                  title: isOld ? 'Old Lesson' : 'Waves Lesson',
                  publishedAt: isOld ? '2026-12-20T00:00:00Z' : '2026-12-27T08:00:00Z',
                },
              },
            ],
          })
        );
      }
      if (url.includes('youtube.com/api/timedtext')) {
        return mockResponse(YT_TRANSCRIPT_XML);
      }
      return mockResponse('not found', 404);
    });

    const result = await fetchYouTubeSource(source, {
      fetchFn: fetchMock,
      sleepFn: sleepSpy,
      env: { YOUTUBE_API_KEY: 'test-fixture-only-key' },
      rateLimitMs: 100,
      videoUrls: [
        'https://www.youtube.com/watch?v=old99999',
        'https://www.youtube.com/watch?v=abc12345',
      ],
    });

    expect(result.mode).toBe('api+transcript');
    expect(result.skippedByLastChecked).toBe(1);
    expect(result.fetchedVideoCount).toBe(1);
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0].provenance.sourceRef).toBe('yt:abc12345@12s');
    expect(result.items[0].audioTranscript).toContain('[12s]');
    expect(sleepSpy).toHaveBeenCalledWith(100);
  });

  it('YouTube connector warns clearly and falls back to transcript-only when YOUTUBE_API_KEY is absent', async () => {
    const source: SourceRegistryEntry = {
      ...DEFAULT_FIXTURE_SOURCES[0],
      url: 'https://youtu.be/xyz98765',
      lastChecked: null,
    };

    const fetchMock = vi.fn(async (url: string) => {
      expect(url).not.toContain('googleapis.com');
      return mockResponse(YT_TRANSCRIPT_XML);
    });

    const result = await fetchYouTubeSource(source, {
      fetchFn: fetchMock,
      env: {},
    });

    expect(result.mode).toBe('transcript_only');
    expect(result.warnings.some((w) => w.includes('YOUTUBE_API_KEY'))).toBe(true);
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0].provenance.timestampSec).toBe(12);
  });

  it('Telegram connector reads result.json export, strips personal identifiers, preserves media refs & respects last_checked', () => {
    const source: SourceRegistryEntry = {
      ...DEFAULT_FIXTURE_SOURCES[1],
      lastChecked: '2026-12-26T12:00:00Z',
    };

    const result = parseTelegramExport(source, TELEGRAM_EXPORT_FIXTURE);
    expect(result.skippedByLastChecked).toBe(1);
    expect(result.items).toHaveLength(3);
    expect(result.strippedPiiFields).toBeGreaterThanOrEqual(6);

    const first = result.items[0];
    expect(first.provenance.sourceRef).toBe('tg:src-tg-tahsili-01/102');
    expect(first.provenance.retrievedAt).toBe('2026-12-27T09:00:00Z');
    expect(first.metadata?.mediaRef).toBe('photos/mirror_q102.jpg');
    expect(first.stem).not.toContain('@teacher_handle');
    expect(first.stem).not.toContain('+966501234567');
    expect(first.stem).not.toContain('ali@example.com');
    expect(stripPersonalIdentifiers('call +966551112222 or @user_1')).not.toContain('@user_1');
  });

  it('Web connector fetches approved page and extracts question-like blocks with provenance', async () => {
    const source: SourceRegistryEntry = {
      ...DEFAULT_FIXTURE_SOURCES[4],
      url: 'https://web.example.invalid/physics-optics',
    };

    const fetchMock = vi.fn(async () => mockResponse(WEB_HTML_FIXTURE));
    const result = await fetchWebSource(source, { fetchFn: fetchMock });

    expect(result.fetchedPages).toBe(1);
    expect(result.items).toHaveLength(2);
    expect(result.items[0].provenance.sourceRef).toBe('web:https://web.example.invalid/physics-optics#block-1');
    expect(result.items[1].provenance.sourceRef).toBe('web:https://web.example.invalid/physics-optics#block-2');
  });

  it('Extraction stage proposes draft cards, guesses figure_spec, and quarantines missing-answer or low-confidence items', async () => {
    const webRes = await fetchWebSource(DEFAULT_FIXTURE_SOURCES[4], {
      fetchFn: vi.fn(async () => mockResponse(WEB_HTML_FIXTURE)),
    });
    const drafts = extractDraftCards(webRes.items);

    expect(drafts).toHaveLength(2);
    // Block 1 has answer + sound/Doppler skill
    expect(drafts[0].isDraft).toBe(true);
    expect(drafts[0].status).toBe('draft_ready');
    expect(drafts[0].card.skillSlug).toBe('phys_11_10');
    expect(drafts[0].card.answer).toBe('A');

    // Block 2 has lens diagram cue -> figure_spec guessed, but NO answer -> quarantined!
    expect(drafts[1].status).toBe('quarantined');
    expect(drafts[1].card.figureSpec?.kind).toBe('lens_ray');
    expect(drafts[1].quarantineReasons.some((r) => r.includes('Missing answer'))).toBe(true);
  });

  it('CLI factory run --source <id> --dry-run prints exact counts with zero DB writes', async () => {
    const registry = new SourceRegistry(DEFAULT_FIXTURE_SOURCES);
    registry.markChecked('src-tg-tahsili-01', '2026-12-26T12:00:00Z');
    const logs: string[] = [];

    const summary = await runFactoryCli(
      ['factory', 'run', '--source', 'src-tg-tahsili-01', '--dry-run', '--telegram-export', 'fixture.json'],
      {
        registry,
        readTelegramExport: () => TELEGRAM_EXPORT_FIXTURE,
        log: (line) => logs.push(line),
      }
    );

    expect(summary.dryRun).toBe(true);
    expect(summary.dbWrites).toBe(0);
    expect(summary.fetched).toBe(3);
    expect(summary.extracted).toBe(3);
    expect(summary.validated).toBe(1);
    expect(summary.quarantined).toBe(1);
    expect(summary.duplicates).toBe(1);
    expect(summary.coverageGaps.totalGap).toBeGreaterThan(0);
    expect(logs).toHaveLength(1);
  });
});
