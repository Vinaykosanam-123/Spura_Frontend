'use client';

import React from 'react';
import type { HeapObject, TraceStep, TraceValue } from '@/lib/trace/types';

interface ExecutionStepInspectorProps {
  sourceCode: string;
  currentStep: TraceStep;
  prevStep: TraceStep | null;
  stepIndex: number;
  totalSteps: number;
}

function formatTraceVal(
  val: TraceValue | undefined,
  heap: Record<string, HeapObject | null>,
): string {
  if (!val) return 'null';
  if (val.t === 'p') return val.r;
  const obj = heap[val.id];
  if (!obj) return 'null';
  if (obj.kind === 'list' || obj.kind === 'tuple' || obj.kind === 'deque') {
    const preview = obj.items
      .slice(0, 8)
      .map((x) => formatTraceVal(x, heap))
      .join(', ');
    return `[${preview}${obj.len > 8 ? ', …' : ''}]`;
  }
  if (obj.kind === 'set' || obj.kind === 'frozenset') {
    const preview = obj.items
      .slice(0, 8)
      .map((x) => formatTraceVal(x, heap))
      .join(', ');
    return `{${preview}${obj.len > 8 ? ', …' : ''}}`;
  }
  if (obj.kind === 'dict') {
    const preview = obj.entries
      .slice(0, 6)
      .map(([k, v]) => `${formatTraceVal(k, heap)}: ${formatTraceVal(v, heap)}`)
      .join(', ');
    return `{${preview}${obj.len > 6 ? ', …' : ''}}`;
  }
  if (obj.kind === 'object') {
    const valField = obj.fields.find(([f]) => f === 'val' || f === 'value' || f === 'data');
    if (valField) {
      return `${obj.cls}(${formatTraceVal(valField[1], heap)})`;
    }
    return `${obj.cls}#${val.id}`;
  }
  return `#${val.id}`;
}

interface ScalarItem {
  name: string;
  value: string;
  prevValue: string | null;
  changed: boolean;
  isNew: boolean;
}

interface MapEntryItem {
  key: string;
  value: string;
  prevValue: string | null;
  isNew: boolean;
  changed: boolean;
}

interface MapVisual {
  name: string;
  entries: MapEntryItem[];
  totalLen: number;
}

interface SetVisual {
  name: string;
  items: Array<{ value: string; isNew: boolean }>;
  totalLen: number;
}

function extractInspectorData(currentStep: TraceStep, prevStep: TraceStep | null) {
  const curFrame = currentStep.stack[currentStep.stack.length - 1];
  const prevFrame = prevStep?.stack[prevStep.stack.length - 1];
  const curVars = curFrame?.vars ?? [];
  const prevVarMap = new Map<string, TraceValue>(prevFrame?.vars ?? []);
  const curHeap = currentStep.heap ?? {};
  const prevHeap = prevStep?.heap ?? {};

  const scalars: ScalarItem[] = [];
  const maps: MapVisual[] = [];
  const sets: SetVisual[] = [];
  const changes: string[] = [];

  for (const [name, val] of curVars) {
    if (name.startsWith('__') || name === 'self' || name === 'this') continue;
    const prevVal = prevVarMap.get(name);
    const curStr = formatTraceVal(val, curHeap);
    const prevStr = prevVal !== undefined ? formatTraceVal(prevVal, prevHeap) : null;

    if (val.t === 'p') {
      const isNew = prevVal === undefined;
      const changed = !isNew && prevStr !== curStr;
      scalars.push({ name, value: curStr, prevValue: prevStr, changed, isNew });
      if (isNew && prevStep !== null) {
        changes.push(`${name} ← ${curStr}`);
      } else if (changed) {
        changes.push(`${name}: ${prevStr} → ${curStr}`);
      }
      continue;
    }

    const obj = curHeap[val.id];
    if (!obj) {
      const isNew = prevVal === undefined;
      const changed = !isNew && prevStr !== 'null';
      scalars.push({ name, value: 'null', prevValue: prevStr, changed, isNew });
      if (changed) changes.push(`${name}: ${prevStr} → null`);
      continue;
    }

    if (obj.kind === 'dict') {
      const prevObj = prevVal && prevVal.t === 'r' ? prevHeap[prevVal.id] : null;
      const prevMap = new Map<string, string>();
      if (prevObj && prevObj.kind === 'dict') {
        for (const [pk, pv] of prevObj.entries) {
          prevMap.set(formatTraceVal(pk, prevHeap), formatTraceVal(pv, prevHeap));
        }
      }

      const entries: MapEntryItem[] = obj.entries.map(([k, v]) => {
        const ks = formatTraceVal(k, curHeap);
        const vs = formatTraceVal(v, curHeap);
        const pvs = prevMap.has(ks) ? prevMap.get(ks)! : null;
        const isNew = prevStep !== null && pvs === null;
        const changed = prevStep !== null && pvs !== null && pvs !== vs;
        if (isNew) {
          changes.push(`${name}.put(${ks}, ${vs})`);
        } else if (changed) {
          changes.push(`${name}[${ks}]: ${pvs} → ${vs}`);
        }
        return { key: ks, value: vs, prevValue: pvs, isNew, changed };
      });
      maps.push({ name, entries, totalLen: obj.len });
      continue;
    }

    if (obj.kind === 'set' || obj.kind === 'frozenset') {
      const prevObj = prevVal && prevVal.t === 'r' ? prevHeap[prevVal.id] : null;
      const prevSet = new Set<string>();
      if (prevObj && (prevObj.kind === 'set' || prevObj.kind === 'frozenset')) {
        for (const item of prevObj.items) {
          prevSet.add(formatTraceVal(item, prevHeap));
        }
      }
      const items = obj.items.map((item) => {
        const s = formatTraceVal(item, curHeap);
        const isNew = prevStep !== null && !prevSet.has(s);
        if (isNew) changes.push(`${name}.add(${s})`);
        return { value: s, isNew };
      });
      sets.push({ name, items, totalLen: obj.len });
      continue;
    }

    if (prevStep !== null && prevStr !== null && prevStr !== curStr) {
      if (obj.kind === 'object') {
        changes.push(`${name} → ${curStr}`);
      } else if (obj.kind === 'list' || obj.kind === 'deque') {
        changes.push(`${name} updated (${obj.len} items)`);
      }
    }
  }

  return {
    fnName: curFrame?.name ?? 'main',
    scalars,
    maps,
    sets,
    changes,
  };
}

