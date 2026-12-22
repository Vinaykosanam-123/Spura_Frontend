"use client";

import { memo, useEffect, useRef, useState } from "react";
import Link from "next/link";

const DEMO_STEPS = [
  {
    step: 1,
    activeLine: 2,
    line: "int left = 0, right = 4;",
    leftIdx: 0,
    rightIdx: 4,
    sum: "2 + 15 = 17",
    comparison: "17 > 9",
    status: "Sum too large (17 > 9) → Move right pointer left (right--)",
    matched: false,
  },
  {
    step: 2,
    activeLine: 8,
    line: "right--; // right = 3",
    leftIdx: 0,
    rightIdx: 3,
    sum: "2 + 11 = 13",
    comparison: "13 > 9",
    status: "Sum too large (13 > 9) → Move right pointer left (right--)",
    matched: false,
  },
  {
    step: 3,
    activeLine: 10,
    line: "left++; // left = 1",
    leftIdx: 0,
    rightIdx: 2,
    sum: "2 + 6 = 8",
    comparison: "8 < 9",
    status: "Sum too small (8 < 9) → Increment left pointer (left++)",
    matched: false,
  },
  {
    step: 4,
    activeLine: 6,
    line: "return new int[]{1, 2};",
    leftIdx: 1,
    rightIdx: 2,
    sum: "3 + 6 = 9",
    comparison: "9 == 9 ✓",
    status: "Target Matched in O(n) Time & O(1) Space → return new int[]{1, 2}",
    matched: true,
  },
] as const;

