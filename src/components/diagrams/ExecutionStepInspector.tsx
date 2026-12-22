"use client";

import React from "react";
import type { HeapObject, TraceStep, TraceValue } from "@/lib/trace/types";

interface ExecutionStepInspectorProps {
  sourceCode: string;
  currentStep: TraceStep;
  prevStep: TraceStep | null;
  stepIndex: number;
  totalSteps: number;
}

function formatTraceVal(val: TraceValue | undefined, heap: Record<string, HeapObject | null>): string {
  if (!val) return "null";
  if (val.t === "p") return val.r;
  const obj = heap[val.id];
  if (!obj) return "null";
  if (obj.kind === "list" || obj.kind === "tuple" || obj.kind === "deque") {
    const preview = obj.items.slice(0, 8).map((x) => formatTraceVal(x, heap)).join(", ");
    return `[${preview}${obj.len > 8 ? ", …" : ""}]`;
  }
  if (obj.kind === "set" || obj.kind === "frozenset") {
    const preview = obj.items.slice(0, 8).map((x) => formatTraceVal(x, heap)).join(", ");
    return `{${preview}${obj.len > 8 ? ", …" : ""}}`;
  }
  if (obj.kind === "dict") {
    const preview = obj.entries
      .slice(0, 6)
      .map(([k, v]) => `${formatTraceVal(k, heap)}: ${formatTraceVal(v, heap)}`)
      .join(", ");
    return `{${preview}${obj.len > 6 ? ", …" : ""}}`;
  }
  if (obj.kind === "object") {
    const valField = obj.fields.find(([f]) => f === "val" || f === "value" || f === "data");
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
    if (name.startsWith("__") || name === "self" || name === "this") continue;
    const prevVal = prevVarMap.get(name);
    const curStr = formatTraceVal(val, curHeap);
    const prevStr = prevVal !== undefined ? formatTraceVal(prevVal, prevHeap) : null;

    if (val.t === "p") {
      const isNew = prevVal === undefined;
      const changed = !isNew && prevStr !== curStr;
      scalars.push({ name, value: curStr, prevValue: prevStr, changed, isNew });
      if (isNew && prevStep !== null) {
        changes.push(`${name} = ${curStr}`);
      } else if (changed) {
        changes.push(`${name}: ${prevStr} → ${curStr}`);
      }
      continue;
    }

    const obj = curHeap[val.id];
    if (!obj) {
      const isNew = prevVal === undefined;
      const changed = !isNew && prevStr !== "null";
      scalars.push({ name, value: "null", prevValue: prevStr, changed, isNew });
      if (changed) changes.push(`${name}: ${prevStr} → null`);
      continue;
    }

    if (obj.kind === "dict") {
      const prevObj = prevVal && prevVal.t === "r" ? prevHeap[prevVal.id] : null;
      const prevMap = new Map<string, string>();
      if (prevObj && prevObj.kind === "dict") {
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

    if (obj.kind === "set" || obj.kind === "frozenset") {
      const prevObj = prevVal && prevVal.t === "r" ? prevHeap[prevVal.id] : null;
      const prevSet = new Set<string>();
      if (prevObj && (prevObj.kind === "set" || prevObj.kind === "frozenset")) {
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

    // Track changes on arrays / objects for narration
    if (prevStep !== null && prevStr !== null && prevStr !== curStr) {
      if (obj.kind === "object") {
        changes.push(`${name} → ${curStr}`);
      } else if (obj.kind === "list" || obj.kind === "deque") {
        changes.push(`${name} updated (${obj.len} items)`);
      }
    }
  }

  return {
    fnName: curFrame?.name ?? "main",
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
  const codeLines = sourceCode.split("\n");
  const activeLineText = (codeLines[currentStep.line - 1] ?? "").trim();
  const { fnName, scalars, maps, sets, changes } = extractInspectorData(currentStep, prevStep);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
      {/* 1. Active Line + Plain-English What Changed Banner */}
      <div
        style={{
          borderRadius: "10px",
          border: "1px solid var(--border-strong)",
          backgroundColor: "var(--bg-surface-elevated)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "0.4rem",
            padding: "0.45rem 0.75rem",
            backgroundColor: "rgba(245, 158, 11, 0.12)",
            borderBottom: "1px solid var(--border-subtle)",
            fontSize: "0.73rem",
          }}
        >
          <span style={{ fontWeight: 700, color: "var(--brand-primary)" }}>
            Step {stepIndex + 1} / {totalSteps} · {fnName}() · Line {currentStep.line}
          </span>
          <span style={{ color: "var(--text-muted)", fontWeight: 600 }}>
            {changes.length > 0 ? "State updated" : stepIndex === 0 ? "Initial state" : "Evaluating"}
          </span>
        </div>

        {activeLineText && (
          <div
            style={{
              padding: "0.55rem 0.75rem",
              backgroundColor: "var(--bg-code)",
              fontFamily: "var(--font-mono), ui-monospace, monospace",
              fontSize: "0.78rem",
              color: "var(--text-primary)",
              overflowX: "auto",
              whiteSpace: "pre",
              borderBottom: changes.length > 0 ? "1px solid var(--border-subtle)" : "none",
            }}
          >
            <span style={{ color: "var(--brand-primary)", fontWeight: 700, marginRight: "0.55rem" }}>▶</span>
            {activeLineText}
          </div>
        )}

        <div
          style={{
            padding: "0.5rem 0.75rem",
            fontSize: "0.78rem",
            color: "var(--text-secondary)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "0.4rem",
          }}
        >
          {changes.length > 0 ? (
            <>
              <span style={{ fontWeight: 700, color: "var(--accent-emerald)" }}>Changed:</span>
              {changes.slice(0, 5).map((ch, idx) => (
                <span
                  key={idx}
                  style={{
                    fontFamily: "var(--font-mono), ui-monospace, monospace",
                    fontSize: "0.73rem",
                    padding: "2px 7px",
                    borderRadius: "6px",
                    backgroundColor: "rgba(16, 185, 129, 0.14)",
                    border: "1px solid rgba(16, 185, 129, 0.3)",
                    color: "var(--accent-emerald)",
                    fontWeight: 600,
                  }}
                >
                  {ch}
                </span>
              ))}
            </>
          ) : (
            <span style={{ color: "var(--text-muted)" }}>
              {stepIndex === 0
                ? "Starting execution — press ▶ Play or Next (▶) below to watch each variable & data structure update."
                : "Checking condition / advancing loop on this line."}
            </span>
          )}
        </div>
      </div>

      {/* 2. Live Scalar Variables Grid */}
      {scalars.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          <span
            style={{
              fontSize: "0.72rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              color: "var(--text-muted)",
            }}
          >
            Variables in Scope
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
            {scalars.map((sc) => (
              <div
                key={sc.name}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  padding: "0.35rem 0.65rem",
                  borderRadius: "8px",
                  backgroundColor: sc.changed
                    ? "rgba(245, 158, 11, 0.14)"
                    : sc.isNew && prevStep !== null
                      ? "rgba(16, 185, 129, 0.12)"
                      : "var(--bg-code)",
                  border: sc.changed
                    ? "1.5px solid var(--brand-primary)"
                    : sc.isNew && prevStep !== null
                      ? "1.5px solid var(--accent-emerald)"
                      : "1px solid var(--border-subtle)",
                  fontFamily: "var(--font-mono), ui-monospace, monospace",
                  fontSize: "0.78rem",
                }}
              >
                <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>{sc.name}</span>
                <span style={{ color: "var(--text-muted)" }}>=</span>
                {sc.changed && sc.prevValue !== null && (
                  <span style={{ color: "var(--text-muted)", textDecoration: "line-through", fontSize: "0.72rem" }}>
                    {sc.prevValue}
                  </span>
                )}
                <span
                  style={{
                    fontWeight: 700,
                    color: sc.changed
                      ? "var(--brand-primary)"
                      : sc.isNew && prevStep !== null
                        ? "var(--accent-emerald)"
                        : "var(--text-primary)",
                  }}
                >
                  {sc.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Live HashMap / Map Visual Table */}
      {maps.map((m) => (
        <div key={m.name} style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)" }}>
              HashMap: <strong style={{ color: "var(--text-primary)" }}>{m.name}</strong>
            </span>
            <span style={{ fontSize: "0.73rem", color: "var(--text-muted)" }}>
              {m.totalLen} {m.totalLen === 1 ? "entry" : "entries"}
            </span>
          </div>
          <div
            style={{
              padding: "0.65rem",
              borderRadius: "var(--radius-md)",
              backgroundColor: "var(--bg-code)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            {m.entries.length === 0 ? (
              <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontStyle: "italic", textAlign: "center", padding: "0.35rem" }}>
                {"{ }"} (Empty Map)
              </div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {m.entries.map((e, idx) => (
                  <div
                    key={`${e.key}-${idx}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      borderRadius: "7px",
                      overflow: "hidden",
                      border: e.isNew
                        ? "1.5px solid var(--accent-emerald)"
                        : e.changed
                          ? "1.5px solid var(--brand-primary)"
                          : "1px solid var(--border-strong)",
                      fontFamily: "var(--font-mono), ui-monospace, monospace",
                      fontSize: "0.78rem",
                    }}
                  >
                    <span
                      style={{
                        padding: "4px 8px",
                        backgroundColor: e.isNew
                          ? "rgba(16, 185, 129, 0.16)"
                          : "var(--bg-surface-elevated)",
                        color: "var(--text-secondary)",
                        fontWeight: 700,
                      }}
                    >
                      {e.key}
                    </span>
                    <span style={{ padding: "4px 5px", color: "var(--text-muted)", backgroundColor: "var(--bg-surface)" }}>
                      →
                    </span>
                    <span
                      style={{
                        padding: "4px 8px",
                        backgroundColor: "var(--bg-surface)",
                        color: e.isNew
                          ? "var(--accent-emerald)"
                          : e.changed
                            ? "var(--brand-primary)"
                            : "var(--text-primary)",
                        fontWeight: 700,
                      }}
                    >
                      {e.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ))}

      {/* 4. Live HashSet Visual Chips */}
      {sets.map((s) => (
        <div key={s.name} style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)" }}>
              HashSet: <strong style={{ color: "var(--text-primary)" }}>{s.name}</strong>
            </span>
            <span style={{ fontSize: "0.73rem", color: "var(--text-muted)" }}>{s.totalLen} items</span>
          </div>
          <div
            style={{
              padding: "0.65rem",
              borderRadius: "var(--radius-md)",
              backgroundColor: "var(--bg-code)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              flexWrap: "wrap",
              gap: "0.4rem",
            }}
          >
            {s.items.length === 0 ? (
              <span style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontStyle: "italic" }}>
                {"{ }"} (Empty Set)
              </span>
            ) : (
              s.items.map((it, idx) => (
                <span
                  key={`${it.value}-${idx}`}
                  style={{
                    padding: "3px 9px",
                    borderRadius: "999px",
                    fontFamily: "var(--font-mono), ui-monospace, monospace",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    backgroundColor: it.isNew ? "rgba(16, 185, 129, 0.16)" : "var(--bg-surface)",
                    border: it.isNew ? "1.5px solid var(--accent-emerald)" : "1px solid var(--border-strong)",
                    color: it.isNew ? "var(--accent-emerald)" : "var(--text-primary)",
                  }}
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
