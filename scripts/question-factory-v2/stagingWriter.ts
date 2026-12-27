import type {
  ProcessedItem,
  PublishApproval,
  PublishBatchResult,
  StagingQuestionRow,
  StagingWriteResult,
  StagingWriter,
} from './types';

export interface StagingIdResolver {
  examId: string;
  sectionIdForSkill: (skillSlug: string) => string;
  skillIdForSkill: (skillSlug: string) => string;
}

interface StoredStagingRow {
  row: StagingQuestionRow;
  published: boolean;
  retiredAt: string | null;
}

function sqlStr(value: string | null): string {
  if (value === null) return 'NULL';
  return `'${value.replace(/'/g, "''")}'`;
}

export function buildStagingInsertSqlPreview(row: StagingQuestionRow): string {
  return [
    'INSERT INTO public.questions (',
    '  exam_id, section_id, skill_id, subject, grade_level, concept_id, cognitive_mode,',
    '  question_type, difficulty_level, target_time_sec, stem_ar, option_a, option_b,',
    '  option_c, option_d, correct_option, explanation_ar, core_solution, trigger_hint,',
    '  distractor_map, media_rel_path, diagram_svg, batch_id, is_active, is_published,',
    '  retired_at, content_hash',
    ') VALUES (',
    `  ${sqlStr(row.exam_id)}, ${sqlStr(row.section_id)}, ${sqlStr(row.skill_id)},`,
    `  ${sqlStr(row.subject)}, ${row.grade_level ?? 'NULL'}, ${sqlStr(row.concept_id)}, ${sqlStr(row.cognitive_mode)},`,
    `  ${sqlStr(row.question_type)}, ${row.difficulty_level}, ${row.target_time_sec},`,
    `  ${sqlStr(row.stem_ar)}, ${sqlStr(row.option_a)}, ${sqlStr(row.option_b)}, ${sqlStr(row.option_c)}, ${sqlStr(row.option_d)},`,
    `  ${sqlStr(row.correct_option)}, ${sqlStr(row.explanation_ar)}, ${sqlStr(row.core_solution)}, ${sqlStr(row.trigger_hint)},`,
    `  ${sqlStr(JSON.stringify(row.distractor_map))}::jsonb, ${sqlStr(row.media_rel_path)}, ${sqlStr(row.diagram_svg)},`,
    `  ${sqlStr(row.batch_id)}, FALSE, FALSE, NULL, ${sqlStr(row.content_hash)}`,
    ') ON CONFLICT (content_hash) DO NOTHING;',
  ].join('\n');
}

export class InMemoryStagingWriter implements StagingWriter {
  private readonly byHash = new Map<string, StoredStagingRow>();
  private readonly quarantinedByBatch = new Map<string, number>();

  constructor(private readonly resolver: StagingIdResolver) {}

  async writeStaging(batchId: string, items: ProcessedItem[]): Promise<StagingWriteResult> {
    if (!batchId.trim()) throw new Error('batchId is required');
    let insertedCount = 0;
    let skippedDuplicateCount = 0;
    let blockedCount = 0;

    for (const item of items) {
      if (item.status !== 'staged_ready' || !item.card.answer) {
        blockedCount += 1;
        if (item.status === 'quarantined') {
          this.quarantinedByBatch.set(batchId, (this.quarantinedByBatch.get(batchId) ?? 0) + 1);
        }
        continue;
      }

      if (this.byHash.has(item.card.contentHash)) {
        skippedDuplicateCount += 1;
        continue;
      }

      const row: StagingQuestionRow = {
        exam_id: this.resolver.examId,
        section_id: this.resolver.sectionIdForSkill(item.card.skillSlug),
        skill_id: this.resolver.skillIdForSkill(item.card.skillSlug),
        subject: item.card.subject,
        grade_level: item.card.grade,
        concept_id: item.card.conceptId,
        cognitive_mode: item.card.cognitiveMode,
        question_type: 'mcq',
        difficulty_level: item.card.difficultyLevel,
        target_time_sec: 68,
        stem_ar: item.card.stem,
        option_a: item.card.options.A,
        option_b: item.card.options.B,
        option_c: item.card.options.C,
        option_d: item.card.options.D,
        correct_option: item.card.answer,
        explanation_ar: item.card.coreSolution,
        core_solution: item.card.coreSolution,
        trigger_hint: item.card.triggerHint,
        distractor_map: item.card.distractorMap,
        media_rel_path: null,
        diagram_svg: item.card.diagramSvg,
        batch_id: batchId,
        is_active: false,
        is_published: false,
        retired_at: null,
        content_hash: item.card.contentHash,
      };

      this.byHash.set(row.content_hash, {
        row,
        published: false,
        retiredAt: null,
      });
      insertedCount += 1;
    }

    return { batchId, insertedCount, skippedDuplicateCount, blockedCount };
  }

  async publishBatch(batchId: string, approval: PublishApproval): Promise<PublishBatchResult> {
    if (!approval.confirmed || !approval.approvedBy.trim()) {
      return {
        batchId,
        publishedCount: 0,
        status: 'blocked',
        reason: 'Explicit approval (approvedBy + confirmed=true) is required to publish a batch.',
      };
    }

    const quarantinedCount = this.quarantinedByBatch.get(batchId) ?? 0;
    if (quarantinedCount > 0) {
      return {
        batchId,
        publishedCount: 0,
        status: 'blocked',
        reason: `Batch '${batchId}' has ${quarantinedCount} quarantined item(s) pending resolution.`,
      };
    }

    let publishedCount = 0;
    for (const stored of this.byHash.values()) {
      if (stored.row.batch_id === batchId && !stored.retiredAt) {
        stored.published = true;
        publishedCount += 1;
      }
    }

    return { batchId, publishedCount, status: 'published' };
  }

  async rollbackBatch(batchId: string): Promise<{ batchId: string; rolledBackCount: number }> {
    const now = new Date().toISOString();
    let rolledBackCount = 0;
    for (const stored of this.byHash.values()) {
      if (stored.row.batch_id === batchId && !stored.retiredAt) {
        stored.published = false;
        stored.retiredAt = now;
        rolledBackCount += 1;
      }
    }
    return { batchId, rolledBackCount };
  }

  listBatch(batchId: string): ReadonlyArray<StagingQuestionRow & { published: boolean; retiredAt: string | null }> {
    const list: Array<StagingQuestionRow & { published: boolean; retiredAt: string | null }> = [];
    for (const stored of this.byHash.values()) {
      if (stored.row.batch_id === batchId) {
        list.push({ ...stored.row, published: stored.published, retiredAt: stored.retiredAt });
      }
    }
    return list;
  }
}