const JAVA_LINES = [
  { ln: 1, indent: 0, content: <><span style={{ color: "var(--accent-rose)", fontWeight: 700 }}>public int</span>[] <span style={{ color: "var(--brand-primary)", fontWeight: 700 }}>twoSumSorted</span>(<span style={{ color: "var(--accent-amber)", fontWeight: 600 }}>int</span>[] nums, <span style={{ color: "var(--accent-amber)", fontWeight: 600 }}>int</span> target) {'{'}</> },
  { ln: 2, indent: 1, content: <><span style={{ color: "var(--accent-amber)", fontWeight: 600 }}>int</span> left = <span style={{ color: "var(--accent-cyan)", fontWeight: 700 }}>0</span>, right = nums.length - <span style={{ color: "var(--accent-cyan)", fontWeight: 700 }}>1</span>;</> },
  { ln: 3, indent: 1, content: <><span style={{ color: "var(--accent-rose)", fontWeight: 700 }}>while</span> (left &lt; right) {'{'}</> },
  { ln: 4, indent: 2, content: <><span style={{ color: "var(--accent-amber)", fontWeight: 600 }}>int</span> currSum = nums[left] + nums[right];</> },
  { ln: 5, indent: 2, content: <><span style={{ color: "var(--accent-rose)", fontWeight: 700 }}>if</span> (currSum == target)</> },
  { ln: 6, indent: 3, content: <><span style={{ color: "var(--accent-emerald)", fontWeight: 700 }}>return new int</span>[]{'{'}left, right{'}'};  <span style={{ color: "var(--text-muted)" }}>// O(n) Match!</span></> },
  { ln: 7, indent: 2, content: <><span style={{ color: "var(--accent-rose)", fontWeight: 700 }}>else if</span> (currSum &gt; target)</> },
  { ln: 8, indent: 3, content: <>right--;  <span style={{ color: "var(--text-muted)" }}>// Shrink from right</span></> },
  { ln: 9, indent: 2, content: <><span style={{ color: "var(--accent-rose)", fontWeight: 700 }}>else</span></> },
  { ln: 10, indent: 3, content: <>left++;   <span style={{ color: "var(--text-muted)" }}>// Advance from left</span></> },
  { ln: 11, indent: 1, content: <>{'}'}</> },
  { ln: 12, indent: 0, content: <>{'}'}</> },
];

const DEMO_ARRAY = [2, 3, 6, 11, 15];

function HeroJavaVisualizerInner() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [demoStep, setDemoStep] = useState<number>(1);
  const [demoAutoPlay, setDemoAutoPlay] = useState<boolean>(true);
  const [isVisible, setIsVisible] = useState<boolean>(true);

  // Pause background timer when scrolled off-screen or tab is hidden (zero wasted CPU/re-renders)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onVisibilityChange = () => {
      if (document.hidden) setIsVisible(false);
      else setIsVisible(true);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const onCvState = (event: Event) => {
      const skipped = (event as Event & { skipped?: boolean }).skipped;
      setIsVisible(!skipped);
    };
    el.addEventListener("contentvisibilityautostatechange", onCvState);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) setIsVisible(entry.isIntersecting && !document.hidden);
        },
        { rootMargin: "160px" },
      );
      observer.observe(el);
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      el.removeEventListener("contentvisibilityautostatechange", onCvState);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!demoAutoPlay || !isVisible) return;
    const timer = setInterval(() => {
      setDemoStep((prev) => (prev >= 4 ? 1 : prev + 1));
    }, 2200);
    return () => clearInterval(timer);
  }, [demoAutoPlay, isVisible]);

  const currentDemo = DEMO_STEPS[demoStep - 1];

  return (
    <div
      ref={containerRef}
      style={{
        backgroundColor: "var(--bg-surface)",
        borderRadius: "var(--radius-lg)",
        border: "1px solid var(--border-strong)",
        boxShadow: "var(--shadow-elevated)",
        overflow: "hidden",
        contain: "layout style paint",
      }}
    >
      {/* Top Window Bar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.75rem",
          padding: "0.85rem 1.15rem",
          backgroundColor: "var(--bg-surface-elevated)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", minWidth: 0 }}>
          <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
            <span style={{ width: "11px", height: "11px", borderRadius: "50%", backgroundColor: "#EF4444" }} />
            <span style={{ width: "11px", height: "11px", borderRadius: "50%", backgroundColor: "#F59E0B" }} />
            <span style={{ width: "11px", height: "11px", borderRadius: "50%", backgroundColor: "#10B981" }} />
          </div>
          <span style={{ fontSize: "0.84rem", fontWeight: 700, color: "var(--text-primary)" }}>
            Two Sum II — Live Two-Pointer Memory Trace
          </span>
          <span
            style={{
              fontSize: "0.68rem",
              fontWeight: 700,
              padding: "2px 8px",
              borderRadius: "999px",
              backgroundColor: "rgba(16, 185, 129, 0.14)",
              color: "var(--accent-emerald)",
              border: "1px solid rgba(16, 185, 129, 0.3)",
            }}
          >
            ● Java 21 Live
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setDemoAutoPlay((p) => !p)}
            style={{
              padding: "4px 11px",
              fontSize: "0.74rem",
              backgroundColor: demoAutoPlay ? "rgba(234, 88, 12, 0.14)" : "var(--bg-surface)",
              border: `1px solid ${demoAutoPlay ? "var(--brand-primary)" : "var(--border-subtle)"}`,
              color: demoAutoPlay ? "var(--brand-primary)" : "var(--text-secondary)",
              borderRadius: "999px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {demoAutoPlay ? "⏸ Auto-Playing" : "▶ Auto-Play"}
          </button>
          <button
            type="button"
            onClick={() => {
              setDemoAutoPlay(false);
              setDemoStep((s) => (s <= 1 ? 4 : s - 1));
            }}
            style={{
              padding: "4px 10px",
              fontSize: "0.75rem",
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-primary)",
              borderRadius: "6px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            ◀ Prev
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: "4px", padding: "0 4px" }}>
            {[1, 2, 3, 4].map((s) => (
              <button
                key={s}
                type="button"
                aria-label={`Jump to step ${s}`}
                onClick={() => {
                  setDemoAutoPlay(false);
                  setDemoStep(s);
                }}
                style={{
                  width: demoStep === s ? "22px" : "8px",
                  height: "8px",
                  borderRadius: "999px",
                  backgroundColor:
                    demoStep === s
                      ? s === 4
                        ? "var(--accent-emerald)"
                        : "var(--brand-primary)"
                      : "var(--border-strong)",
                  border: "none",
                  cursor: "pointer",
                  transition: "width 0.22s ease, background-color 0.22s ease",
                }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setDemoAutoPlay(false);
              setDemoStep((s) => (s >= 4 ? 1 : s + 1));
            }}
            style={{
              padding: "4px 10px",
              fontSize: "0.75rem",
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-primary)",
              borderRadius: "6px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Next ▶
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2" style={{ minHeight: "380px" }}>
        {/* Left Pane: Animated Code Trace */}
        <div
          className="border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)]"
          style={{
            backgroundColor: "var(--bg-code)",
            padding: "1.15rem 0.75rem",
            fontFamily: "var(--font-mono), ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
            fontSize: "0.82rem",
            lineHeight: 1.75,
            color: "var(--text-primary)",
            overflowX: "auto",
            minWidth: 0,
          }}
        >
          {JAVA_LINES.map((row) => {
            const isActive = currentDemo.activeLine === row.ln;
            const isSuccessLine = currentDemo.matched && (row.ln === 5 || row.ln === 6);
            return (
              <div
                key={row.ln}
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "2px 10px",
                  borderRadius: "6px",
                  borderLeft: isActive
                    ? `3px solid ${isSuccessLine ? "var(--accent-emerald)" : "var(--brand-primary)"}`
                    : "3px solid transparent",
                  backgroundColor: isActive
                    ? isSuccessLine
                      ? "rgba(16, 185, 129, 0.16)"
                      : "rgba(245, 158, 11, 0.16)"
                    : "transparent",
                  transition: "background-color 0.2s ease, border-color 0.2s ease",
                }}
              >
                <span
                  style={{
                    width: "28px",
                    fontSize: "0.72rem",
                    color: isActive ? "var(--brand-primary)" : "var(--text-muted)",
                    fontWeight: isActive ? 700 : 400,
                    userSelect: "none",
                    flexShrink: 0,
                  }}
                >
                  {String(row.ln).padStart(2, "0")}
                </span>
                <div style={{ paddingLeft: `${row.indent * 1.15}rem`, whiteSpace: "pre" }}>
                  {row.content}
                </div>
              </div>
            );
          })}

          <div
            style={{
              marginTop: "0.9rem",
              marginLeft: "0.5rem",
              marginRight: "0.5rem",
              padding: "0.6rem 0.85rem",
              borderRadius: "8px",
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
              fontSize: "0.76rem",
            }}
          >
            <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>
              Executing Line {String(currentDemo.activeLine).padStart(2, "0")}:{" "}
              <code style={{ color: "var(--brand-primary)", fontWeight: 700 }}>{currentDemo.line}</code>
            </span>
            <span style={{ color: "var(--text-muted)" }}>Step {demoStep} of 4</span>
          </div>
        </div>

        {/* Right Pane: Animated Memory Diagram */}
        <div
          style={{
            backgroundColor: "var(--bg-surface)",
            padding: "1.5rem",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", flexWrap: "wrap", gap: "0.5rem" }}>
              <span style={{ fontSize: "0.76rem", fontWeight: 800, color: "var(--brand-primary)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                Live Heap &amp; Two-Pointer Window
              </span>
              <div style={{ display: "flex", gap: "0.45rem", alignItems: "center" }}>
                <span style={{ fontSize: "0.72rem", padding: "2px 9px", borderRadius: "999px", backgroundColor: "rgba(2, 132, 199, 0.12)", color: "var(--accent-cyan)", fontWeight: 700 }}>
                  left = {currentDemo.leftIdx}
                </span>
                <span style={{ fontSize: "0.72rem", padding: "2px 9px", borderRadius: "999px", backgroundColor: "rgba(225, 29, 72, 0.12)", color: "var(--accent-rose)", fontWeight: 700 }}>
                  right = {currentDemo.rightIdx}
                </span>
                <span style={{ fontSize: "0.72rem", padding: "2px 9px", borderRadius: "999px", backgroundColor: "rgba(5, 150, 105, 0.14)", color: "var(--accent-emerald)", fontWeight: 700 }}>
                  target = 9
                </span>
              </div>
            </div>

            <div
              style={{
                padding: "1.25rem 0.85rem 1rem",
                borderRadius: "12px",
                backgroundColor: "var(--bg-code)",
                border: "1px solid var(--border-subtle)",
                marginBottom: "1.1rem",
              }}
            >
              <div style={{ display: "flex", gap: "10px" }}>
                {DEMO_ARRAY.map((val, idx) => {
                  const isLeft = idx === currentDemo.leftIdx;
                  const isRight = idx === currentDemo.rightIdx;
                  const isInWindow = idx >= currentDemo.leftIdx && idx <= currentDemo.rightIdx;
                  const isMatched = currentDemo.matched && (isLeft || isRight);

                  return (
                    <div
                      key={idx}
                      style={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        opacity: isInWindow ? 1 : 0.42,
                        transform: isLeft || isRight ? "translateY(-4px)" : "translateY(0)",
                        transition: "transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease",
                      }}
                    >
                      <div style={{ height: "26px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {isLeft && (
                          <span style={{ fontSize: "0.68rem", fontWeight: 800, padding: "2px 7px", borderRadius: "6px", backgroundColor: isMatched ? "var(--accent-emerald)" : "var(--accent-cyan)", color: "#FFFFFF" }}>
                            L ↓
                          </span>
                        )}
                        {isRight && (
                          <span style={{ fontSize: "0.68rem", fontWeight: 800, padding: "2px 7px", borderRadius: "6px", backgroundColor: isMatched ? "var(--accent-emerald)" : "var(--accent-rose)", color: "#FFFFFF" }}>
                            R ↓
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          width: "100%",
                          height: "58px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "1.15rem",
                          fontWeight: 800,
                          borderRadius: "10px",
                          backgroundColor: isMatched
                            ? "rgba(16, 185, 129, 0.2)"
                            : isLeft
                            ? "rgba(2, 132, 199, 0.14)"
                            : isRight
                            ? "rgba(225, 29, 72, 0.14)"
                            : "var(--bg-surface)",
                          border: `2px solid ${
                            isMatched
                              ? "var(--accent-emerald)"
                              : isLeft
                              ? "var(--accent-cyan)"
                              : isRight
                              ? "var(--accent-rose)"
                              : "var(--border-subtle)"
                          }`,
                          color: isMatched
                            ? "var(--accent-emerald)"
                            : isLeft
                            ? "var(--accent-cyan)"
                            : isRight
                            ? "var(--accent-rose)"
                            : "var(--text-primary)",
                          transition: "background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease",
                        }}
                      >
                        {val}
                      </div>

                      <div
                        style={{
                          fontSize: "0.7rem",
                          fontWeight: isLeft || isRight ? 700 : 500,
                          color: isLeft ? "var(--accent-cyan)" : isRight ? "var(--accent-rose)" : "var(--text-muted)",
                          marginTop: "5px",
                        }}
                      >
                        nums[{idx}]
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                padding: "0.95rem 1.1rem",
                borderRadius: "10px",
                backgroundColor: currentDemo.matched ? "rgba(16, 185, 129, 0.1)" : "var(--bg-surface-elevated)",
                border: `1px solid ${currentDemo.matched ? "rgba(16, 185, 129, 0.35)" : "var(--border-subtle)"}`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.84rem", marginBottom: "0.35rem", flexWrap: "wrap", gap: "0.5rem" }}>
                <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>
                  Pair Sum (<code style={{ fontWeight: 700 }}>nums[{currentDemo.leftIdx}] + nums[{currentDemo.rightIdx}]</code>):
                </span>
                <span style={{ fontWeight: 800, color: "var(--text-primary)", fontSize: "0.92rem" }}>
                  {currentDemo.sum}{" "}
                  <span
                    style={{
                      marginLeft: "6px",
                      padding: "1px 7px",
                      borderRadius: "6px",
                      fontSize: "0.74rem",
                      backgroundColor: currentDemo.matched ? "rgba(16, 185, 129, 0.18)" : "rgba(245, 158, 11, 0.18)",
                      color: currentDemo.matched ? "var(--accent-emerald)" : "var(--accent-amber)",
                    }}
                  >
                    {currentDemo.comparison}
                  </span>
                </span>
              </div>
              <div style={{ fontSize: "0.83rem", color: currentDemo.matched ? "var(--accent-emerald)" : "var(--brand-primary)", fontWeight: 700 }}>
                {currentDemo.matched ? "✓ " : "→ "}
                {currentDemo.status}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap", marginTop: "1.25rem" }}>
            <span style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 500 }}>
              Arrays • Linked Lists • Binary Trees • Stacks • Heaps • AVL • Tries • DP • Graphs
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
              <Link
                href="/visualize"
                style={{
                  padding: "0.5rem 0.95rem",
                  backgroundColor: "var(--bg-surface-elevated)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-primary)",
                  borderRadius: "var(--radius-sm)",
                  fontWeight: 600,
                  fontSize: "0.82rem",
                }}
              >
                11 DSA Visualizers
              </Link>
              <Link
                href="/coding?problem=two-sum&tab=diagram"
                style={{
                  padding: "0.5rem 1.05rem",
                  background: "var(--brand-gradient)",
                  color: "var(--brand-on-primary)",
                  borderRadius: "var(--radius-sm)",
                  fontWeight: 700,
                  fontSize: "0.84rem",
                  boxShadow: "var(--brand-glow)",
                }}
              >
                Launch Compiler →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const HeroJavaVisualizer = memo(HeroJavaVisualizerInner);
export default HeroJavaVisualizer;
