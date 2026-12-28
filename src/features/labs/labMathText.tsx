import React from 'react';

const MATH_TOKEN_RE =
  /(\[f∘g\]\(x\)|\[g∘f\]\(x\)|∫\[[^\]]+\]|log_[a-zA-Z0-9]+\([^)]*\)|[A-Za-zθΔμσπ][A-Za-z0-9]*(?:_[A-Za-z0-9]+|\^(?:\([^)]+\)|[A-Za-z0-9+-]+))(?:\([^)]*\))?|\([+-]?\s*\d+(?:\.\d+)?\s*,\s*[+-]?\s*\d+(?:\.\d+)?\)|\[\s*[-+a-zA-Z0-9μσ]+\s*,\s*[-+a-zA-Z0-9μσ]+\s*\]|±\d+σ|P\(A[′']?\)|tan\(θ\)|cos\(θ\)|sin\(θ\)|f'\([^)]*\)|f\([^)]*\)|g\([^)]*\)|[a-zθΔμσ]\s*[→↔⇒=<>≤≥·∧∨]\s*[-+A-Za-z0-9√πθμσ]+|(?<![\w\u0600-\u06FF])-\d+(?:\.\d+)?°?|(?<![\w\u0600-\u06FF])\d+(?:\.\d+)?%?|(?<![\w\u0600-\u06FF])\d+°)/g;

const SCRIPT_PART_RE =
  /(∫\[([^→\]]+)→([^\]]+)\]|([A-Za-zθΔμσπΩαβγ0-9)²′']+)\^(?:\(([^)]+)\)|([A-Za-z0-9+-]+))|([A-Za-zθΔμσπ])_([A-Za-z0-9]+))/g;

function renderScriptTokens(expr: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  SCRIPT_PART_RE.lastIndex = 0;

  let match: RegExpExecArray | null = SCRIPT_PART_RE.exec(expr);
  let idx = 0;
  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(expr.slice(lastIndex, match.index));
    }

    if (match[2] !== undefined && match[3] !== undefined) {
      // Definite integral ∫[a→b]
      nodes.push(
        <span key={`${keyPrefix}-int-${idx}`} className="inline-flex items-center">
          <span className="text-[1.15em] leading-none">∫</span>
          <span className="mr-0.5 inline-flex flex-col text-[0.68em] leading-none">
            <span>{match[3]}</span>
            <span>{match[2]}</span>
          </span>
        </span>
      );
    } else if (match[4] !== undefined && (match[5] !== undefined || match[6] !== undefined)) {
      // Exponent base^(exp) or base^exp
      const exp = match[5] ?? match[6] ?? '';
      nodes.push(
        <span key={`${keyPrefix}-sup-${idx}`}>
          {match[4]}
          <sup className="text-[0.72em] leading-none">{exp}</sup>
        </span>
      );
    } else if (match[7] !== undefined && match[8] !== undefined) {
      // Subscript base_sub
      nodes.push(
        <span key={`${keyPrefix}-sub-${idx}`}>
          {match[7]}
          <sub className="text-[0.72em] leading-none">{match[8]}</sub>
        </span>
      );
    }

    lastIndex = match.index + match[0].length;
    idx += 1;
    match = SCRIPT_PART_RE.exec(expr);
  }

  if (lastIndex < expr.length) {
    nodes.push(expr.slice(lastIndex));
  }

  return nodes;
}

export const LabFormulaLtr: React.FC<{
  text: string;
  className?: string;
}> = ({ text, className = '' }) => (
  <bdi
    dir="ltr"
    style={{ unicodeBidi: 'isolate' }}
    className={`inline-block max-w-full whitespace-nowrap font-mono ${className}`}
  >
    {renderScriptTokens(text, 'f')}
  </bdi>
);

export const LabInlineText: React.FC<{
  text: string;
  className?: string;
}> = ({ text, className = '' }) => {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  MATH_TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null = MATH_TOKEN_RE.exec(text);
  let idx = 0;
  while (match !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    parts.push(
      <bdi
        key={`tok-${idx}`}
        dir="ltr"
        style={{ unicodeBidi: 'isolate' }}
        className="inline-block font-en tabular-nums"
      >
        {renderScriptTokens(token, `t-${idx}`)}
      </bdi>
    );

    lastIndex = match.index + token.length;
    idx += 1;
    match = MATH_TOKEN_RE.exec(text);
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return (
    <span dir="rtl" style={{ unicodeBidi: 'isolate' }} className={className}>
      {parts}
    </span>
  );
};
