import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildFullPath,
  clearNavScroll,
  clearViewState,
  createReturnState,
  getDeepLinkParent,
  goBackOneStep,
  hasInAppHistoryEntry,
  readNavScroll,
  readViewState,
  resolveBackTarget,
  saveNavScroll,
  saveViewState,
} from '../../src/lib/backNavigation';

function installBrowserMocks(initialIdx = 0, initialScrollY = 0) {
  const sessionMap = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return sessionMap.size;
    },
    clear: () => sessionMap.clear(),
    getItem: (k: string) => sessionMap.get(k) ?? null,
    key: (i: number) => [...sessionMap.keys()][i] ?? null,
    removeItem: (k: string) => {
      sessionMap.delete(k);
    },
    setItem: (k: string, v: string) => {
      sessionMap.set(k, String(v));
    },
  };

  const mockWindow = {
    scrollY: initialScrollY,
    scrollTo: vi.fn((arg: { top?: number } | number) => {
      mockWindow.scrollY = typeof arg === 'number' ? arg : (arg?.top ?? 0);
    }),
    requestAnimationFrame: (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    },
    sessionStorage: mockStorage,
    history: {
      state: { idx: initialIdx },
      length: initialIdx + 1,
    },
  };

  vi.stubGlobal('window', mockWindow);
  return mockWindow;
}

