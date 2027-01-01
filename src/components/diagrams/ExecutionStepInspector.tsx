'use client';

import React, { useState } from 'react';
import type { HeapObject, TraceStep, TraceValue } from '@/lib/trace/types';
import { useVisualLang, type VisualLang } from '@/lib/visual-lang';

interface ExecutionStepInspectorProps {
  sourceCode: string;
  currentStep: TraceStep;
  prevStep: TraceStep | null;
  stepIndex: number;
  totalSteps: number;
  children?: React.ReactNode;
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
  numValue: number | null;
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

interface ArrayLookup {
  name: string;
  items: string[];
  numItems: Array<number | null>;
}

interface LiveNarration {
  tag: string;
  tone: 'amber' | 'emerald' | 'sky' | 'rose' | 'neutral';
  headline: string;
  formula?: string;
  why?: string;
}

function toFiniteNum(s: string | null | undefined): number | null {
  if (!s) return null;
  const trimmed = s.trim();
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function extractInspectorData(currentStep: TraceStep, prevStep: TraceStep | null) {
  const curFrame = currentStep.stack[currentStep.stack.length - 1];
  const prevFrame = prevStep?.stack[prevStep.stack.length - 1];
  const curVars = curFrame?.vars ?? [];
  const prevVarMap = new Map<string, TraceValue>(prevFrame?.vars ?? []);
  const curHeap = currentStep.heap ?? {};
  const prevHeap = prevStep?.heap ?? {};

  const scalars: ScalarItem[] = [];
  const scalarMap = new Map<string, ScalarItem>();
  const arrayMap = new Map<string, ArrayLookup>();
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
      const item: ScalarItem = {
        name,
        value: curStr,
        numValue: toFiniteNum(curStr),
        prevValue: prevStr,
        changed,
        isNew,
      };
      scalars.push(item);
      scalarMap.set(name, item);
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
      const item: ScalarItem = {
        name,
        value: 'null',
        numValue: null,
        prevValue: prevStr,
        changed,
        isNew,
      };
      scalars.push(item);
      scalarMap.set(name, item);
      if (changed) changes.push(`${name}: ${prevStr} → null`);
      continue;
    }

    if (obj.kind === 'list' || obj.kind === 'tuple' || obj.kind === 'deque') {
      const items = obj.items.map((x) => formatTraceVal(x, curHeap));
      arrayMap.set(name, {
        name,
        items,
        numItems: items.map((s) => toFiniteNum(s)),
      });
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
    fnName: curFrame?.name ?? 'solution',
    scalars,
    scalarMap,
    arrayMap,
    maps,
    sets,
    changes,
  };
}

function resolveExprValue(
  rawExpr: string,
  scalarMap: Map<string, ScalarItem>,
  arrayMap: Map<string, ArrayLookup>,
): { label: string; value: string; num: number | null } | null {
  const expr = rawExpr.trim();
  // Array element lookup e.g. nums[mid]
  const arrMatch = expr.match(/^([a-zA-Z_]\w*)\[([a-zA-Z_]\w*|\d+)\]$/);
  if (arrMatch) {
    const [, arrName, idxExpr] = arrMatch;
    const arr = arrayMap.get(arrName);
    const idxNum = /^\d+$/.test(idxExpr) ? Number(idxExpr) : (scalarMap.get(idxExpr)?.numValue ?? null);
    if (arr && idxNum !== null && idxNum >= 0 && idxNum < arr.items.length) {
      return {
        label: `${arrName}[${idxNum}]`,
        value: arr.items[idxNum],
        num: arr.numItems[idxNum],
      };
    }
  }
  // Scalar variable
  if (scalarMap.has(expr)) {
    const sc = scalarMap.get(expr)!;
    return { label: expr, value: sc.value, num: sc.numValue };
  }
  // Literal integer
  const lit = toFiniteNum(expr);
  if (lit !== null) {
    return { label: expr, value: expr, num: lit };
  }
  return null;
}

/**
 * Generates a single-place human explanation with live substituted numbers
 * (e.g. mid = 0 + (5 - 0) / 2 = 2, nums[2] (3) < target (9) -> shift s to 3)
 * so learners understand BOTH what changed and WHY without bouncing between panels.
 */
function buildLiveNarration(
  activeLine: string,
  stepIndex: number,
  scalarMap: Map<string, ScalarItem>,
  arrayMap: Map<string, ArrayLookup>,
  changes: string[],
  lang: VisualLang,
): LiveNarration {
  const line = activeLine.trim();
  const te = lang === 'tenglish';

  // 1. Midpoint calculation: int mid = s + (e - s) / 2  OR  mid = (l + r) / 2
  const midDiffMatch = line.match(
    /(?:int\s+)?(mid|m)\s*=\s*([a-zA-Z_]\w*)\s*\+\s*\(\s*([a-zA-Z_]\w*)\s*-\s*([a-zA-Z_]\w*)\s*\)\s*\/\s*2/
  );
  const midAvgMatch = line.match(
    /(?:int\s+)?(mid|m)\s*=\s*\(\s*([a-zA-Z_]\w*)\s*\+\s*([a-zA-Z_]\w*)\s*\)\s*(?:\/|>>>)\s*(?:2|1)/
  );
  if (midDiffMatch || midAvgMatch) {
    const mName = (midDiffMatch?.[1] ?? midAvgMatch?.[1])!;
    const loName = (midDiffMatch?.[2] ?? midAvgMatch?.[2])!;
    const hiName = (midDiffMatch?.[3] ?? midAvgMatch?.[3])!;
    const lo = scalarMap.get(loName)?.numValue;
    const hi = scalarMap.get(hiName)?.numValue;
    if (lo !== null && lo !== undefined && hi !== null && hi !== undefined) {
      const midVal = Math.floor(lo + (hi - lo) / 2);
      const firstArr = Array.from(arrayMap.values())[0];
      const elemNote =
        firstArr && midVal >= 0 && midVal < firstArr.items.length
          ? te
            ? `Middle element ${firstArr.name}[${midVal}] = ${firstArr.items[midVal]} ni check chestunnam.`
            : `Checking middle element ${firstArr.name}[${midVal}] = ${firstArr.items[midVal]}.`
          : te
            ? `Middle index ${midVal} vachindi.`
            : `Middle index is ${midVal}.`;
      return {
        tag: 'FIND MIDDLE',
        tone: 'amber',
        headline: te ? `Middle index ${mName} = ${midVal} calculate chesam` : `Find middle index ${mName} = ${midVal}`,
        formula: midDiffMatch
          ? `${mName} = ${loName}(${lo}) + (${hiName}(${hi}) − ${loName}(${lo})) / 2 = ${midVal}`
          : `${mName} = (${loName}(${lo}) + ${hiName}(${hi})) / 2 = ${midVal}`,
        why: elemNote,
      };
    }
  }

  // 2. Return statement
  const retMatch = line.match(/^return\s+([^;]+);?$/);
  if (retMatch) {
    const expr = retMatch[1].trim();
    const resolved = resolveExprValue(expr, scalarMap, arrayMap);
    const valStr = resolved ? resolved.value : expr;
    const isNotFound = valStr === '-1' || valStr === 'false' || valStr === 'null';
    return {
      tag: 'RESULT',
      tone: isNotFound ? 'rose' : 'emerald',
      headline: isNotFound
        ? te
          ? `Dorakaledu → ${valStr} return chestunnam`
          : `Not found → returning ${valStr}`
        : te
          ? `Answer dorikindi: ${expr === valStr ? valStr : `${expr} = ${valStr}`} ✓`
          : `Answer found: ${expr === valStr ? valStr : `${expr} = ${valStr}`} ✓`,
      why: isNotFound
        ? te
          ? 'Motham range check chesam, match dorakaledu.'
          : 'Checked the full range without finding a match.'
        : te
          ? 'Exact answer dorikindi — function ikkade finish avutundi!'
          : 'Exact answer found — returning immediately!',
    };
  }

  // 3. Branch / Loop Comparison: if (...) / else if (...) / while (...)
  const condMatch = line.match(/^(?:else\s+if|if|while)\s*\((.+)\)/);
  if (condMatch) {
    const isWhile = line.startsWith('while');
    const cond = condMatch[1].trim();
    const cmp = cond.match(/^(.+?)\s*(==|!=|<=|>=|<|>)\s*(.+)$/);
    if (cmp) {
      const [, lhsRaw, op, rhsRaw] = cmp;
      const lhs = resolveExprValue(lhsRaw, scalarMap, arrayMap);
      const rhs = resolveExprValue(rhsRaw, scalarMap, arrayMap);
      if (lhs && rhs) {
        let passed: boolean | null = null;
        if (lhs.num !== null && rhs.num !== null) {
          if (op === '==') passed = lhs.num === rhs.num;
          else if (op === '!=') passed = lhs.num !== rhs.num;
          else if (op === '<=') passed = lhs.num <= rhs.num;
          else if (op === '>=') passed = lhs.num >= rhs.num;
          else if (op === '<') passed = lhs.num < rhs.num;
          else if (op === '>') passed = lhs.num > rhs.num;
        } else if (op === '==') {
          passed = lhs.value === rhs.value;
        } else if (op === '!=') {
          passed = lhs.value !== rhs.value;
        }

        let why = '';
        if (isWhile) {
          why =
            passed === true
              ? te
                ? `Range [${lhs.value}..${rhs.value}] inka active ga undi — loop loki veltunnam.`
                : `Window [${lhs.value}..${rhs.value}] is still active — entering loop.`
              : te
                ? `Pointers cross ayyayi (${lhs.value} > ${rhs.value}) — loop ikkade aagutundi.`
                : `Pointers crossed (${lhs.value} > ${rhs.value}) — stopping loop.`;
        } else if (op === '==') {
          why =
            passed === true
              ? te
                ? `Exact match! ${lhs.label} (${lhs.value}) == ${rhs.value} ✓`
                : `Exact match! ${lhs.label} equals ${rhs.value}.`
              : te
                ? `${lhs.value} ≠ ${rhs.value} — match kaledu, next condition check chestunnam.`
                : `${lhs.value} ≠ ${rhs.value} — not a match yet, checking next branch.`;
        } else if (op === '<') {
          why =
            passed === true
              ? te
                ? `${lhs.value} chinnadi, ${rhs.value} peddadi → target RIGHT side lo undali!`
                : `${lhs.value} is smaller than ${rhs.value} → target must be to the RIGHT.`
              : te
                ? `${lhs.value} chinnadi kadu → LEFT side check chestunnam.`
                : `${lhs.value} is not smaller than ${rhs.value} → checking the LEFT side.`;
        } else if (op === '>') {
          why =
            passed === true
              ? te
                ? `${lhs.value} peddadi, ${rhs.value} chinnadi → target LEFT side lo undali!`
                : `${lhs.value} is larger than ${rhs.value} → target must be to the LEFT.`
              : te
                ? `${lhs.value} peddadi kadu → RIGHT side check chestunnam.`
                : `${lhs.value} is not larger than ${rhs.value} → checking the RIGHT side.`;
        }

        return {
          tag: isWhile ? 'LOOP CHECK' : 'COMPARE',
          tone: passed === true ? (op === '==' ? 'emerald' : 'sky') : 'neutral',
          headline: `${te ? 'Check' : 'Compare'}: ${lhs.label} (${lhs.value}) ${op} ${rhs.label === rhs.value ? rhs.value : `${rhs.label} (${rhs.value})`}`,
          formula:
            passed !== null
              ? `${lhs.value} ${op} ${rhs.value}  →  ${passed ? 'TRUE ✓' : 'FALSE ✗'}`
              : undefined,
          why: why || undefined,
        };
      }
    }
  }

  // 4. Pointer shift: s = mid + 1  /  e = mid - 1  /  left = mid + 1  /  right = mid - 1
  const shiftMatch = line.match(/^([a-zA-Z_]\w*)\s*=\s*([a-zA-Z_]\w*)\s*([+-])\s*(\d+)\s*;?$/);
  if (shiftMatch) {
    const [, targetVar, baseVar, op, deltaStr] = shiftMatch;
    const baseNum = scalarMap.get(baseVar)?.numValue;
    const targetItem = scalarMap.get(targetVar);
    const delta = Number(deltaStr);
    if (baseNum !== null && baseNum !== undefined) {
      const nextVal = op === '+' ? baseNum + delta : baseNum - delta;
      const oldVal = targetItem?.prevValue ?? targetItem?.value;
      const goingRight = op === '+';
      return {
        tag: 'MOVE POINTER',
        tone: 'amber',
        headline: te
          ? `${targetVar} ni ${oldVal ?? '?'} nundi ${nextVal} ki jaripam`
          : `Move ${targetVar}: ${oldVal ?? '?'} → ${nextVal}`,
        formula: `${targetVar} = ${baseVar}(${baseNum}) ${op} ${delta} = ${nextVal}`,
        why: goingRight
          ? te
            ? `Left half [0..${baseNum}] vadilesam — ippudu index ${nextVal} nundi right side vethukutunnam.`
            : `Ignoring left half [0..${baseNum}] — searching right half starting at index ${nextVal}.`
          : te
            ? `Right half [${baseNum}..end] vadilesam — ippudu index ${nextVal} varaku left side vethukutunnam.`
            : `Ignoring right half [${baseNum}..end] — searching left half ending at index ${nextVal}.`,
      };
    }
  }

  // 5. Any variable update detected from diff
  if (changes.length > 0) {
    return {
      tag: 'UPDATE',
      tone: 'emerald',
      headline: changes.slice(0, 3).join('  ·  '),
      why: line ? `${te ? 'Run aina line' : 'Executed'}: ${line}` : undefined,
    };
  }

  return {
    tag: stepIndex === 0 ? 'START' : 'STEP',
    tone: 'neutral',
    headline:
      stepIndex === 0
        ? te
          ? 'Start ayyindi — Next (▶) click chesi prathi step live ga chudandi.'
          : 'Ready — click Next (▶) to watch every calculation and shift step-by-step.'
        : line || (te ? 'Next step ki veltunnam.' : 'Advancing to next statement.'),
  };
}

export function ExecutionStepInspector({
  sourceCode,
  currentStep,
  prevStep,
  stepIndex,
  totalSteps,
  children,
}: ExecutionStepInspectorProps) {
  const [showCodeContext, setShowCodeContext] = useState(false);
  const [lang, setLang] = useVisualLang();

  const codeLines = sourceCode.split('\n');
  const activeLn = Math.max(1, Math.min(codeLines.length, currentStep.line));
  const activeLineText = (codeLines[activeLn - 1] ?? '').trim();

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

  const { fnName, scalars, scalarMap, arrayMap, maps, sets, changes } = extractInspectorData(
    currentStep,
    prevStep,
  );

  const narration = buildLiveNarration(activeLineText, stepIndex, scalarMap, arrayMap, changes, lang);

  const toneStyles: Record<LiveNarration['tone'], { badge: string; box: string }> = {
    amber: {
      badge: 'bg-amber-500/20 border-amber-500/40 text-amber-800 dark:text-amber-300',
      box: 'bg-amber-500/[0.07] border-amber-500/25',
    },
    emerald: {
      badge: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-800 dark:text-emerald-300',
      box: 'bg-emerald-500/[0.07] border-emerald-500/25',
    },
    sky: {
      badge: 'bg-sky-500/20 border-sky-500/40 text-sky-800 dark:text-sky-300',
      box: 'bg-sky-500/[0.07] border-sky-500/25',
    },
    rose: {
      badge: 'bg-rose-500/20 border-rose-500/40 text-rose-800 dark:text-rose-300',
      box: 'bg-rose-500/[0.07] border-rose-500/25',
    },
    neutral: {
      badge: 'bg-slate-200/80 dark:bg-white/10 border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-300',
      box: 'bg-[#F4F7FB] dark:bg-[#0A101D] border-slate-200/80 dark:border-white/10',
    },
  };

  const ts = toneStyles[narration.tone];

  return (
    <div className="flex flex-col gap-3">
      {/* UNIFIED ALL-IN-ONE VISUAL STAGE: Live Math + WHY + Variable Pills + 2.5D Diagram + 1-Line Code */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#0B1120] shadow-sm">
        {/* Top Bar: Step + Method Name + Phase Tag */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 px-3.5 py-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono font-extrabold text-slate-900 dark:text-white">
              STEP {stepIndex + 1} / {totalSteps}
            </span>
            <span className="text-slate-400">·</span>
            <span className="font-mono text-indigo-700 dark:text-amber-300 font-semibold">
              {fnName}() : L{activeLn}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Explanation language"
              className="inline-flex rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#070B14] p-0.5 text-[10.5px]"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
                  lang === 'en'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('tenglish')}
                className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
                  lang === 'tenglish'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Tenglish
              </button>
            </div>
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${ts.badge}`}
            >
              {narration.tag}
            </span>
          </div>
        </div>

        {/* Live Calculation & WHY Explanation Strip (right above the 2.5D blocks!) */}
        <div className={`border-b px-3.5 py-3 space-y-1.5 ${ts.box}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
              {narration.headline}
            </div>
            {narration.formula && (
              <span className="inline-flex items-center rounded-lg bg-[#0F172A] border border-indigo-400/35 px-2.5 py-1 font-mono text-[11.5px] font-bold text-amber-300">
                {narration.formula}
              </span>
            )}
          </div>
          {narration.why && (
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {narration.why}
            </p>
          )}
        </div>

        {/* Live Variable & Parameter Strip (s, e, mid, target, etc.) */}
        {scalars.length > 0 && (
          <div className="border-b border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-[#080D18] px-3.5 py-2 flex flex-wrap items-center gap-1.5">
            {scalars.map((sc) => (
              <div
                key={sc.name}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-xs border transition-colors ${
                  sc.changed
                    ? 'bg-amber-500/20 border-amber-500/50 text-slate-950 dark:text-amber-200 shadow-xs'
                    : sc.isNew && prevStep !== null
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-900 dark:text-emerald-200'
                      : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="font-semibold opacity-80">{sc.name}</span>
                <span className="opacity-45">=</span>
                {sc.changed && sc.prevValue !== null && (
                  <>
                    <span className="line-through opacity-50 text-[11px]">{sc.prevValue}</span>
                    <span className="text-amber-600 dark:text-amber-400">→</span>
                  </>
                )}
                <span className="font-extrabold">{sc.value}</span>
              </div>
            ))}
          </div>
        )}

        {/* Integrated 2.5D Isometric Diagram Stage (rendered right inside the same unified card!) */}
        {children && <div className="p-3 space-y-3">{children}</div>}

        {/* Compact 1-Line Active User Code Ribbon (with optional 5-line expand toggle) */}
        <div className="border-t border-slate-200/80 dark:border-white/10 bg-[#0B1120] px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 font-mono text-[11.5px] text-amber-100">
              <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                L{activeLn}
              </span>
              <span className="truncate">{activeLineText || ' '}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowCodeContext((v) => !v)}
              className="shrink-0 text-[10.5px] font-semibold text-stone-400 hover:text-amber-300 transition-colors"
            >
              {showCodeContext ? 'Hide lines ▴' : 'Show context ▾'}
            </button>
          </div>

          {showCodeContext && (
            <pre className="mt-2 overflow-x-auto border-t border-white/10 pt-2 font-mono text-[11.5px] leading-[1.6] text-stone-100">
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
          )}
        </div>
      </div>

      {/* Companion HashMap Visual Buckets (shown when algorithm uses a Map) */}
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

      {/* Companion HashSet Visual Chips */}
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
