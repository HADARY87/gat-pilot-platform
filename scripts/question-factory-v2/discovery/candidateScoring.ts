import { SourceRegistry } from '../sourceRegistry';
import type { ExamKey, SourceRegistryEntry, SourceType } from '../types';
import type { DiscoveredCandidate } from './googleDiscovery';

export interface ScoredCandidate {
  candidate: DiscoveredCandidate;
  canonicalKey: string;
  scores: {
    freshness: number;
    relevance: number;
    graphicalContent: number;
    questionDensity: number;
    total: number;
  };
  decision: 'registered_dry_run' | 'quarantined';
  quarantineReason?: string;
}

export interface CandidateScoringResult {
  scored: ScoredCandidate[];
  registeredSources: SourceRegistryEntry[];
  quarantinedCandidates: ScoredCandidate[];
  dedupedCount: number;
}

const RESTRICTED_RIGHTS_PATTERN = /(all rights reserved|paid course only|drm|do not distribute|ممنوع النشر|مدفوع حصرياً)/i;
const GRAPHICAL_CUE_PATTERN = /(شكل|رسم|دائرة|مرآة|عدسة|موجة|منحنى|جدول|graph|figure|diagram|circuit|wave)/i;
const QUESTION_DENSITY_PATTERN = /(تجميعات|أسئلة|كويز|اختبار|سؤال|أ\)|ب\)|quiz|questions|mcq)/i;

export function canonicalizeCandidateKey(c: DiscoveredCandidate): string {
  if (c.platform === 'telegram' && c.channelSlug) {
    return `tg:${c.channelSlug.toLowerCase()}`;
  }
  try {
    const parsed = new URL(c.url);
    parsed.hash = '';
    const v = parsed.searchParams.get('v');
    if (v && parsed.hostname.includes('youtube.com')) {
      return `yt:${v}`;
    }
    return `${parsed.hostname.toLowerCase()}${parsed.pathname.replace(/\/+$/, '').toLowerCase()}`;
  } catch {
    return c.url.trim().toLowerCase();
  }
}

function mapPlatformToSourceType(platform: DiscoveredCandidate['platform']): SourceType {
  if (platform === 'youtube') return 'youtube';
  if (platform === 'telegram') return 'telegram';
  return 'web';
}

export function scoreAndRegisterCandidates(
  candidates: ReadonlyArray<DiscoveredCandidate>,
  registry: SourceRegistry,
  options: { exam: ExamKey; section: string; minScore?: number }
): CandidateScoringResult {
  const minScore = options.minScore ?? 55;
  const seenKeys = new Set<string>();
  const scored: ScoredCandidate[] = [];
  const registeredSources: SourceRegistryEntry[] = [];
  const quarantinedCandidates: ScoredCandidate[] = [];
  let dedupedCount = 0;

  for (const c of candidates) {
    const canonicalKey = canonicalizeCandidateKey(c);
    if (seenKeys.has(canonicalKey)) {
      dedupedCount += 1;
      continue;
    }
    seenKeys.add(canonicalKey);

    const hay = `${c.title} ${c.snippet} ${c.channelName ?? ''}`;
    const freshness = c.publishedAt && c.publishedAt >= '2026-01-01' ? 25 : 15;
    const relevance = hay.length >= 12 ? 30 : 10;
    const graphicalContent = GRAPHICAL_CUE_PATTERN.test(hay) ? 20 : 8;
    const questionDensity = QUESTION_DENSITY_PATTERN.test(hay) ? 25 : 10;
    const total = Math.min(100, freshness + relevance + graphicalContent + questionDensity);

    let decision: ScoredCandidate['decision'] = 'registered_dry_run';
    let quarantineReason: string | undefined;

    if (RESTRICTED_RIGHTS_PATTERN.test(hay)) {
      decision = 'quarantined';
      quarantineReason = 'RIGHTS_UNCLEAR: restricted/paid copyright signal detected.';
    } else if (total < minScore) {
      decision = 'quarantined';
      quarantineReason = `LOW_SCORE: score ${total} < minimum ${minScore}.`;
    }

    const entry: ScoredCandidate = {
      candidate: c,
      canonicalKey,
      scores: { freshness, relevance, graphicalContent, questionDensity, total },
      decision,
      quarantineReason,
    };
    scored.push(entry);

    if (decision === 'quarantined') {
      quarantinedCandidates.push(entry);
    } else {
      const regEntry = registry.register({
        id: `disc-${canonicalKey.replace(/[^a-z0-9_-]/gi, '-').slice(0, 40)}`,
        type: mapPlatformToSourceType(c.platform),
        exam: options.exam,
        section: options.section,
        skillsCovered: [c.skillSlug],
        name: c.channelName ?? c.title,
        url: c.url,
        rightsNote: 'pattern/mimicry reference only, no verbatim copying',
        updateCadence: 'weekly',
        lastChecked: null,
        enabled: true, // enabled for dry-run discovery only
      });
      registeredSources.push(regEntry);
    }
  }

  scored.sort((a, b) => b.scores.total - a.scores.total);
  return { scored, registeredSources, quarantinedCandidates, dedupedCount };
}