export function ExecutionStepInspector({
  sourceCode,
  currentStep,
  prevStep,
  stepIndex,
  totalSteps,
}: ExecutionStepInspectorProps) {
  const codeLines = sourceCode.split('\n');
  const activeLn = Math.max(1, Math.min(codeLines.length, currentStep.line));
  const activeLineText = (codeLines[activeLn - 1] ?? '').trim();

  // 5-line focus-dimmed context window around the currently executing line
  const winStart = Math.max(1, activeLn - 2);
  const winEnd = Math.min(codeLines.length, activeLn + 2);
  const contextLines: Array<{ ln: number; text: string; active: boolean }> = [];
  for (let l = winStart; l <= winEnd; l++) {
    contextLines.push({
      ln: l,
      text: codeLines[l - 1] ?? '',
      active: l === activeLn,
    });
  }

  const { fnName, scalars, maps, sets, changes } = extractInspectorData(currentStep, prevStep);

  const phaseBadge =
    stepIndex === 0
      ? 'SETUP'
      : /\breturn\b/.test(activeLineText)
        ? 'RETURN'
        : changes.length > 0
          ? 'OPERATION'
          : /\b(if|while|for)\b/.test(activeLineText)
            ? 'COMPARE'
            : 'STEP';

  return (
    <div className="flex flex-col gap-3">
      {/* 1. Editorial Narrative + Focus-Dimmed Synced Code Window */}
      <div className="overflow-hidden rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 dark:border-white/10 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono font-extrabold text-stone-900 dark:text-white">
              STEP {stepIndex + 1} / {totalSteps}
            </span>
            <span className="text-stone-400">·</span>
            <span className="font-mono text-amber-700 dark:text-amber-300 font-semibold">
              {fnName}() : L{activeLn}
            </span>
          </div>
          <span className="rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            {phaseBadge}
          </span>
        </div>

        {/* Focus-Dimmed 5-Line Synced Code Context */}
        <pre className="overflow-x-auto bg-[#171615] dark:bg-[#080B10] px-2 py-2.5 font-mono text-[11.5px] leading-[1.6] text-stone-100">
          <code>
            {contextLines.map((row) => (
              <span
                key={row.ln}
                className={`flex items-baseline gap-2.5 rounded px-2 py-0.5 transition-opacity ${
                  row.active
                    ? 'border-l-[3px] border-amber-400 bg-amber-500/15 text-amber-50 opacity-100 font-semibold'
                    : 'border-l-[3px] border-transparent text-stone-300 opacity-35'
                }`}
              >
                <span className="w-5 shrink-0 select-none text-right text-[10.5px] text-stone-500">
                  {row.ln}
                </span>
                <span className="whitespace-pre">{row.text || ' '}</span>
              </span>
            ))}
          </code>
        </pre>

        {/* Plain-English What Changed Bar */}
        <div className="border-t border-stone-200/80 dark:border-white/10 bg-[#FAF9F5] dark:bg-[#0A0E15] px-3.5 py-2.5 text-xs flex flex-wrap items-center gap-1.5">
          {changes.length > 0 ? (
            <>
              <span className="font-extrabold uppercase tracking-wider text-[10.5px] text-emerald-700 dark:text-emerald-400 mr-1">
                Updated:
              </span>
              {changes.slice(0, 6).map((ch, idx) => (
                <span
                  key={idx}
                  className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800 dark:text-emerald-300"
                >
                  {ch}
                </span>
              ))}
            </>
          ) : (
            <span className="text-stone-500 dark:text-slate-400">
              {stepIndex === 0
                ? 'Initial frame ready — step forward (▶) to watch the isometric blocks lift and mutate.'
                : 'Evaluating branch / loop condition on highlighted line.'}
            </span>
          )}
        </div>
      </div>

      {/* 2. Live State & Scalar Variables Card */}
      {scalars.length > 0 && (
        <div className="rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] p-3.5">
          <div className="mb-2 text-[10.5px] font-extrabold uppercase tracking-wider text-stone-500 dark:text-slate-400">
            Work &amp; Variables in Scope
          </div>
          <div className="flex flex-wrap gap-1.5">
            {scalars.map((sc) => (
              <div
                key={sc.name}
                className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 font-mono text-xs border transition-colors ${
                  sc.changed
                    ? 'bg-amber-500/15 border-amber-500/40 text-stone-950 dark:text-amber-200'
                    : sc.isNew && prevStep !== null
                      ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-900 dark:text-emerald-200'
                      : 'bg-stone-50 dark:bg-[#080B10] border-stone-200 dark:border-white/10 text-stone-700 dark:text-slate-300'
                }`}
              >
                <span className="font-semibold opacity-80">{sc.name}</span>
                <span className="opacity-45">=</span>
                {sc.changed && sc.prevValue !== null && (
                  <span className="line-through opacity-45 text-[11px]">{sc.prevValue}</span>
                )}
                <span className="font-extrabold">{sc.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Live HashMap Visual Buckets */}
      {maps.map((m) => (
        <div
          key={m.name}
          className="rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] p-3.5 space-y-2"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-stone-500 dark:text-slate-400">
              HashMap:{' '}
              <strong className="font-mono font-bold text-stone-900 dark:text-white">
                {m.name}
              </strong>
            </span>
            <span className="text-[11px] text-stone-400 dark:text-slate-500">
              {m.totalLen} {m.totalLen === 1 ? 'entry' : 'entries'}
            </span>
          </div>
          {m.entries.length === 0 ? (
            <div className="rounded-xl bg-stone-50 dark:bg-[#080B10] p-2.5 text-center text-xs italic text-stone-400 dark:text-slate-500">
              {'{ }'} (Empty Map)
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {m.entries.map((e, idx) => (
                <div
                  key={`${e.key}-${idx}`}
                  className={`inline-flex items-center overflow-hidden rounded-xl font-mono text-xs border ${
                    e.isNew
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : e.changed
                        ? 'border-amber-500/50 bg-amber-500/10'
                        : 'border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#080B10]'
                  }`}
                >
                  <span className="px-2.5 py-1 font-bold bg-stone-200/60 dark:bg-white/[0.06] text-stone-800 dark:text-slate-200">
                    {e.key}
                  </span>
                  <span className="px-1.5 text-stone-400">→</span>
                  <span
                    className={`px-2.5 py-1 font-extrabold ${
                      e.isNew
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : e.changed
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-stone-900 dark:text-white'
                    }`}
                  >
                    {e.value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}

      {/* 4. Live HashSet Visual Chips */}
      {sets.map((s) => (
        <div
          key={s.name}
          className="rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] p-3.5 space-y-2"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-stone-500 dark:text-slate-400">
              HashSet:{' '}
              <strong className="font-mono font-bold text-stone-900 dark:text-white">
                {s.name}
              </strong>
            </span>
            <span className="text-[11px] text-stone-400 dark:text-slate-500">
              {s.totalLen} items
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {s.items.length === 0 ? (
              <span className="text-xs italic text-stone-400 dark:text-slate-500">
                {'{ }'} (Empty Set)
              </span>
            ) : (
              s.items.map((it, idx) => (
                <span
                  key={`${it.value}-${idx}`}
                  className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold border ${
                    it.isNew
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                      : 'bg-stone-50 dark:bg-[#080B10] border-stone-200 dark:border-white/10 text-stone-800 dark:text-slate-200'
                  }`}
                >
                  {it.value}
                </span>
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
