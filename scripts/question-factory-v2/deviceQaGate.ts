import {
  evaluateQuestionDevicePreview,
  type PreviewLayoutConfig,
  type PreviewViewportWidth,
} from './devicePreviewHarness';
import type { QuestionCard } from './types';

export interface DeviceQaFailure {
  rawId: string;
  failedViewports: PreviewViewportWidth[];
  reasons: string[];
}

export interface DeviceQaGateResult {
  passed: boolean;
  checkedCards: number;
  viewportsChecked: ReadonlyArray<PreviewViewportWidth>;
  failures: DeviceQaFailure[];
}

export function runDeviceQaGate(
  cards: ReadonlyArray<QuestionCard>,
  config: PreviewLayoutConfig = {}
): DeviceQaGateResult {
  const failures: DeviceQaFailure[] = [];

  for (const card of cards) {
    const expectedDir: 'rtl' | 'ltr' = card.subject === 'step' ? 'ltr' : 'rtl';
    const report = evaluateQuestionDevicePreview(card, config);
    const failedViewports: PreviewViewportWidth[] = [];
    const reasons: string[] = [];

    for (const vp of report.viewports) {
      const vpReasons: string[] = [];
      if (!vp.optionDClearsStickyButton) vpReasons.push(`sticky button overlaps option D at ${vp.viewportWidth}px`);
      if (!vp.diagramLegible) vpReasons.push(`diagram illegible at ${vp.viewportWidth}px`);
      if (vp.hasHorizontalScroll) vpReasons.push(`horizontal scroll detected at ${vp.viewportWidth}px`);
      if (vp.direction !== expectedDir) {
        vpReasons.push(`wrong direction '${vp.direction}' (expected '${expectedDir}') at ${vp.viewportWidth}px`);
      }

      if (vpReasons.length > 0) {
        failedViewports.push(vp.viewportWidth);
        reasons.push(...vpReasons);
      }
    }

    if (failedViewports.length > 0) {
      failures.push({ rawId: card.rawId, failedViewports, reasons });
    }
  }

  return {
    passed: failures.length === 0,
    checkedCards: cards.length,
    viewportsChecked: [360, 768, 1280],
    failures,
  };
}