describe('Platform-wide Back Button Rule & Transition Matrix', () => {
  beforeEach(() => {
    installBrowserMocks(0, 0);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('deep-link fallback always resolves exactly one level up (never home jump on nested routes)', () => {
    expect(getDeepLinkParent('/labs/phys-lens')).toBe('/dashboard');
    expect(getDeepLinkParent('/practice/daily-plan')).toBe('/dashboard');
    expect(getDeepLinkParent('/practice/diagnostic')).toBe('/dashboard');
    expect(getDeepLinkParent('/practice/cbt')).toBe('/dashboard');
    expect(getDeepLinkParent('/practice/sprint')).toBe('/dashboard');
    expect(getDeepLinkParent('/mistakes')).toBe('/dashboard');
    expect(getDeepLinkParent('/admin')).toBe('/dashboard');
    expect(getDeepLinkParent('/dashboard')).toBe('/tracks');
    expect(getDeepLinkParent('/skills/waves')).toBe('/skills');
    expect(getDeepLinkParent('/skills')).toBe('/');
    expect(getDeepLinkParent('/diagnostic')).toBe('/');
    expect(getDeepLinkParent('/pricing')).toBe('/');
    expect(getDeepLinkParent('/privacy')).toBe('/');
    expect(getDeepLinkParent('/guarantee')).toBe('/');
  });

  it('Matrix 1: Question -> Skill View -> Back preserves question index, selected answer, feedback, timer, scroll', () => {
    const mockWin = installBrowserMocks(2, 420);
    const quizKey = 'quiz_snapshot:phys:daily_plan';
    saveViewState(quizKey, {
      questionId: 'q-idx-3',
      currentIndex: 2,
      selectedOption: 'C',
      feedbackVisible: true,
      elapsedSec: 37,
      scrollY: mockWin.scrollY,
    });
    saveNavScroll('/practice/daily-plan', mockWin.scrollY);

    const quizLoc = { pathname: '/practice/daily-plan', search: '', state: null };
    const forwardState = createReturnState(quizLoc, 'العودة إلى السؤال', {
      openFoundationSkillId: 'skill-c15',
    });
    expect(forwardState.returnTo).toBe('/practice/daily-plan');
    expect(forwardState.returnLabel).toBe('العودة إلى السؤال');

    // Now simulate clicking Back inside Skill View (in-app history idx = 3 > 0)
    mockWin.history.state = { idx: 3 };
    const navigate = vi.fn();
    goBackOneStep(navigate, {
      pathname: '/dashboard',
      search: '?skill=skill-c15&stage=foundation',
      state: forwardState,
    });
    expect(navigate).toHaveBeenCalledWith(-1);

    // Restored quiz state matches 100%
    const restored = readViewState<Record<string, unknown>>(quizKey);
    expect(restored).toEqual({
      questionId: 'q-idx-3',
      currentIndex: 2,
      selectedOption: 'C',
      feedbackVisible: true,
      elapsedSec: 37,
      scrollY: 420,
    });
    expect(readNavScroll('/practice/daily-plan')).toBe(420);
  });

  it('Matrix 2: Question/Foundation/Notebook -> Lab -> Back returns to exact opener; deep-link falls back to /dashboard', () => {
    const mockWin = installBrowserMocks(3, 280);
    const navigate = vi.fn();

    // Case 2a: opened from QuizSessionPage
    const fromQuiz = createReturnState({ pathname: '/practice/daily-plan', search: '' }, 'العودة إلى السؤال');
    goBackOneStep(navigate, { pathname: '/labs/phys-lens', search: '', state: fromQuiz });
    expect(navigate).toHaveBeenLastCalledWith(-1);

    // Case 2b: opened from SkillCapsuleJourney questions stage
    const fromCapsule = createReturnState(
      { pathname: '/dashboard', search: '?skill=skill-c12&stage=questions' },
      'العودة إلى السؤال'
    );
    expect(fromCapsule.returnTo).toBe('/dashboard?skill=skill-c12&stage=questions');
    goBackOneStep(navigate, { pathname: '/labs/phys-wave', search: '', state: fromCapsule });
    expect(navigate).toHaveBeenLastCalledWith(-1);

    // Case 2c: opened from direct deep-link (no in-app history, idx = 0)
    mockWin.history.state = { idx: 0 };
    goBackOneStep(navigate, { pathname: '/labs/phys-ohm', search: '', state: null });
    expect(navigate).toHaveBeenLastCalledWith('/dashboard', { replace: true });
  });

  it('Matrix 3: Foundation -> Practice -> Back returns to Foundation (both in-capsule and full drill)', () => {
    const mockWin = installBrowserMocks(2, 310);
    const navigate = vi.fn();

    // Save foundation scroll before stepping into practice
    saveNavScroll('capsule_scroll:tahsili:skill-c20:foundation', mockWin.scrollY);
    expect(hasInAppHistoryEntry()).toBe(true);

    // In-capsule step back from ?stage=questions -> ?stage=foundation
    goBackOneStep(
      navigate,
      { pathname: '/dashboard', search: '?skill=skill-c20&stage=questions', state: null },
      '/dashboard?skill=skill-c20&stage=foundation'
    );
    expect(navigate).toHaveBeenLastCalledWith(-1);
    expect(readNavScroll('capsule_scroll:tahsili:skill-c20:foundation')).toBe(310);

    // Full drill deep-link fallback with returnTo points strictly to foundation card
    mockWin.history.state = { idx: 0 };
    goBackOneStep(navigate, {
      pathname: '/practice/daily-plan',
      search: '',
      state: {
        returnTo: '/dashboard?skill=skill-c20&stage=foundation',
        returnLabel: 'العودة إلى بطاقة التأسيس',
      },
    });
    expect(navigate).toHaveBeenLastCalledWith('/dashboard?skill=skill-c20&stage=foundation', {
      replace: true,
    });
  });

  it('Matrix 4: Mistake Notebook -> Question -> Back restores tab, filter, expanded cards, and scroll position', () => {
    const mockWin = installBrowserMocks(2, 690);
    const viewKey = 'mistakes_view:tahsili';
    const scrollKey = 'mistakes_scroll:tahsili';

    saveViewState(viewKey, {
      activeTab: 'recovery',
      filter: 'active',
      expandedQuestionIds: ['q-101', 'q-205'],
    });
    saveNavScroll(scrollKey, mockWin.scrollY);

    const navigate = vi.fn();
    // Exiting review session pops ?review=1 back to /mistakes
    goBackOneStep(navigate, { pathname: '/mistakes', search: '?review=1&q=q-101', state: null }, '/mistakes');
    expect(navigate).toHaveBeenCalledWith(-1);

    expect(readViewState(viewKey)).toEqual({
      activeTab: 'recovery',
      filter: 'active',
      expandedQuestionIds: ['q-101', 'q-205'],
    });
    expect(readNavScroll(scrollKey)).toBe(690);

    clearViewState(viewKey);
    clearNavScroll(scrollKey);
    expect(readViewState(viewKey)).toBeNull();
    expect(readNavScroll(scrollKey)).toBeNull();
  });

  it('Matrix 5 & 6: CBT-exit and Diagnostic-exit return one step cleanly and reject unsafe returnTo URLs', () => {
    const mockWin = installBrowserMocks(1, 0);
    const navigate = vi.fn();

    // CBT-exit from in-app history -> navigate(-1)
    goBackOneStep(navigate, { pathname: '/practice/cbt', search: '', state: null }, '/dashboard');
    expect(navigate).toHaveBeenLastCalledWith(-1);

    // CBT deep-link fallback -> /dashboard (never '/')
    mockWin.history.state = { idx: 0 };
    goBackOneStep(navigate, { pathname: '/practice/cbt', search: '', state: null });
    expect(navigate).toHaveBeenLastCalledWith('/dashboard', { replace: true });

    // Diagnostic running -> setup (in-app history)
    mockWin.history.state = { idx: 2 };
    goBackOneStep(navigate, { pathname: '/diagnostic', search: '?phase=running', state: null }, '/diagnostic');
    expect(navigate).toHaveBeenLastCalledWith(-1);

    // Diagnostic setup deep-link -> '/' (one level up)
    mockWin.history.state = { idx: 0 };
    goBackOneStep(navigate, { pathname: '/diagnostic', search: '', state: null });
    expect(navigate).toHaveBeenLastCalledWith('/', { replace: true });

    // Open-redirect safety check
    expect(resolveBackTarget({ returnTo: '//evil.com/phish' }, '/labs/x')).toBe('/dashboard');
    expect(resolveBackTarget({ returnTo: 'https://evil.com' }, '/labs/x')).toBe('/dashboard');
    expect(buildFullPath({ pathname: '/dashboard', search: '?skill=abc&stage=foundation' })).toBe(
      '/dashboard?skill=abc&stage=foundation'
    );
  });

  it('static source guard: zero dead /practice redirects or hardcoded home jumps in core back buttons', () => {
    const mistakesSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/mistakes/MistakeNotebookPage.tsx'),
      'utf8'
    );
    expect(mistakesSrc).not.toContain("navigate('/practice',");
    expect(mistakesSrc).toContain("navigate('/practice/daily-plan'");

    const labLinkSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/labs/LabShortcutLink.tsx'),
      'utf8'
    );
    expect(labLinkSrc).toContain('createReturnState');

    const labsHubSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/labs/LabsHubPage.tsx'),
      'utf8'
    );
    expect(labsHubSrc).toContain('goBackOneStep');

    const quizSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/quiz-engine/QuizSessionPage.tsx'),
      'utf8'
    );
    expect(quizSrc).toContain('handleBackOneStep');
    expect(quizSrc).toContain('handleOpenFoundationFromQuestion');
    expect(quizSrc).toContain('scrollY');

    const dashSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/dashboard/DashboardPage.tsx'),
      'utf8'
    );
    expect(dashSrc).toContain('handleCapsuleStageChange');
    expect(dashSrc).toContain('handleExitSkillCapsule');

    const cbtSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/cbt-simulator/CbtSimulatorPage.tsx'),
      'utf8'
    );
    expect(cbtSrc).toContain('handleExitCbt');

    const diagSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/diagnostic/PublicDiagnosticPage.tsx'),
      'utf8'
    );
    expect(diagSrc).toContain('handleDiagnosticBack');
    expect(diagSrc).toContain('?phase=running');
  });
});
