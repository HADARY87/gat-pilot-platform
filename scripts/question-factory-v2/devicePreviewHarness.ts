import type { QuestionCard } from './types';

export type PreviewViewportWidth = 360 | 768 | 1280;

export interface PreviewLayoutConfig {
  stickyButtonHeightPx?: number;
  containerPaddingX?: number;
  bottomSafePaddingPx?: number;
  forceOverflowWidthPx?: number;
}

export interface ViewportCheckResult {
  viewportWidth: PreviewViewportWidth;
  direction: 'rtl' | 'ltr';
  optionDClearsStickyButton: boolean;
  diagramLegible: boolean;
  hasHorizontalScroll: boolean;
  effectiveDiagramWidthPx: number | null;
  effectiveMinFontPx: number | null;
  passed: boolean;
  html: string;
}

export interface DevicePreviewReport {
  rawId: string;
  allPassed: boolean;
  viewports: ViewportCheckResult[];
}

function parseSvgMetrics(svg: string): { viewBoxWidth: number; minFontSize: number } {
  const vbMatch = svg.match(/viewBox="0\s+0\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)"/);
  const viewBoxWidth = vbMatch ? Number.parseFloat(vbMatch[1]) : 400;

  const fontSizes = Array.from(svg.matchAll(/font-size="(\d+(?:\.\d+)?)"/g)).map((m) =>
    Number.parseFloat(m[1])
  );
  const minFontSize = fontSizes.length > 0 ? Math.min(...fontSizes) : 11;
  return { viewBoxWidth, minFontSize };
}

export function renderStagedQuestionHtml(
  card: QuestionCard,
  viewportWidth: PreviewViewportWidth,
  config: PreviewLayoutConfig = {}
): string {
  const dir = card.subject === 'step' ? 'ltr' : 'rtl';
  const padX = config.containerPaddingX ?? 16;
  const stickyH = config.stickyButtonHeightPx ?? 64;
  const bottomSafe = config.bottomSafePaddingPx ?? stickyH + 32;
  const diagramWrapperStyle = config.forceOverflowWidthPx
    ? `width:${config.forceOverflowWidthPx}px;overflow:visible`
    : 'width:100%;max-width:100%;overflow:hidden';

  return `<!doctype html>
<html lang="${dir === 'ltr' ? 'en' : 'ar'}" dir="${dir}">
<head><meta charset="utf-8"/><meta name="viewport" content="width=${viewportWidth}, initial-scale=1"/></head>
<body style="margin:0;max-width:${viewportWidth}px;overflow-x:clip;padding:16px ${padX}px ${bottomSafe}px">
  <main data-viewport="${viewportWidth}">
    <p data-testid="stem">${card.stem}</p>
    ${card.diagramSvg ? `<div data-testid="diagram" style="${diagramWrapperStyle}">${card.diagramSvg}</div>` : ''}
    <div data-testid="options" style="display:flex;flex-direction:column;gap:12px">
      <button data-option="A">${card.options.A}</button>
      <button data-option="B">${card.options.B}</button>
      <button data-option="C">${card.options.C}</button>
      <button data-option="D">${card.options.D}</button>
    </div>
  </main>
  <footer data-testid="sticky-action" style="position:fixed;bottom:0;left:0;right:0;height:${stickyH}px">
    <button type="button">تأكيد الإجابة</button>
  </footer>
</body>
</html>`;
}

export function evaluateQuestionDevicePreview(
  card: QuestionCard,
  config: PreviewLayoutConfig = {}
): DevicePreviewReport {
  const widths: ReadonlyArray<PreviewViewportWidth> = [360, 768, 1280];
  const padX = config.containerPaddingX ?? 16;
  const stickyH = config.stickyButtonHeightPx ?? 64;
  const bottomSafe = config.bottomSafePaddingPx ?? stickyH + 32;
  const dir = card.subject === 'step' ? 'ltr' : 'rtl';

  const viewports: ViewportCheckResult[] = widths.map((viewportWidth) => {
    const html = renderStagedQuestionHtml(card, viewportWidth, config);
    const availableWidth = viewportWidth - padX * 2;
    const optionDClearsStickyButton = bottomSafe >= stickyH + 16;

    let effectiveDiagramWidthPx: number | null = null;
    let effectiveMinFontPx: number | null = null;
    let diagramLegible = true;
    let hasHorizontalScroll = false;

    if (config.forceOverflowWidthPx && config.forceOverflowWidthPx > viewportWidth) {
      hasHorizontalScroll = true;
    }

    if (card.diagramSvg) {
      const { viewBoxWidth, minFontSize } = parseSvgMetrics(card.diagramSvg);
      const renderedWidth = config.forceOverflowWidthPx ?? Math.min(viewBoxWidth, availableWidth);
      effectiveDiagramWidthPx = renderedWidth;
      const scale = renderedWidth / viewBoxWidth;
      effectiveMinFontPx = Number((minFontSize * scale).toFixed(2));
      diagramLegible = renderedWidth >= 280 && effectiveMinFontPx >= 8.0;
      if (renderedWidth > availableWidth) {
        hasHorizontalScroll = true;
      }
    }

    const passed = optionDClearsStickyButton && diagramLegible && !hasHorizontalScroll;

    return {
      viewportWidth,
      direction: dir,
      optionDClearsStickyButton,
      diagramLegible,
      hasHorizontalScroll,
      effectiveDiagramWidthPx,
      effectiveMinFontPx,
      passed,
      html,
    };
  });

  return {
    rawId: card.rawId,
    allPassed: viewports.every((v) => v.passed),
    viewports,
  };
}
