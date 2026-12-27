import { describe, expect, it, vi } from 'vitest';
import { runBatchActionCli } from '../cli';
import type { HttpResponseLike } from '../connectors/youtubeConnector';
import { SourceRegistry } from '../sourceRegistry';
import { scoreAndRegisterCandidates } from './candidateScoring';
import { discoverViaGoogle, extractTelegramSlugFromUrl } from './googleDiscovery';
import { generateOriginalSiblingWithRetry } from './originalSiblingGenerator';
import { generateDiscoveryQueries } from './queryBank';
import { discoverTelegramPublicChannels, KNOWN_PUBLIC_TELEGRAM_SEEDS, parseTelegramPublicPreviewHtml } from './telegramDiscovery';
import { discoverYouTubeSources } from './youtubeDiscovery';

function mockResp(body: string, status = 200): HttpResponseLike {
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

const GOOGLE_PUBLIC_HTML = `
<html><body>
  <a href="https://www.youtube.com/watch?v=waveVid01">شرح خصائص الموجات تحصيلي فيزياء وميض الفيزياء</a>
  <a href="https://t.me/s/wameed_physics_extra">تجميعات أسئلة الفيزياء وميض الفيزياء</a>
  <a href="https://edu.example.invalid/tahsili-physics-quiz">كويز أسئلة الموجات والضوء 2026</a>
</body></html>
`;

const YT_PUBLIC_HTML = `
<script>
  var ytInitialData = {"videoId":"waveVid01","title":{"runs":[{"text":"شرح تجميعات الموجات تحصيلي فيزياء ناصر عبدالكريم 2026"}]}};
</script>
`;

const YT_TIMEDTEXT_XML = `
<transcript>
  <text start="15" dur="4">في الشكل المجاور لموجة سعتها 4 سم وطولها الموجي 2 متر، ما سرعتها عند تردد 5 هرتز؟</text>
  <text start="20" dur="4">أ) 10 م/ث</text>
  <text start="24" dur="4">ب) 2.5 م/ث</text>
  <text start="28" dur="4">ج) 7 م/ث</text>
  <text start="32" dur="4">د) 0.4 م/ث</text>
  <text start="36" dur="4">الإجابة: أ</text>
</transcript>
`;

const TG_PUBLIC_PREVIEW_HTML = `
<div class="tgme_widget_message" data-post="wameed_physics/501">
  <div class="tgme_widget_message_text">
    في الشكل المجاور لعدسة محدبة بعدها البؤري 10 سم، أين تتكون الصورة؟ تواصل @private_user أو +966501112233<br/>
    أ) 20 سم<br/>ب) 10 سم<br/>ج) 5 سم<br/>د) 30 سم<br/>الإجابة: أ
  </div>
  <time datetime="2026-12-27T11:00:00Z"></time>
</div></div>
`;

describe('Question Factory v2 — Stage 4 Autonomous Discovery (Offline Fixtures)', () => {
  it('generates Arabic and English queries from editable query bank across GAT, STEP, and Tahsili', () => {
    const physQueries = generateDiscoveryQueries({ exam: 'tahsili', section: 'physics' });
    expect(physQueries.length).toBeGreaterThan(20);
    expect(physQueries.some((q) => q.language === 'ar' && q.query.includes('تجميعات'))).toBe(true);
    expect(physQueries.some((q) => q.language === 'en' && q.query.includes('2026'))).toBe(true);

    const gatVerbal = generateDiscoveryQueries({ exam: 'gat', section: 'verbal' });
    expect(gatVerbal.some((q) => q.skillSlug === 'gat-analogy')).toBe(true);

    const stepGrammar = generateDiscoveryQueries({ exam: 'step', section: 'grammar' });
    expect(stepGrammar.some((q) => q.skillSlug === 'step-grammar-core')).toBe(true);
  });

  it('discovers candidates via Google public fallback with warning and extracts site:t.me channels', async () => {
    const fetchMock = vi.fn(async () => mockResp(GOOGLE_PUBLIC_HTML));
    const res = await discoverViaGoogle([{ query: 'تجميعات فيزياء 2026', skillSlug: 'phys_11_09' }], {
      fetchFn: fetchMock,
      env: {},
      rateLimitMs: 0,
    });

    expect(res.mode).toBe('public_html_fallback');
    expect(res.warnings.some((w) => w.includes('GOOGLE_SEARCH_API_KEY'))).toBe(true);
    expect(res.discoveredTelegramChannels).toContain('wameed_physics_extra');
    expect(extractTelegramSlugFromUrl('https://t.me/+privateInvite')).toBeNull();
  });

  it('discovers and ranks YouTube candidates in public fallback mode and fetches timestamped transcript', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('youtube.com/results')) return mockResp(YT_PUBLIC_HTML);
      if (url.includes('youtube.com/api/timedtext')) return mockResp(YT_TIMEDTEXT_XML);
      return mockResp('', 404);
    });

    const res = await discoverYouTubeSources([{ query: 'شرح الموجات فيزياء', skillSlug: 'phys_11_09' }], {
      fetchFn: fetchMock,
      env: {},
      rateLimitMs: 0,
    });

    expect(res.mode).toBe('public_html_fallback');
    expect(res.warnings.some((w) => w.includes('YOUTUBE_API_KEY'))).toBe(true);
    expect(res.candidates[0].videoId).toBe('waveVid01');
    expect(res.candidates[0].rankScore).toBeGreaterThanOrEqual(75);
    expect(res.rawItems).toHaveLength(1);
    expect(res.rawItems[0].audioTranscript).toContain('[15s]');
  });

  it('parses public Telegram t.me/s/<channel> preview posts, strips PII, and enforces last_checked', async () => {
    const parsed = parseTelegramPublicPreviewHtml(TG_PUBLIC_PREVIEW_HTML, 'wameed_physics');
    expect(parsed).toHaveLength(1);
    expect(parsed[0].text).not.toContain('@private_user');
    expect(parsed[0].text).not.toContain('+966501112233');

    const fetchMock = vi.fn(async () => mockResp(TG_PUBLIC_PREVIEW_HTML));
    const run1 = await discoverTelegramPublicChannels(['wameed_physics', '+private_blocked'], {
      fetchFn: fetchMock,
      rateLimitMs: 0,
    });
    expect(run1.channelsChecked).toEqual(['wameed_physics']);
    expect(run1.rawItems).toHaveLength(1);

    const run2 = await discoverTelegramPublicChannels(['wameed_physics'], {
      fetchFn: fetchMock,
      rateLimitMs: 0,
      lastCheckedByChannel: { wameed_physics: '2026-12-27T12:00:00Z' },
    });
    expect(run2.rawItems).toHaveLength(0);
    expect(run2.skippedByLastChecked).toBe(1);
  });

  it('dedupes, scores, auto-registers strong candidates and quarantines low-score or rights-unclear candidates', () => {
    const registry = new SourceRegistry();
    const res = scoreAndRegisterCandidates(
      [
        {
          platform: 'youtube',
          url: 'https://www.youtube.com/watch?v=dup01',
          title: 'تجميعات أسئلة الموجات مع رسم وشكل 2026',
          snippet: 'شرح وأسئلة',
          publishedAt: '2026-12-20T00:00:00Z',
          query: 'q',
          skillSlug: 'phys_11_09',
          discoveredAt: '2026-12-27T00:00:00Z',
        },
        {
          platform: 'youtube',
          url: 'https://www.youtube.com/watch?v=dup01#t=10',
          title: 'Duplicate URL',
          snippet: '',
          query: 'q',
          skillSlug: 'phys_11_09',
          discoveredAt: '2026-12-27T00:00:00Z',
        },
        {
          platform: 'google_web',
          url: 'https://paid.example.invalid/book',
          title: 'Paid course only — All rights reserved',
          snippet: 'DRM protected',
          query: 'q',
          skillSlug: 'phys_11_09',
          discoveredAt: '2026-12-27T00:00:00Z',
        },
      ],
      registry,
      { exam: 'tahsili', section: 'physics' }
    );

    expect(res.dedupedCount).toBe(1);
    expect(res.registeredSources).toHaveLength(1);
    expect(res.registeredSources[0].rightsNote).toBe('pattern/mimicry reference only, no verbatim copying');
    expect(res.quarantinedCandidates).toHaveLength(1);
    expect(res.quarantinedCandidates[0].quarantineReason).toContain('RIGHTS_UNCLEAR');
  });

  it('runs autonomous CLI factory discover --exam tahsili --section physics --limit 20 --dry-run idempotently with zero DB writes', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('google.com/search')) return mockResp(GOOGLE_PUBLIC_HTML);
      if (url.includes('youtube.com/results')) return mockResp(YT_PUBLIC_HTML);
      if (url.includes('youtube.com/api/timedtext')) return mockResp(YT_TIMEDTEXT_XML);
      if (url.includes('t.me/s/')) return mockResp(TG_PUBLIC_PREVIEW_HTML);
      return mockResp('', 404);
    });

    const stateStore = { lastCheckedBySource: {} as Record<string, string> };
    const logs: string[] = [];

    const firstRun = (await runBatchActionCli(
      ['factory', 'discover', '--exam', 'tahsili', '--section', 'physics', '--limit', '20', '--dry-run'],
      {
        fetchFn: fetchMock,
        env: {},
        rateLimitMs: 0,
        discoveryStateStore: stateStore,
        log: (l) => logs.push(l),
      }
    )) as {
      dryRun: boolean;
      dbWrites: number;
      queriesRun: number;
      extractedPatternCards: number;
      skippedByLastChecked: number;
    };

    expect(firstRun.dryRun).toBe(true);
    expect(firstRun.dbWrites).toBe(0);
    expect(firstRun.queriesRun).toBeGreaterThan(0);
    expect(firstRun.extractedPatternCards).toBeGreaterThan(0);

    // Scheduler idempotency: second run skips already-checked Telegram posts
    const secondRun = (await runBatchActionCli(
      ['factory', 'discover', '--exam', 'tahsili', '--section', 'physics', '--limit', '20', '--dry-run'],
      {
        fetchFn: fetchMock,
        env: {},
        rateLimitMs: 0,
        discoveryStateStore: stateStore,
        log: () => {},
      }
    )) as { skippedByLastChecked: number; dbWrites: number };

    expect(secondRun.dbWrites).toBe(0);
    expect(secondRun.skippedByLastChecked).toBeGreaterThan(0);
  });

  it('isolates fetch failures per platform, retries once, logs verbose status, and ALWAYS returns report with warnings', async () => {
    const fetchErr = Object.assign(new TypeError('fetch failed'), {
      cause: new Error('ECONNREFUSED'),
    });

    // All platforms throw network error -> must NEVER crash and must report warnings + dbWrites: 0
    const alwaysFail = vi.fn(async () => {
      throw fetchErr;
    });
    const verboseLines: string[] = [];
    const logs: string[] = [];

    const failedReport = (await runBatchActionCli(
      ['factory', 'discover', '--exam', 'tahsili', '--section', 'physics', '--limit', '2', '--dry-run', '--verbose'],
      {
        fetchFn: alwaysFail,
        env: {},
        rateLimitMs: 0,
        log: (l) => logs.push(l),
        verboseLog: (l) => verboseLines.push(l),
      }
    )) as {
      dryRun: boolean;
      dbWrites: number;
      queriesRun: number;
      warnings: string[];
    };

    expect(failedReport.dryRun).toBe(true);
    expect(failedReport.dbWrites).toBe(0);
    expect(failedReport.queriesRun).toBe(2);
    expect(failedReport.warnings.some((w) => w.includes('[google]') && w.includes('ECONNREFUSED'))).toBe(true);
    expect(failedReport.warnings.some((w) => w.includes('[youtube]') && w.includes('ECONNREFUSED'))).toBe(true);
    expect(failedReport.warnings.some((w) => w.includes('[telegram]') && w.includes('ECONNREFUSED'))).toBe(true);
    expect(verboseLines.some((l) => l.includes('[verbose][google]'))).toBe(true);
    expect(logs).toHaveLength(1);

    // Transient failure retry: Google fails once then succeeds on retry; YouTube fails permanently; Telegram succeeds
    let googleCalls = 0;
    const partialFetch = vi.fn(async (url: string) => {
      if (url.includes('google.com/search')) {
        googleCalls += 1;
        if (googleCalls === 1) throw fetchErr;
        return mockResp(GOOGLE_PUBLIC_HTML);
      }
      if (url.includes('youtube.com')) {
        throw fetchErr;
      }
      if (url.includes('t.me/s/')) {
        return mockResp(TG_PUBLIC_PREVIEW_HTML);
      }
      return mockResp('', 404);
    });

    const partialReport = (await runBatchActionCli(
      ['factory', 'discover', '--exam', 'tahsili', '--section', 'physics', '--limit', '1', '--dry-run'],
      {
        fetchFn: partialFetch,
        env: {},
        rateLimitMs: 0,
        log: () => {},
      }
    )) as {
      dbWrites: number;
      extractedPatternCards: number;
      warnings: string[];
    };

    expect(partialReport.dbWrites).toBe(0);
    expect(partialReport.extractedPatternCards).toBeGreaterThan(0);
    expect(partialReport.warnings.some((w) => w.includes('[youtube]'))).toBe(true);
  });

  it('uses verified real Telegram handles, parses nested t.me/s HTML, drops dead handles, unwraps Google /url?q=, and supports YouTube ASR transcript fallback', async () => {
    const seedSlugs = KNOWN_PUBLIC_TELEGRAM_SEEDS.map((s) => s.slug);
    for (const h of [
      'dabour_qudurat_tahsili',
      'wameedphysics',
      'noonksa',
      'darbmadarik',
      'Ghasham22',
      'khawarezmia18',
      'FaaltrainOfficial',
      'QudratEngineering',
      'QuizT7sile',
      'sarakh4f',
    ]) {
      expect(seedSlugs).toContain(h);
    }

    const nestedTgHtml = `
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="wameedphysics/901">
          <div class="tgme_widget_message_bubble">
            <div class="tgme_widget_message_text js-message_text" dir="auto">
              <b>سؤال فيزياء:</b> موجة ترددها 5 هرتز وطولها الموجي 2 متر، ما سرعتها؟<br/>
              أ) 10 م/ث<br/>ب) 2.5 م/ث<br/>ج) 7 م/ث<br/>د) 0.4 م/ث<br/>الإجابة: أ
            </div>
            <div class="tgme_widget_message_footer"><time datetime="2026-12-27T14:00:00Z"></time></div>
          </div>
        </div>
      </div>
    `;
    const deadTgHtml = '<html><body>If you have <strong>Telegram</strong>, you can contact @deadhandle right away.</body></html>';

    const tgRes = await discoverTelegramPublicChannels(['wameedphysics', 'dead_channel_xyz'], {
      rateLimitMs: 0,
      fetchFn: vi.fn(async (url: string) =>
        url.includes('wameedphysics') ? mockResp(nestedTgHtml) : mockResp(deadTgHtml)
      ),
    });
    expect(tgRes.postsByChannel.wameedphysics).toBe(1);
    expect(tgRes.deadChannels).toContain('dead_channel_xyz');
    expect(tgRes.rawItems).toHaveLength(1);

    // Google blocked/consent page returns 0 candidates honestly
    const googleBlocked = await discoverViaGoogle([{ query: 'تجميعات فيزياء', skillSlug: 'phys_11_09' }], {
      env: {},
      rateLimitMs: 0,
      fetchFn: vi.fn(async () => mockResp('<html>Our systems have detected unusual traffic /sorry/</html>')),
    });
    expect(googleBlocked.candidates).toHaveLength(0);
    expect(googleBlocked.warnings.some((w) => w.includes('blocked/consent'))).toBe(true);

    // YouTube ASR fallback + transcriptSuccessRate
    const ytRes = await discoverYouTubeSources([{ query: 'الموجات فيزياء', skillSlug: 'phys_11_09' }], {
      env: {},
      rateLimitMs: 0,
      fetchFn: vi.fn(async (url: string) => {
        if (url.includes('youtube.com/results')) return mockResp(YT_PUBLIC_HTML);
        if (url.includes('kind=asr') && url.includes('lang=ar')) return mockResp(YT_TIMEDTEXT_XML);
        return mockResp('', 404);
      }),
    });
    expect(ytRes.transcriptStats).toEqual({ attempted: 1, succeeded: 1, successRate: 1 });
    expect(ytRes.rawItems).toHaveLength(1);
  });

  it('parses Telegram polls, generates numerically verified original siblings, regenerates on high similarity, and supports mocked Gemini LLM', async () => {
    // 1. Telegram poll parsing fixture
    const pollHtml = `
      <div class="tgme_widget_message" data-post="wameedphysics/990" data-correct-option="0">
        <div class="tgme_widget_message_poll">
          <div class="tgme_widget_message_poll_question">موجة ترددها 5 هرتز وطولها الموجي 3 متر، ما سرعتها؟</div>
          <div class="tgme_widget_message_poll_option"><div class="tgme_widget_message_poll_option_text">15 م/ث</div></div>
          <div class="tgme_widget_message_poll_option"><div class="tgme_widget_message_poll_option_text">8 م/ث</div></div>
          <div class="tgme_widget_message_poll_option"><div class="tgme_widget_message_poll_option_text">1.67 م/ث</div></div>
          <div class="tgme_widget_message_poll_option"><div class="tgme_widget_message_poll_option_text">0.6 م/ث</div></div>
        </div>
        <time datetime="2026-12-27T15:00:00Z"></time>
      </div>
    `;
    const pollPosts = parseTelegramPublicPreviewHtml(pollHtml, 'wameedphysics');
    expect(pollPosts).toHaveLength(1);
    expect(pollPosts[0].poll?.options).toHaveLength(4);
    expect(pollPosts[0].poll?.correctOptionIndex).toBe(0);

    // 2. Deterministic original sibling generation + numeric recomputation + figure
    const sourceRaw = {
      rawId: 'poll-990',
      provenance: {
        sourceId: 'discovered-tg-wameedphysics',
        sourceType: 'telegram' as const,
        sourceName: 't.me/wameedphysics',
        sourceRef: 'tg:wameedphysics/990',
        retrievedAt: '2026-12-27T15:00:00Z',
      },
      stem: pollPosts[0].poll!.question,
      options: { A: '15 م/ث', B: '8 م/ث', C: '1.67 م/ث', D: '0.6 م/ث' },
      answer: 'A' as const,
    };

    const gen = await generateOriginalSiblingWithRetry(sourceRaw, { seedIndex: 2, env: {} });
    expect(gen.status).toBe('generated_ready');
    expect(gen.generatorMode).toBe('deterministic');
    expect(gen.similarityToSource).toBeLessThan(0.72);
    expect(gen.card.skillConfidence).toBeGreaterThanOrEqual(0.65);
    expect(gen.card.diagramSvg).toContain('<svg');

    // 3. Similarity regeneration: attempt 0 forced verbatim -> regenerates on attempt 1 and succeeds
    const regen = await generateOriginalSiblingWithRetry(sourceRaw, {
      seedIndex: 2,
      env: {},
      forceStemForTest: (attempt) => (attempt === 0 ? sourceRaw.stem : undefined),
    });
    expect(regen.attempts).toBe(2);
    expect(regen.status).toBe('generated_ready');

    // All 3 attempts forced verbatim -> quarantined after 3 tries
    const quarantinedSim = await generateOriginalSiblingWithRetry(sourceRaw, {
      seedIndex: 2,
      env: {},
      forceStemForTest: () => sourceRaw.stem,
    });
    expect(quarantinedSim.attempts).toBe(3);
    expect(quarantinedSim.status).toBe('quarantined');
    expect(quarantinedSim.quarantineReasons.some((r) => r.includes('TOO_SIMILAR_AFTER_3_TRIES'))).toBe(true);

    // 4. Non-calculable biology skill: warns when GEMINI_API_KEY absent; succeeds with mocked Gemini API
    const bioRaw = {
      ...sourceRaw,
      rawId: 'bio-1',
      stem: 'ما وظيفة الميتوكندريا داخل الخلية الحية؟',
      subjectHint: 'biology' as const,
    };
    const noKeyBio = await generateOriginalSiblingWithRetry(bioRaw, { seedIndex: 0, env: {} });
    expect(noKeyBio.status).toBe('quarantined');
    expect(noKeyBio.warnings.some((w) => w.includes('GEMINI_API_KEY'))).toBe(true);

    const mockedGeminiFetch = vi.fn(async () =>
      mockResp(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      stem: 'في درس تركيب الخلية والوراثة، أي عضية تنتج طاقة ATP عبر التنفس الخلوي داخل الخلية؟',
                      options: { A: 'الميتوكندريا', B: 'الريبوسومات', C: 'جهاز جولجي', D: 'الفجوة العصارية' },
                      answer: 'A',
                      explanation: 'الميتوكندريا هي مصنع الطاقة في الخلية الحية.',
                      triggerHint: 'اربط إنتاج ATP مباشرةً بالميتوكندريا.',
                      distractorMap: {
                        B: 'الريبوسومات تصنع البروتين.',
                        C: 'جهاز جولجي يعدل البروتينات.',
                        D: 'الفجوة تخزن الماء والأملاح.',
                      },
                      subject: 'biology',
                      grade: 10,
                    }),
                  },
                ],
              },
            },
          ],
        })
      )
    );
    const geminiBio = await generateOriginalSiblingWithRetry(bioRaw, {
      seedIndex: 0,
      env: { GEMINI_API_KEY: 'mock-gemini-key' },
      fetchFn: mockedGeminiFetch,
    });
    expect(geminiBio.generatorMode).toBe('gemini_llm');
    expect(geminiBio.status).toBe('generated_ready');
    expect(geminiBio.card.skillSlug).toBe('bio_10_01');
  });
});
