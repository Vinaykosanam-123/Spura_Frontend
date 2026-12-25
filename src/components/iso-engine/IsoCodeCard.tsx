'use client';

import React, { useState } from 'react';

export type CodeTabMode = 'java' | 'pseudo';

interface IsoCodeCardProps {
  javaLines: string[];
  javaFocusLines?: number[]; // 1-indexed line numbers
  pseudoLines?: string[];
  pseudoFocusLines?: number[]; // 1-indexed line numbers
  defaultTab?: CodeTabMode;
  title?: string;
}

const JAVA_KEYWORDS =
  /\b(public|private|static|final|void|int|long|boolean|char|double|String|new|return|if|else|for|while|break|continue|class|null|true|false)\b/g;
const PSEUDO_KEYWORDS =
  /\b(if|else|while|for|each|in|to|from|return|and|or|not|is|nothing|null|true|false)\b/g;

function highlightCodeLine(line: string, mode: CodeTabMode): React.ReactNode {
  const commentIdx = mode === 'java' ? line.indexOf('//') : line.indexOf('#');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const kwRegex = mode === 'java' ? JAVA_KEYWORDS : PSEUDO_KEYWORDS;
  const parts: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  kwRegex.lastIndex = 0;
  while ((match = kwRegex.exec(codePart)) !== null) {
    if (match.index > lastIdx) {
      parts.push(codePart.slice(lastIdx, match.index));
    }
    parts.push(
      <span key={match.index} className="text-amber-400 font-semibold">
        {match[0]}
      </span>,
    );
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < codePart.length) {
    parts.push(codePart.slice(lastIdx));
  }
  if (commentPart) {
    parts.push(
      <span key="cmt" className="text-slate-500 italic">
        {commentPart}
      </span>,
    );
  }
  return parts.length > 0 ? parts : ' ';
}

/**
 * Focus-dimmed semantic code card inspired by editorial visual textbooks,
 * upgraded with real Java 21 (default) + Pseudocode tabs.
 * When `focusLines` is non-empty, inactive lines dim to ~35% opacity so the
 * learner's eye locks immediately onto the active invariant.
 */
export function IsoCodeCard({
  javaLines,
  javaFocusLines = [],
  pseudoLines,
  pseudoFocusLines = [],
  defaultTab = 'java',
  title = 'Synced Code',
}: IsoCodeCardProps) {
  const [tab, setTab] = useState<CodeTabMode>(
    defaultTab === 'pseudo' && pseudoLines?.length ? 'pseudo' : 'java',
  );

  const hasPseudo = Boolean(pseudoLines && pseudoLines.length > 0);
  const activeTab: CodeTabMode = tab === 'pseudo' && hasPseudo ? 'pseudo' : 'java';
  const lines = activeTab === 'java' ? javaLines : (pseudoLines ?? javaLines);
  const focusSet = new Set(activeTab === 'java' ? javaFocusLines : pseudoFocusLines);
  const hasFocus = focusSet.size > 0;

  return (
    <section
      aria-label={title}
      className="overflow-hidden rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 border-b border-stone-200/80 dark:border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-2 w-2 rounded-full bg-amber-500"
            aria-hidden="true"
          />
          <span className="text-xs font-bold tracking-tight text-stone-900 dark:text-slate-100">
            {activeTab === 'java' ? 'Java 21 Code' : 'Pseudocode'}
          </span>
        </div>

        {hasPseudo && (
          <div
            role="tablist"
            aria-label="Code view language"
            className="inline-flex rounded-lg bg-stone-100 dark:bg-[#070A0F] p-0.5 border border-stone-200/80 dark:border-white/10"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'java'}
              onClick={() => setTab('java')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                activeTab === 'java'
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              Java 21
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pseudo'}
              onClick={() => setTab('pseudo')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                activeTab === 'pseudo'
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              Pseudocode
            </button>
          </div>
        )}
      </div>

      <pre className="overflow-x-auto bg-[#171615] dark:bg-[#080B10] py-3 px-2 text-[12px] leading-[1.65] font-mono text-stone-100">
        <code>
          {lines.map((line, idx) => {
            const ln = idx + 1;
            const isFocused = focusSet.has(ln);
            return (
              <span
                key={`${activeTab}-${ln}`}
                className={`flex items-baseline gap-3 px-2.5 py-0.5 rounded-md transition-opacity duration-200 ${
                  isFocused
                    ? 'border-l-[3px] border-amber-400 bg-amber-500/15 text-amber-50 opacity-100'
                    : hasFocus
                      ? 'border-l-[3px] border-transparent text-stone-300 opacity-35'
                      : 'border-l-[3px] border-transparent text-stone-200 opacity-95'
                }`}
              >
                <span className="w-5 shrink-0 select-none text-right text-[11px] text-stone-500">
                  {ln}
                </span>
                <span className="min-w-0 whitespace-pre">
                  {highlightCodeLine(line, activeTab)}
                </span>
              </span>
            );
          })}
        </code>
      </pre>
    </section>
  );
}
