import React, { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, FlaskConical } from 'lucide-react';
import { createReturnState } from '../../lib/backNavigation';
import { resolveSkillLab } from '../quiz-engine/labs/registry';

export interface LabShortcutLinkProps {
  track?: string | null;
  conceptId?: string | null;
  skillId?: string | null;
  skillTitle?: string | null;
  skillSlug?: string | null;
  subject?: string | null;
  returnLabel?: string;
  onBeforeOpen?: () => void;
}

/**
 * Lightweight, zero-clutter link shown ONLY for skills that have a genuine
 * standalone interactive lab in `/labs/:labId`.
 * Carries `returnTo` state and flushes caller state before navigating so
 * both in-app Back and browser Back return to the exact originating screen.
 */
export const LabShortcutLink: React.FC<LabShortcutLinkProps> = ({
  track,
  conceptId,
  skillId,
  skillTitle,
  skillSlug,
  subject,
  returnLabel = 'العودة إلى السؤال',
  onBeforeOpen,
}) => {
  const location = useLocation();
  const lab = useMemo(
    () =>
      resolveSkillLab({
        track,
        conceptId,
        skillId,
        skillTitle,
        skillSlug,
        subject,
      }),
    [track, conceptId, skillId, skillTitle, skillSlug, subject]
  );

  if (!lab) return null;

  return (
    <Link
      to={`/labs/${lab.id}`}
      state={createReturnState(location, returnLabel)}
      onClick={() => onBeforeOpen?.()}
      className="mt-2.5 inline-flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/75 px-3 py-2 text-xs font-bold text-emerald-900 transition hover:border-emerald-300 hover:bg-emerald-50 sm:text-sm"
    >
      <span className="flex min-w-0 items-center gap-2">
        <FlaskConical className="h-4 w-4 shrink-0 text-[#059669]" aria-hidden="true" />
        <span className="truncate">جرّب «{lab.titleAr}» في المختبر</span>
      </span>
      <ArrowLeft className="h-4 w-4 shrink-0 text-[#059669]" aria-hidden="true" />
    </Link>
  );
};
