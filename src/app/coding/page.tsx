"use client";

import React, { Suspense, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { CURATED_PROBLEMS, type DiagramType, type Problem } from "@/lib/problems";
import { executeAndTrace, preloadPythonRuntime } from "@/lib/trace/runner";
import {
  buildMinimumThreeTestCases,
  buildSmartStarterTemplate,
  getLeetCodeParamSpecs,
  joinParamFieldsToStdin,
  splitStdinToParamFields,
  wrapWithLeetCodeDriver,
} from "@/lib/starter-template";
import type { TraceResult, TraceStep } from "@/lib/trace/types";
import { recordActivity } from "@/lib/activity";
import {
  buildRecursionTree,
  extractArraysWithPointers,
  extractDpTables,
  extractLinkedLists,
  extractBinaryTrees,
  extractMemorySnapshot,
  extractStacks,
  type RecursionTreeNode,
} from "@/lib/trace/diagram-parser";
import { LinkedListDiagram } from "@/components/diagrams/LinkedListDiagram";
import { ArrayPointersDiagram } from "@/components/diagrams/ArrayPointersDiagram";
import { BinaryTreeDiagram } from "@/components/diagrams/BinaryTreeDiagram";
import { StackQueueDiagram } from "@/components/diagrams/StackQueueDiagram";
import { DpTableDiagram } from "@/components/diagrams/DpTableDiagram";
import { RecursionStackDiagram } from "@/components/diagrams/RecursionStackDiagram";
import { LiveMemoryPanel } from "@/components/diagrams/LiveMemoryPanel";
import { ExecutionStepInspector } from "@/components/diagrams/ExecutionStepInspector";

function getSampleExpected(prob: Problem): string | undefined {
  return prob.dbSamples?.[0]?.expected ?? prob.examples[0]?.output;
}

function buildStarterTemplate(
  title: string,
  lang: EditorLanguage,
  sampleStdin?: string | null,
  sampleExpected?: string | null
): string {
  return buildSmartStarterTemplate(title, lang, sampleStdin, sampleExpected);
}

function isUneditedLegacyStarter(saved: string): boolean {
  return (
    saved.includes("# --- Input Driver (parses Testcase stdin automatically) ---") &&
    saved.includes("# Write your logic here\n    pass")
  ) || (
    saved.includes("// --- Input Driver (parses Testcase stdin automatically) ---") &&
    saved.includes("// Write your logic here\n\n")
  );
}

function getDraftKey(probId: string, lang: EditorLanguage): string {
  return `spura_code_draft:${probId}:${lang}`;
}

function getSavedDraftOrTemplate(prob: Problem, lang: EditorLanguage): string {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(getDraftKey(prob.id, lang));
      if (saved && saved.trim().length > 0 && !isUneditedLegacyStarter(saved)) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
  }
  return buildStarterTemplate(prob.title, lang, prob.defaultStdin, getSampleExpected(prob));
}

function saveCodeDraft(prob: Problem, lang: EditorLanguage, nextCode: string): void {
  if (typeof window === "undefined") return;
  try {
    const key = getDraftKey(prob.id, lang);
    if (!nextCode || nextCode === buildStarterTemplate(prob.title, lang, prob.defaultStdin, getSampleExpected(prob))) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, nextCode);
    }
  } catch {
    // Ignore storage write errors
  }
}

function renderRecursionNode(node: RecursionTreeNode): React.ReactNode {
  const statusColor =
    node.status === "active"
      ? "var(--brand-primary)"
      : node.status === "returned"
      ? "var(--accent-emerald)"
      : "var(--accent-amber)";
  return (
    <div
      key={node.id}
      style={{
        marginLeft: node.depth > 1 ? "1rem" : 0,
        marginTop: "0.4rem",
        paddingLeft: node.depth > 1 ? "0.65rem" : 0,
        borderLeft: node.depth > 1 ? "2px solid var(--border-subtle)" : "none",
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.45rem",
          padding: "4px 10px",
          borderRadius: "6px",
          backgroundColor: "var(--bg-surface)",
          border: `1px solid ${statusColor}`,
          fontSize: "0.76rem",
          fontFamily: "var(--font-mono), monospace",
        }}
      >
        <span style={{ fontWeight: 700, color: statusColor }}>
          {node.name}
          {node.args}
        </span>
        {node.returnValue !== undefined && (
          <span style={{ color: "var(--accent-emerald)", fontWeight: 700 }}>
            → {node.returnValue}
          </span>
        )}
      </div>
      {node.children.length > 0 && (
        <div>{node.children.map((child) => renderRecursionNode(child))}</div>
      )}
    </div>
  );
}

type EditorLanguage = "python" | "javascript" | "cpp" | "java";

interface MonacoEditorHandle {
  deltaDecorations: (
    oldDecorations: string[],
    newDecorations: Array<{
      range: {
        startLineNumber: number;
        startColumn: number;
        endLineNumber: number;
        endColumn: number;
      };
      options: {
        isWholeLine: boolean;
        className: string;
      };
    }>
  ) => string[];
  revealLineInCenterIfOutsideViewport: (lineNumber: number) => void;
}

type DbSubmissionItem = {
  id: string;
  questionTitle?: string;
  questionSlug?: string;
  language: string;
  status: string;
  verdict: string | null;
  score: number | null;
  runtimeMs: number | null;
  createdAt: string;
};

type ConsoleTestCase = {
  id: string;
  label: string;
  stdin: string;
  expected?: string;
  isCustom?: boolean;
};

type ConsoleCaseResult = {
  caseId: string;
  label: string;
  stdin: string;
  stdout: string;
  stderr: string;
  expected?: string;
  passed: boolean | null;
  verdict: string;
  runtimeMs: number;
};

type ComplexityAnalysis = {
  timeComplexity: string;
  spaceComplexity: string;
  explanation: string;
  betterApproach?: {
    title: string;
    timeComplexity: string;
    spaceComplexity: string;
    hint: string;
  } | null;
};

type SubmitJudgeSummary = {
  status: string;
  verdict: string;
  verdictPretty: string;
  runtimeMs: number | null;
  testsPassed: number | null;
  testsTotal: number | null;
  score: number | null;
  message?: string;
};

function normalizeJudgeOutput(s: string): string {
  return s
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

function outputsMatch(actual: string, expected: string): boolean {
  const a = normalizeJudgeOutput(actual);
  const e = normalizeJudgeOutput(expected);
  if (a === e) return true;
  const stripArrayPunct = (v: string) => v.replace(/[\[\],]/g, " ").replace(/\s+/g, " ").trim();
  if ((/^\[.*\]$/.test(a) || /^\[.*\]$/.test(e)) && stripArrayPunct(a) === stripArrayPunct(e)) {
    return true;
  }
  return false;
}

function buildDefaultTestCases(prob: Problem): ConsoleTestCase[] {
  return buildMinimumThreeTestCases({
    dbSamples: prob.dbSamples,
    defaultStdin: prob.defaultStdin,
    examples: prob.examples,
  });
}

function inferDiagramType(topic: string): DiagramType {
  const t = (topic || "").toLowerCase();
  if (t.includes("linked")) return "linked_list";
  if (t.includes("tree") || t.includes("bst") || t.includes("trie") || t.includes("heap")) return "binary_tree";
  if (t.includes("stack") || t.includes("queue")) return "stack";
  if (t.includes("graph")) return "graph";
  return "array_pointers";
}

function formatTopicLabel(topic: string): string {
  if (!topic) return "Arrays & Hashing";
  return topic
    .split(/[-_\s]+/)
    .map((w) => (w.toLowerCase() === "dp" ? "DP" : w.toLowerCase() === "bst" ? "BST" : w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

function buildDefaultTemplates(title: string): Problem["templates"] {
  return {
    python: buildSmartStarterTemplate(title, "python"),
    javascript: buildSmartStarterTemplate(title, "javascript"),
    cpp: buildSmartStarterTemplate(title, "cpp"),
    java: buildSmartStarterTemplate(title, "java"),
  };
}

// Dynamic Monaco editor to avoid SSR issues
const Editor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        backgroundColor: "var(--bg-code)",
        color: "var(--text-muted)",
        fontFamily: "monospace",
        fontSize: "0.85rem",
      }}
    >
      Loading code editor...
    </div>
  ),
});

export function CodingWorkspace({
  initialSlug,
  initialTitle,
  initialLang,
  initialTab,
  backHref,
  backLabel,
  routeBase = "coding",
}: {
  initialSlug: string | null;
  initialTitle: string | null;
  initialLang: string | null;
  initialTab: string | null;
  backHref?: string;
  backLabel?: string;
  routeBase?: "coding" | "practice";
}) {
  const validInitialLang: EditorLanguage =
    initialLang === "cpp" || initialLang === "java" || initialLang === "python"
      ? initialLang
      : "java";
  const [problemsList, setProblemsList] = useState<Problem[]>(CURATED_PROBLEMS);
  const [selectedProblem, setSelectedProblem] = useState<Problem>(() => {
    if (initialSlug) {
      const found = CURATED_PROBLEMS.find((p) => p.slug === initialSlug || p.id === initialSlug);
      if (found) return found;
    }
    if (initialTitle) {
      const lower = initialTitle.trim().toLowerCase();
      const found = CURATED_PROBLEMS.find((p) => p.title.toLowerCase() === lower);
      if (found) return found;
    }
    if (initialSlug) {
      const placeholderTitle = initialTitle || "Loading problem...";
      return {
        id: initialSlug,
        dbId: initialSlug,
        slug: initialSlug,
        title: placeholderTitle,
        difficulty: "Medium",
        topic: "Algorithm",
        acceptance: "—",
        companies: [],
        diagramType: "array_pointers",
        description: "Loading problem statement from SPURA database...",
        examples: [],
        constraints: [],
        templates: buildDefaultTemplates(placeholderTitle),
        defaultStdin: "",
      };
    }
    return CURATED_PROBLEMS[0];
  });
  const [language, setLanguage] = useState<EditorLanguage>(validInitialLang);
  const [code, setCode] = useState<string>(() => getSavedDraftOrTemplate(selectedProblem, validInitialLang));
  const [stdin, setStdin] = useState<string>(() => selectedProblem.defaultStdin);
  const [testCases, setTestCases] = useState<ConsoleTestCase[]>(() => buildDefaultTestCases(selectedProblem));
  const [activeCaseIndex, setActiveCaseIndex] = useState<number>(0);
  const [caseResults, setCaseResults] = useState<ConsoleCaseResult[]>([]);
  const [activeResultCaseIndex, setActiveResultCaseIndex] = useState<number>(0);
  const [consoleMode, setConsoleMode] = useState<"idle" | "run" | "submit">("idle");
  const [submitSummary, setSubmitSummary] = useState<SubmitJudgeSummary | null>(null);
  const [complexityAnalysis, setComplexityAnalysis] = useState<ComplexityAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [openHints, setOpenHints] = useState<Record<number, boolean>>({});
  const [openTopicsAccordion, setOpenTopicsAccordion] = useState<boolean>(false);
  const [openCompaniesAccordion, setOpenCompaniesAccordion] = useState<boolean>(false);
  const [maximizedPanel, setMaximizedPanel] = useState<"none" | "left" | "editor" | "console">("none");
  const [leftCollapsed, setLeftCollapsed] = useState<boolean>(false);
  const [editorCollapsed, setEditorCollapsed] = useState<boolean>(false);
  const [leftPanePct, setLeftPanePct] = useState<number>(46);
  const [isResizingSplit, setIsResizingSplit] = useState<boolean>(false);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const descAccordionsRef = useRef<HTMLDivElement | null>(null);
  const [showProblemList, setShowProblemList] = useState(false);
  const [problemSearch, setProblemSearch] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<"All" | "Easy" | "Medium" | "Hard">("All");
  const [topicFilter, setTopicFilter] = useState<string>("All");
  const [dbSubmissions, setDbSubmissions] = useState<DbSubmissionItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(true);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const syncTheme = () => {
      setIsDarkTheme(document.documentElement.classList.contains("dark"));
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const currentProblemIndex = problemsList.findIndex((p) => p.id === selectedProblem.id || p.slug === selectedProblem.slug);
  const problemTopics = ["All", ...Array.from(new Set(problemsList.map((p) => p.topic)))];
  const filteredProblems = problemsList.filter((p) => {
    if (difficultyFilter !== "All" && p.difficulty !== difficultyFilter) return false;
    if (topicFilter !== "All" && p.topic !== topicFilter) return false;
    const q = problemSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.topic.toLowerCase().includes(q) ||
      p.companies.some((c) => c.toLowerCase().includes(q))
    );
  });

  const stepAdjacentProblem = (delta: number) => {
    const idx = currentProblemIndex >= 0 ? currentProblemIndex : 0;
    const nextIdx = (idx + delta + problemsList.length) % problemsList.length;
    handleProblemChange(problemsList[nextIdx]);
  };

  // Left Pane Active Tab: "description" | "diagram" | "submissions"
  const [activeLeftTab, setActiveLeftTab] = useState<"description" | "diagram" | "submissions">(() =>
    initialTab === "diagram" ? "diagram" : "description"
  );

  // Trace & Diagram State
  const [traceResult, setTraceResult] = useState<TraceResult | null>(null);
  const [diagramNotice, setDiagramNotice] = useState<string>("");
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isTracing, setIsTracing] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(650);
  const playTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Console / Output state (open by default on Testcase tab, LeetCode-style)
  const [showConsole, setShowConsole] = useState<boolean>(true);
  const [consoleTab, setConsoleTab] = useState<"testcase" | "result">("testcase");
  const [consoleHeight, setConsoleHeight] = useState<number>(235);
  const [isResizingConsole, setIsResizingConsole] = useState<boolean>(false);
  const [outputStdout, setOutputStdout] = useState<string>("");
  const [outputStderr, setOutputStderr] = useState<string>("");
  const [runVerdict, setRunVerdict] = useState<string | null>(null);
  const [executionTimeMs, setExecutionTimeMs] = useState<number | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  // Editor ref
  const editorRef = useRef<MonacoEditorHandle | null>(null);
  const decorationsRef = useRef<string[]>([]);

  // Only lazily warm up Pyodide (25MB WASM) when the student actually selects Python 3,
  // during browser idle time — keeping Java (default) and C++ 100% instant with zero main-thread freeze.
  useEffect(() => {
    if (language !== "python") return;
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(
        () => preloadPythonRuntime(),
        { timeout: 2500 },
      );
      return () => {
        if ("cancelIdleCallback" in window) {
          (window as Window & { cancelIdleCallback: (h: number) => void }).cancelIdleCallback(id);
        }
      };
    }
    const timer = setTimeout(() => {
      preloadPythonRuntime();
    }, 1200);
    return () => clearTimeout(timer);
  }, [language]);

  useEffect(() => {
    if (!showProblemList) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowProblemList(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showProblemList]);

  // Hydrate full problem statement/samples/hints from PostgreSQL
  const hydrateProblemFromDb = async (prob: Problem) => {
    const needsStatement =
      !prob.description || prob.description === "Loading problem statement from SPURA database...";
    const needsSamples = !prob.dbSamples || prob.dbSamples.length === 0;
    if (!needsStatement && !needsSamples) {
      return;
    }
    try {
      const lookupKey = prob.dbId || prob.slug || prob.id;
      const [bankDetailRes, qDetailRes] = await Promise.all([
        fetch(`/api/v1/me/bank/questions/${encodeURIComponent(lookupKey)}`, {
          credentials: "include",
        }).catch(() => null),
        needsStatement
          ? fetch(`/api/v1/me/questions/${encodeURIComponent(lookupKey)}`, {
              credentials: "include",
            }).catch(() => null)
          : Promise.resolve(null),
      ]);

      const bankData = bankDetailRes && bankDetailRes.ok ? await bankDetailRes.json().catch(() => null) : null;
      const qData = qDetailRes && qDetailRes.ok ? await qDetailRes.json().catch(() => null) : null;
      const q = bankData?.question || qData?.question;
      if (!q) return;

      const rawSamples: Array<{ id?: string; stdin: string; expected: string }> =
        Array.isArray(bankData?.samples) && bankData.samples.length > 0
          ? bankData.samples
          : Array.isArray(qData?.samples)
          ? qData.samples
          : [];
      const companies: Array<{ name: string }> = Array.isArray(bankData?.companies) ? bankData.companies : [];
      const hints: Array<{ sequence: number; hint: string }> = Array.isArray(bankData?.hints) ? bankData.hints : [];
      const versionObj = (qData?.question?.version || q.version) as Record<string, unknown> | undefined;
      const statementText =
        q.statement || (versionObj?.statement as string | undefined) || q.description || prob.description;
      const constraintsRaw = q.constraints || (versionObj?.constraintsText as string | undefined);
      const capDiff: "Easy" | "Medium" | "Hard" =
        String(q.difficulty || "").toLowerCase() === "hard"
          ? "Hard"
          : String(q.difficulty || "").toLowerCase() === "medium"
          ? "Medium"
          : String(q.difficulty || "").toLowerCase() === "easy"
          ? "Easy"
          : prob.difficulty;

      const hydrated: Problem = {
        ...prob,
        dbId: q.id || prob.dbId,
        slug: q.slug || prob.slug,
        title: q.title || prob.title,
        difficulty: capDiff,
        topic: q.topic ? formatTopicLabel(String(q.topic)) : prob.topic,
        diagramType: q.topic ? inferDiagramType(String(q.topic)) : prob.diagramType,
        description: statementText,
        examples:
          prob.examples.length > 0 && !needsStatement
            ? prob.examples
            : rawSamples.map((s) => ({ input: s.stdin, output: s.expected })),
        dbSamples: rawSamples.length > 0 ? rawSamples : prob.dbSamples,
        hints: hints.length > 0 ? hints : prob.hints,
        constraints: constraintsRaw
          ? String(constraintsRaw)
              .split(/\r?\n/)
              .map((line: string) => line.replace(/^[-•*]\s*/, "").trim())
              .filter(Boolean)
          : prob.constraints,
        companies: companies.length > 0 ? companies.map((c) => c.name) : prob.companies,
        defaultStdin: rawSamples[0]?.stdin ?? prob.defaultStdin,
      };
      setProblemsList((prev) => {
        const exists = prev.some(
          (item) => item.slug === hydrated.slug || item.id === hydrated.id || (hydrated.dbId && item.dbId === hydrated.dbId)
        );
        if (!exists) return [hydrated, ...prev];
        return prev.map((item) =>
          item.slug === hydrated.slug || item.id === hydrated.id || (hydrated.dbId && item.dbId === hydrated.dbId)
            ? hydrated
            : item
        );
      });
      setSelectedProblem((curr) => {
        const isMatch =
          curr.slug === hydrated.slug ||
          curr.id === hydrated.id ||
          (hydrated.dbId && (curr.id === hydrated.dbId || curr.dbId === hydrated.dbId));
        if (isMatch) {
          if (hydrated.defaultStdin) {
            setStdin((prevStdin) => (prevStdin ? prevStdin : hydrated.defaultStdin));
          }
          setTestCases((prevCases) => {
            const uneditedSingle =
              prevCases.length <= 1 && !prevCases[0]?.isCustom && (!prevCases[0]?.stdin || prevCases[0]?.stdin === curr.defaultStdin);
            return uneditedSingle ? buildDefaultTestCases(hydrated) : prevCases;
          });
          setCode((prevCode) => {
            const generic = buildStarterTemplate(curr.title, language, curr.defaultStdin);
            if (!prevCode || prevCode === generic) {
              return getSavedDraftOrTemplate(hydrated, language);
            }
            return prevCode;
          });
        }
        return isMatch ? hydrated : curr;
      });
    } catch {
      // Keep local fallback
    }
  };

  // Immediately hydrate initial problem if opened via /practice/[questionId] or deep link
  useEffect(() => {
    if (initialSlug) {
      void hydrateProblemFromDb(selectedProblem);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load 522+ database questions and persisted user submissions from PostgreSQL
  useEffect(() => {
    let cancelled = false;
    async function loadFromDatabase() {
      try {
        const [bankRes, subRes] = await Promise.all([
          fetch("/api/v1/me/bank/questions?limit=1000", { credentials: "include" }),
          fetch("/api/v1/me/submissions", { credentials: "include" }),
        ]);

        if (!cancelled && subRes.ok) {
          const subData = await subRes.json();
          if (Array.isArray(subData.submissions)) {
            setDbSubmissions(subData.submissions);
          }
        }

        if (!cancelled && bankRes.ok) {
          const bankData = await bankRes.json();
          const dbQuestions: Array<{
            id: string;
            slug: string;
            title: string;
            topic: string;
            difficulty: string;
            acceptance?: number | string | null;
            companies?: Array<{ slug: string; name: string }>;
          }> = Array.isArray(bankData.questions) ? bankData.questions : [];

          if (dbQuestions.length > 0) {
            const bySlug = new Map(dbQuestions.map((q) => [q.slug, q]));
            const merged: Problem[] = CURATED_PROBLEMS.map((cur) => {
              const match = bySlug.get(cur.slug);
              if (!match) return cur;
              bySlug.delete(cur.slug);
              return {
                ...cur,
                dbId: match.id,
                companies:
                  cur.companies.length > 0
                    ? cur.companies
                    : (match.companies || []).map((c) => c.name),
              };
            });

            for (const dbQ of bySlug.values()) {
              const capDiff: "Easy" | "Medium" | "Hard" =
                dbQ.difficulty === "hard" ? "Hard" : dbQ.difficulty === "medium" ? "Medium" : "Easy";
              merged.push({
                id: dbQ.id,
                dbId: dbQ.id,
                slug: dbQ.slug,
                title: dbQ.title,
                difficulty: capDiff,
                topic: formatTopicLabel(dbQ.topic),
                acceptance: dbQ.acceptance != null ? `${dbQ.acceptance}%` : "52.0%",
                companies: (dbQ.companies || []).map((c) => c.name),
                diagramType: inferDiagramType(dbQ.topic),
                description: "Loading problem statement from SPURA database...",
                examples: [],
                constraints: [],
                templates: buildDefaultTemplates(dbQ.title),
                defaultStdin: "",
              });
            }

            setProblemsList(merged);
            if (initialSlug || initialTitle) {
              const lowerTitle = initialTitle?.trim().toLowerCase();
              const target = merged.find(
                (p) =>
                  (initialSlug && (p.slug === initialSlug || p.id === initialSlug || p.dbId === initialSlug)) ||
                  (lowerTitle && p.title.toLowerCase() === lowerTitle)
              );
              if (target) {
                setSelectedProblem((curr) => {
                  const alreadyHydrated =
                    (curr.id === target.id || curr.dbId === target.dbId || curr.slug === target.slug) &&
                    curr.description !== "Loading problem statement from SPURA database...";
                  return alreadyHydrated ? { ...target, ...curr, dbId: target.dbId || curr.dbId } : target;
                });
                setCode((prev) => (prev && prev.trim() ? prev : getSavedDraftOrTemplate(target, validInitialLang)));
                if (target.defaultStdin) {
                  setStdin((prev) => prev || target.defaultStdin);
                }
                void hydrateProblemFromDb(target);
              }
            } else if (merged[0]?.dbId) {
              const firstWithDb = { ...merged[0] };
              setSelectedProblem((curr) => (curr.slug === firstWithDb.slug ? { ...curr, dbId: firstWithDb.dbId } : curr));
              void hydrateProblemFromDb(firstWithDb);
            }
          }
        }
      } catch {
        // Offline / unauthenticated fallback uses CURATED_PROBLEMS
      }
    }
    void loadFromDatabase();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSlug, initialTitle, validInitialLang]);

  // When problem changes
  const handleProblemChange = (prob: Problem) => {
    setSelectedProblem(prob);
    setCode(getSavedDraftOrTemplate(prob, language));
    const nextCases = buildDefaultTestCases(prob);
    setTestCases(nextCases);
    setActiveCaseIndex(0);
    setCaseResults([]);
    setActiveResultCaseIndex(0);
    setConsoleMode("idle");
    setSubmitSummary(null);
    setComplexityAnalysis(null);
    setOpenHints({});
    setStdin(nextCases[0]?.stdin ?? prob.defaultStdin);
    setTraceResult(null);
    setDiagramNotice("");
    setCurrentStepIndex(0);
    setOutputStdout("");
    setOutputStderr("");
    setRunVerdict(null);
    setExecutionTimeMs(null);
    setConsoleTab("testcase");
    setActiveLeftTab("description");
    void hydrateProblemFromDb(prob);
    if (typeof window !== "undefined") {
      const nextUrl =
        routeBase === "practice" && prob.dbId
          ? `/practice/${encodeURIComponent(prob.dbId)}`
          : `/coding?problem=${encodeURIComponent(prob.slug)}`;
      window.history.replaceState(null, "", nextUrl);
    }
  };

  // When language changes
  const handleLanguageChange = (lang: EditorLanguage) => {
    setLanguage(lang);
    setCode(getSavedDraftOrTemplate(selectedProblem, lang));
    setTraceResult(null);
    setDiagramNotice("");
    setCurrentStepIndex(0);
  };

  const handleEditorDidMount = (editor: unknown) => {
    editorRef.current = editor as MonacoEditorHandle;
  };

  // Playback timer loop
  const totalSteps = traceResult?.steps?.length || 0;
  useEffect(() => {
    if (isPlaying && totalSteps > 0) {
      playTimerRef.current = setTimeout(() => {
        if (currentStepIndex < totalSteps - 1) {
          setCurrentStepIndex((prev) => prev + 1);
        } else {
          setIsPlaying(false);
        }
      }, playbackSpeed);
    } else {
      if (playTimerRef.current) clearTimeout(playTimerRef.current);
    }
    return () => {
      if (playTimerRef.current) clearTimeout(playTimerRef.current);
    };
  }, [isPlaying, currentStepIndex, totalSteps, playbackSpeed]);

  // Synchronize line highlight in Monaco editor with current diagram step
  useEffect(() => {
    if (!editorRef.current || !traceResult || traceResult.steps.length === 0) {
      if (editorRef.current && decorationsRef.current.length > 0) {
        decorationsRef.current = editorRef.current.deltaDecorations(decorationsRef.current, []);
      }
      return;
    }

    const step = traceResult.steps[currentStepIndex];
    if (!step || !step.line) return;

    const line = step.line;
    decorationsRef.current = editorRef.current.deltaDecorations(decorationsRef.current, [
      {
        range: {
          startLineNumber: line,
          startColumn: 1,
          endLineNumber: line,
          endColumn: 1000,
        },
        options: {
          isWholeLine: true,
          className: "editor-highlight-line",
        },
      },
    ]);

    editorRef.current.revealLineInCenterIfOutsideViewport(line);
  }, [traceResult, currentStepIndex]);

  const findFirstActiveDiagramStep = (steps: TraceStep[], preferredType: DiagramType): number => {
    if (!steps || steps.length === 0) return 0;

    const hasDiagram = (s: TraceStep, matchPreferred: boolean): boolean => {
      if (!s || !s.heap) return false;
      if (matchPreferred) {
        if (preferredType === "linked_list") return extractLinkedLists(s, s.heap).length > 0;
        if (preferredType === "binary_tree") return extractBinaryTrees(s, s.heap).length > 0;
        if (preferredType === "stack") return extractStacks(s, s.heap).length > 0;
        if (preferredType === "array_pointers") return extractArraysWithPointers(s, s.heap).length > 0;
      }
      return (
        extractLinkedLists(s, s.heap).length > 0 ||
        extractBinaryTrees(s, s.heap).length > 0 ||
        extractStacks(s, s.heap).length > 0 ||
        extractArraysWithPointers(s, s.heap).length > 0
      );
    };

    const isInsideUserFunction = (s: TraceStep) =>
      s.stack.some(
        (f) =>
          f.name !== "Global frame" &&
          f.name !== "<listcomp>" &&
          f.name !== "<dictcomp>" &&
          f.name !== "<setcomp>" &&
          f.name !== "<genexpr>"
      );

    // Prefer landing inside solve()/user functions rather than the stdin Input Driver
    for (const matchPreferred of [true, false]) {
      for (let i = 0; i < steps.length; i++) {
        if (isInsideUserFunction(steps[i]) && hasDiagram(steps[i], matchPreferred)) return i;
      }
    }
    for (const matchPreferred of [true, false]) {
      for (let i = 0; i < steps.length; i++) {
        if (hasDiagram(steps[i], matchPreferred)) return i;
      }
    }
    return 0;
  };

  const runTraceForLanguage = async (lang: "java" | "python" | "javascript", source: string) => {
    setDiagramNotice("");
    setIsTracing(true);
    setIsRunning(true);
    setActiveLeftTab("diagram");
    setShowConsole(true);
    setConsoleTab("result");
    setConsoleMode("run");
    const activeTc = testCases[activeCaseIndex] || testCases[0] || {
      id: "case-1",
      label: "Case 1",
      stdin,
    };
    const traceStdin = activeTc.stdin ?? stdin;
    const startTime = performance.now();

    try {
      const executableSource = wrapWithLeetCodeDriver(source, lang, {
        title: selectedProblem.title,
        sampleStdin: traceStdin,
        sampleExpected: activeTc.expected ?? null,
      });
      const res = await executeAndTrace(lang, executableSource, traceStdin, { trace: true });
      // Filter out stdin/main boilerplate frames so the visual diagram focuses purely on the user's algorithm method
      const BOILERPLATE_FNS = new Set([
        "parseInts",
        "parseIntVal",
        "nextNonEmpty",
        "parseMatrix",
        "parseStrings",
        "unquote",
        "printOut",
        "readAll",
      ]);
      const rawSteps = res.steps || [];
      const userMethodSteps = rawSteps.filter((st) => {
        const fn = st.stack?.[st.stack.length - 1]?.name ?? "";
        return fn !== "main" && fn !== "<module>" && !BOILERPLATE_FNS.has(fn);
      });
      const cleanedSteps =
        userMethodSteps.length > 0
          ? userMethodSteps
          : rawSteps.filter((st) => {
              const fn = st.stack?.[st.stack.length - 1]?.name ?? "";
              return !BOILERPLATE_FNS.has(fn);
            });
      const filteredRes: TraceResult = { ...res, steps: cleanedSteps };
      const elapsed = Math.round(performance.now() - startTime);
      const runtime = typeof res.runtimeMs === "number" ? res.runtimeMs : elapsed;
      setExecutionTimeMs(runtime);
      setTraceResult(filteredRes);
      const initialStep = findFirstActiveDiagramStep(cleanedSteps, selectedProblem.diagramType);
      setCurrentStepIndex(initialStep);
      setOutputStdout(res.stdout);
      const hasExpected = typeof activeTc.expected === "string" && activeTc.expected.trim().length > 0;
      const passed = res.error
        ? false
        : hasExpected
        ? outputsMatch(res.stdout || "", activeTc.expected!)
        : null;
      const verdict = res.error
        ? "Runtime Error"
        : passed === true
        ? "Accepted"
        : passed === false
        ? "Wrong Answer"
        : "Finished";
      setOutputStderr(res.error ? res.error.message : "");
      setRunVerdict(verdict);
      setCaseResults([
        {
          caseId: activeTc.id,
          label: activeTc.label,
          stdin: traceStdin,
          stdout: res.stdout || "",
          stderr: res.error ? res.error.message : "",
          expected: activeTc.expected,
          passed,
          verdict,
          runtimeMs: runtime,
        },
      ]);
      setActiveResultCaseIndex(0);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setOutputStderr(msg);
      setRunVerdict("Runtime Error");
      setCaseResults([
        {
          caseId: activeTc.id,
          label: activeTc.label,
          stdin: traceStdin,
          stdout: "",
          stderr: msg,
          expected: activeTc.expected,
          passed: false,
          verdict: "Runtime Error",
          runtimeMs: 0,
        },
      ]);
      setActiveResultCaseIndex(0);
    } finally {
      setIsTracing(false);
      setIsRunning(false);
    }
  };

  const handleRunAndAnimate = async () => {
    if (language !== "java" && language !== "python" && language !== "javascript") {
      setActiveLeftTab("diagram");
      setDiagramNotice(
        `Live step-by-step diagram tracing runs in Java (JDK 21) and Python 3. Click "Run" to execute ${language.toUpperCase()} testcases in the console, or switch to Java (JDK 21) to watch memory pointers step.`
      );
      return;
    }

    await runTraceForLanguage(language, code);
  };

  // Multi-testcase LeetCode-style Run
  const handleFastRun = async () => {
    setIsRunning(true);
    setShowConsole(true);
    setConsoleTab("result");
    setConsoleMode("run");
    setSubmitSummary(null);
    setOutputStderr("");

    const activeCases =
      testCases.length > 0
        ? testCases
        : [{ id: "case-1", label: "Case 1", stdin, isCustom: true }];

    const results: ConsoleCaseResult[] = [];
    let totalMs = 0;

    try {
      for (let i = 0; i < activeCases.length; i++) {
        const tc = activeCases[i];
        const t0 = performance.now();
        const executableCode = wrapWithLeetCodeDriver(code, language, {
          title: selectedProblem.title,
          sampleStdin: tc.stdin,
          sampleExpected: tc.expected ?? null,
        });
        const res = await executeAndTrace(language, executableCode, tc.stdin, { trace: false });
        const elapsed = Math.round(performance.now() - t0);
        const runtimeMs = typeof res.runtimeMs === "number" ? res.runtimeMs : elapsed;
        totalMs += runtimeMs;

        const hasExpected = typeof tc.expected === "string" && tc.expected.trim().length > 0 && !tc.isCustom;
        const errText = res.error ? res.error.message : "";
        const passed = errText
          ? false
          : hasExpected
          ? outputsMatch(res.stdout || "", tc.expected!)
          : null;
        const caseVerdict = errText
          ? "Runtime Error"
          : passed === true
          ? "Accepted"
          : passed === false
          ? "Wrong Answer"
          : "Finished";

        results.push({
          caseId: tc.id,
          label: tc.label,
          stdin: tc.stdin,
          stdout: res.stdout || "",
          stderr: errText,
          expected: hasExpected ? tc.expected : undefined,
          passed,
          verdict: caseVerdict,
          runtimeMs,
        });
      }

      setCaseResults(results);
      setExecutionTimeMs(totalMs);

      const firstFailedIdx = results.findIndex((r) => r.passed === false || Boolean(r.stderr));
      const focusIdx = firstFailedIdx >= 0 ? firstFailedIdx : 0;
      setActiveResultCaseIndex(focusIdx);
      setOutputStdout(results[focusIdx]?.stdout ?? "");
      setOutputStderr(results[focusIdx]?.stderr ?? "");

      const anyRuntimeErr = results.some((r) => Boolean(r.stderr));
      const anyWrong = results.some((r) => r.passed === false && !r.stderr);
      const allCheckedPassed = results.some((r) => r.passed !== null) && results.every((r) => r.passed !== false);

      setRunVerdict(
        anyRuntimeErr
          ? "Runtime Error"
          : anyWrong
          ? "Wrong Answer"
          : allCheckedPassed
          ? "Accepted"
          : "Finished"
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setOutputStderr(msg);
      setRunVerdict("Runtime Error");
    } finally {
      setIsRunning(false);
    }
  };

  // Instant static Big-O analyzer fallback so the Complexity button ALWAYS works even without backend AI keys
  const estimateStaticComplexity = (src: string): ComplexityAnalysis => {
    const clean = src
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*/g, "")
      // Strip main/stdin helpers so only the user's solution logic is analyzed
      .split(/public\s+static\s+void\s+main\s*\(/)[0] || src;

    const hasBinaryHalving =
      /\bmid\b/.test(clean) && (/\/\s*2|>>>\s*1|>>\s*1/.test(clean)) && /\bwhile\s*\(/.test(clean);
    const hasSort = /\.sort\s*\(|Arrays\.sort|Collections\.sort|\bsorted\s*\(/.test(clean);
    const loopMatches = clean.match(/\b(for|while)\s*\(/g) ?? [];
    const hasNestedLoop =
      /\b(for|while)\s*\([^{]*\{[\s\S]*?\b(for|while)\s*\(/.test(clean);
    const usesExtraDS =
      /\b(HashMap|HashSet|TreeMap|TreeSet|PriorityQueue|ArrayDeque|Stack|Queue|LinkedList|new\s+\w+\s*\[|dict\(|set\()/.test(
        clean
      );
    const usesRecursion = (() => {
      const fnMatch = clean.match(/(?:public\s+static|private\s+static|def|function)\s+(?:[\w<>\[\]]+\s+)?([a-zA-Z_]\w*)\s*\(/);
      if (!fnMatch) return false;
      const fnName = fnMatch[1];
      if (fnName === "main") return false;
      const occurrences = clean.match(new RegExp(`\\b${fnName}\\s*\\(`, "g")) ?? [];
      return occurrences.length >= 2;
    })();

    let timeComplexity = "O(1)";
    let explanation = "Executes a constant number of operations with no input-dependent loops.";
    if (hasBinaryHalving) {
      timeComplexity = "O(log n)";
      explanation =
        "Divides the search range in half on each iteration via midpoint calculation (s + (e - s) / 2), giving logarithmic O(log n) time.";
    } else if (hasNestedLoop) {
      timeComplexity = "O(n²)";
      explanation =
        "Contains a nested loop over the input, leading to quadratic O(n²) worst-case time complexity.";
    } else if (hasSort) {
      timeComplexity = "O(n log n)";
      explanation =
        "Uses built-in comparison sorting (O(n log n)) alongside linear processing.";
    } else if (loopMatches.length >= 1) {
      timeComplexity = "O(n)";
      explanation =
        "Iterates linearly over the input elements in a single pass (or sequential passes), giving O(n) time.";
    } else if (usesRecursion) {
      timeComplexity = "O(n)";
      explanation = "Uses recursion over the input structure (stack depth proportional to input size).";
    }

    const spaceComplexity = usesExtraDS || usesRecursion ? "O(n)" : "O(1)";
    if (spaceComplexity === "O(1)") {
      explanation += " Uses only a fixed number of scalar/pointer variables (O(1) auxiliary space).";
    } else {
      explanation += " Allocates auxiliary data structures or recursion stack frames proportional to input size (O(n) space).";
    }

    return { timeComplexity, spaceComplexity, explanation };
  };

  // AI Big-O Time & Space Complexity Analyzer (with instant static Big-O fallback)
  const handleAnalyzeComplexity = async () => {
    setIsAnalyzing(true);
    setShowConsole(true);
    setConsoleTab("result");
    setOutputStderr("");
    const dbQuestionId = selectedProblem.dbId;
    try {
      if (dbQuestionId) {
        const res = await fetch(`/api/v1/me/questions/${encodeURIComponent(dbQuestionId)}/analyze`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language, sourceCode: code }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.analysis) {
            setComplexityAnalysis(data.analysis as ComplexityAnalysis);
            return;
          }
        }
      }
      // Fallback to instant local static Big-O analysis so the button always delivers a clear result
      setComplexityAnalysis(estimateStaticComplexity(code));
    } catch {
      setComplexityAnalysis(estimateStaticComplexity(code));
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Submit solution to PostgreSQL Judge (runs sample + hidden test cases via worker)
  const submitSeqRef = useRef(0);
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleSubmitToDatabase = async () => {
    const dbQuestionId = selectedProblem.dbId;
    if (!dbQuestionId) {
      await handleFastRun();
      return;
    }

    const seq = ++submitSeqRef.current;
    setIsSubmitting(true);
    setShowConsole(true);
    setConsoleTab("result");
    setConsoleMode("submit");
    setComplexityAnalysis(null);
    setOutputStderr("");
    setOutputStdout("");
    setRunVerdict("Judging");
    setSubmitSummary({
      status: "queued",
      verdict: "queued",
      verdictPretty: "Judging...",
      runtimeMs: null,
      testsPassed: null,
      testsTotal: null,
      score: null,
    });

    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `sub-${dbQuestionId}-${Date.now()}`;
      const res = await fetch(`/api/v1/me/questions/${encodeURIComponent(dbQuestionId)}/submit`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "idempotency-key": idempotencyKey,
        },
        body: JSON.stringify({ language, sourceCode: code }),
      });

      if (!isMountedRef.current || seq !== submitSeqRef.current) return;

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          const msg = "Sign in with an active SPURA cohort account to submit solutions against hidden test cases.";
          setOutputStderr(msg);
          setRunVerdict("Auth Required");
          setSubmitSummary({
            status: "failed",
            verdict: "auth_required",
            verdictPretty: "Enrollment Required",
            runtimeMs: null,
            testsPassed: null,
            testsTotal: null,
            score: null,
            message: msg,
          });
          return;
        }
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.message || `Submission failed (${res.status})`);
      }

      const subInit = await res.json();
      const subId: string | undefined = subInit?.submission?.id;
      if (!subId) throw new Error("No submission ID returned");

      let finalSub: DbSubmissionItem & { testsPassed?: number; testsTotal?: number } = subInit.submission;
      for (let attempt = 0; attempt < 30; attempt++) {
        await new Promise((r) => setTimeout(r, 500));
        if (!isMountedRef.current || seq !== submitSeqRef.current) return;
        const pollRes = await fetch(`/api/v1/me/submissions/${encodeURIComponent(subId)}`, {
          credentials: "include",
        });
        if (!pollRes.ok) break;
        const pollData = await pollRes.json();
        if (pollData?.submission) {
          finalSub = pollData.submission;
          if (
            finalSub.status === "completed" ||
            finalSub.status === "failed" ||
            finalSub.status === "infra_failed"
          ) {
            break;
          }
        }
      }

      if (!isMountedRef.current || seq !== submitSeqRef.current) return;

      const verdictRaw = finalSub.verdict || finalSub.status || "completed";
      const verdictPretty = verdictRaw
        .split("_")
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
        .join(" ");
      setRunVerdict(verdictPretty);
      setExecutionTimeMs(finalSub.runtimeMs ?? null);
      setSubmitSummary({
        status: finalSub.status,
        verdict: verdictRaw,
        verdictPretty,
        runtimeMs: finalSub.runtimeMs ?? null,
        testsPassed: finalSub.testsPassed ?? null,
        testsTotal: finalSub.testsTotal ?? null,
        score: finalSub.score ?? null,
      });

      if (verdictRaw === "accepted") {
        recordActivity({ solves: 1 });
      }

      const listRes = await fetch("/api/v1/me/submissions", { credentials: "include" });
      if (isMountedRef.current && seq === submitSeqRef.current && listRes.ok) {
        const listData = await listRes.json();
        if (Array.isArray(listData.submissions)) {
          setDbSubmissions(listData.submissions);
        }
      }
    } catch (err: unknown) {
      if (!isMountedRef.current || seq !== submitSeqRef.current) return;
      const msg = err instanceof Error ? err.message : String(err);
      setOutputStderr(msg);
      setRunVerdict("Error");
      setSubmitSummary({
        status: "failed",
        verdict: "error",
        verdictPretty: "Submission Error",
        runtimeMs: null,
        testsPassed: null,
        testsTotal: null,
        score: null,
        message: msg,
      });
    } finally {
      if (isMountedRef.current && seq === submitSeqRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  // LeetCode keyboard shortcuts: Cmd/Ctrl + ' to Run, Cmd/Ctrl + Enter to Submit
  const runShortcutRef = useRef(handleFastRun);
  const submitShortcutRef = useRef(handleSubmitToDatabase);
  runShortcutRef.current = handleFastRun;
  submitShortcutRef.current = handleSubmitToDatabase;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key === "'") {
        e.preventDefault();
        if (!isRunning && !isSubmitting) void runShortcutRef.current();
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (!isRunning && !isSubmitting) void submitShortcutRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isRunning, isSubmitting]);

  // Extract diagram data from current step
  const currentStep: TraceStep | undefined = traceResult?.steps?.[currentStepIndex];
  const prevStep: TraceStep | null =
    currentStepIndex > 0 ? (traceResult?.steps?.[currentStepIndex - 1] ?? null) : null;
  const heap = currentStep?.heap || {};
  const linkedLists = currentStep ? extractLinkedLists(currentStep, heap) : [];
  const dpTables = currentStep ? extractDpTables(currentStep, prevStep) : [];
  const dpIds = new Set(dpTables.map((t) => t.id));
  const arrays = currentStep
    ? extractArraysWithPointers(currentStep, heap).filter((a) => !dpIds.has(a.id))
    : [];
  const trees = currentStep ? extractBinaryTrees(currentStep, heap) : [];
  const stacks = currentStep ? extractStacks(currentStep, heap) : [];
  const memorySnapshot = currentStep ? extractMemorySnapshot(currentStep, prevStep) : null;
  const activeCodeLine = currentStep ? (code.split("\n")[currentStep.line - 1] ?? "") : "";
  const recursionRoot =
    traceResult?.steps && traceResult.steps.length > 0
      ? buildRecursionTree(traceResult.steps, currentStepIndex)
      : null;

  const activeTestCase = testCases[activeCaseIndex] || testCases[0];
  const activeCaseResult = caseResults[activeResultCaseIndex] || caseResults[0];
  const passedCaseCount = caseResults.filter((r) => r.passed === true).length;
  const checkedCaseCount = caseResults.filter((r) => r.passed !== null).length;

  return (
    <div className="responsive-coding-shell">
      {/* Main 2-Pane LeetCode-style Split Workspace */}
      <div className="responsive-coding-workspace" ref={workspaceRef}>
        {/* ================= LEFT PANE: Tabs [Description] [Visual Diagram] [Submissions] ================= */}
        <div
          className="responsive-coding-pane-left"
          style={{
            width: `${leftPanePct}%`,
            flexShrink: 0,
          }}
        >
          {/* Top Tabs Bar */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.4rem",
              padding: "0.3rem 0.65rem",
              minHeight: "42px",
              backgroundColor: "var(--bg-surface-elevated)",
              borderBottom: "1px solid var(--border-subtle)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}>
              {backHref && (
                <Link
                  href={backHref}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.25rem",
                    padding: "0.3rem 0.55rem",
                    marginRight: "0.25rem",
                    borderRadius: "6px",
                    border: "1px solid var(--border-subtle)",
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-secondary)",
                    fontSize: "0.73rem",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  <span>←</span>
                  <span>{backLabel || "Sheet"}</span>
                </Link>
              )}
              <button
                onClick={() => setActiveLeftTab("description")}
                style={{
                  padding: "0.42rem 0.75rem",
                  fontSize: "0.78rem",
                  fontWeight: activeLeftTab === "description" ? 600 : 500,
                  color: activeLeftTab === "description" ? "var(--text-primary)" : "var(--text-secondary)",
                  borderBottom: activeLeftTab === "description" ? "2px solid var(--brand-primary)" : "2px solid transparent",
                  backgroundColor: "transparent",
                  transition: "all 0.15s ease",
                }}
              >
                Description
              </button>

              <button
                onClick={() => setActiveLeftTab("diagram")}
                style={{
                  padding: "0.45rem 0.85rem",
                  fontSize: "0.8rem",
                  fontWeight: activeLeftTab === "diagram" ? 600 : 500,
                  color: activeLeftTab === "diagram" ? "var(--text-primary)" : "var(--text-secondary)",
                  borderBottom: activeLeftTab === "diagram" ? "2px solid var(--brand-primary)" : "2px solid transparent",
                  backgroundColor: "transparent",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  transition: "all 0.15s ease",
                }}
              >
                <span>Visual Diagram</span>
                {totalSteps > 0 && (
                  <span
                    style={{
                      fontSize: "0.65rem",
                      padding: "1px 6px",
                      borderRadius: "8px",
                      backgroundColor: "var(--brand-primary)",
                      color: "var(--brand-on-primary)",
                      fontWeight: 800,
                    }}
                  >
                    {totalSteps}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveLeftTab("submissions")}
                style={{
                  padding: "0.45rem 0.85rem",
                  fontSize: "0.8rem",
                  fontWeight: activeLeftTab === "submissions" ? 600 : 500,
                  color: activeLeftTab === "submissions" ? "var(--text-primary)" : "var(--text-secondary)",
                  borderBottom: activeLeftTab === "submissions" ? "2px solid var(--brand-primary)" : "2px solid transparent",
                  backgroundColor: "transparent",
                  transition: "all 0.15s ease",
                }}
              >
                Submissions
              </button>
            </div>

            {/* Problem Switcher: Prev / Searchable Drawer / Next */}
            <div style={{ position: "relative", display: "flex", alignItems: "center", gap: "0.25rem" }}>
              <button
                type="button"
                onClick={() => stepAdjacentProblem(-1)}
                title="Previous Problem"
                aria-label="Previous Problem"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-primary)",
                  border: "1px solid var(--border-subtle)",
                  padding: "3px 7px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.8rem",
                  lineHeight: 1.2,
                  cursor: "pointer",
                }}
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => setShowProblemList((v) => !v)}
                aria-expanded={showProblemList}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  backgroundColor: showProblemList ? "var(--bg-surface-elevated)" : "var(--bg-surface)",
                  color: "var(--text-primary)",
                  border: showProblemList ? "1px solid var(--brand-primary)" : "1px solid var(--border-subtle)",
                  padding: "4px 10px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  maxWidth: "240px",
                }}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {selectedProblem.title}
                </span>
                <span
                  style={{
                    color: "var(--accent-amber)",
                    fontSize: "0.68rem",
                    fontVariantNumeric: "tabular-nums",
                    flexShrink: 0,
                  }}
                >
                  {currentProblemIndex + 1}/{problemsList.length} ▾
                </span>
              </button>
              <button
                type="button"
                onClick={() => stepAdjacentProblem(1)}
                title="Next Problem"
                aria-label="Next Problem"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-primary)",
                  border: "1px solid var(--border-subtle)",
                  padding: "3px 7px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.8rem",
                  lineHeight: 1.2,
                  cursor: "pointer",
                }}
              >
                ›
              </button>

              {showProblemList && (
                <>
                  <div
                    onClick={() => setShowProblemList(false)}
                    style={{
                      position: "fixed",
                      inset: 0,
                      backgroundColor: "rgba(0, 0, 0, 0.55)",
                      zIndex: 75,
                    }}
                  />
                  <div
                    role="dialog"
                    aria-label="Problem Browser"
                    style={{
                      position: "fixed",
                      top: "72px",
                      left: "16px",
                      width: "min(560px, calc(100vw - 32px))",
                      maxHeight: "calc(100vh - 96px)",
                      backgroundColor: "var(--bg-surface)",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "10px",
                      boxShadow: "var(--shadow-elevated)",
                      zIndex: 80,
                      display: "flex",
                      flexDirection: "column",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        padding: "0.75rem 0.9rem",
                        borderBottom: "1px solid var(--border-subtle)",
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                      }}
                    >
                      <input
                        type="text"
                        value={problemSearch}
                        onChange={(e) => setProblemSearch(e.target.value)}
                        placeholder={`Search ${problemsList.length} problems by title, topic, or company...`}
                        autoFocus
                        style={{
                          flex: 1,
                          backgroundColor: "var(--bg-surface-elevated)",
                          color: "var(--text-primary)",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: "6px",
                          padding: "0.45rem 0.65rem",
                          fontSize: "0.8rem",
                          outline: "none",
                        }}
                      />
                      <span
                        style={{
                          fontSize: "0.72rem",
                          color: "var(--text-secondary)",
                          fontVariantNumeric: "tabular-nums",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {filteredProblems.length} / {problemsList.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowProblemList(false)}
                        aria-label="Close problem browser"
                        style={{
                          backgroundColor: "transparent",
                          color: "var(--text-secondary)",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: "6px",
                          padding: "0.3rem 0.55rem",
                          fontSize: "0.8rem",
                          cursor: "pointer",
                        }}
                      >
                        ✕
                      </button>
                    </div>

                    <div
                      style={{
                        padding: "0.55rem 0.9rem",
                        borderBottom: "1px solid var(--border-subtle)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "0.5rem",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                        {(["All", "Easy", "Medium", "Hard"] as const).map((level) => {
                          const active = difficultyFilter === level;
                          return (
                            <button
                              key={level}
                              type="button"
                              onClick={() => setDifficultyFilter(level)}
                              style={{
                                backgroundColor: active ? "var(--brand-primary)" : "var(--bg-surface-elevated)",
                                color: active ? "var(--brand-on-primary)" : "var(--text-primary)",
                                border: active ? "1px solid var(--brand-primary)" : "1px solid var(--border-subtle)",
                                borderRadius: "9999px",
                                padding: "2px 10px",
                                fontSize: "0.72rem",
                                fontWeight: active ? 700 : 500,
                                cursor: "pointer",
                              }}
                            >
                              {level}
                            </button>
                          );
                        })}
                      </div>

                      <select
                        value={topicFilter}
                        onChange={(e) => setTopicFilter(e.target.value)}
                        style={{
                          backgroundColor: "var(--bg-surface-elevated)",
                          color: "var(--text-primary)",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: "6px",
                          padding: "3px 8px",
                          fontSize: "0.72rem",
                          cursor: "pointer",
                          maxWidth: "190px",
                        }}
                      >
                        {problemTopics.map((topic) => (
                          <option key={topic} value={topic}>
                            {topic === "All" ? "All Topics" : topic}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={{ flex: 1, overflowY: "auto", padding: "0.35rem" }}>
                      {filteredProblems.length === 0 ? (
                        <div style={{ padding: "1.5rem", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.8rem" }}>
                          No problems match your filters.
                        </div>
                      ) : (
                        filteredProblems.map((prob) => {
                          const isCurrent = prob.id === selectedProblem.id;
                          const diffColor =
                            prob.difficulty === "Easy"
                              ? "var(--accent-emerald)"
                              : prob.difficulty === "Medium"
                              ? "var(--accent-amber)"
                              : "var(--accent-rose)";
                          return (
                            <button
                              key={prob.id}
                              type="button"
                              onClick={() => {
                                handleProblemChange(prob);
                                setShowProblemList(false);
                              }}
                              style={{
                                width: "100%",
                                textAlign: "left",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "0.75rem",
                                padding: "0.55rem 0.7rem",
                                borderRadius: "6px",
                                backgroundColor: isCurrent ? "var(--bg-surface-elevated)" : "transparent",
                                border: "none",
                                borderLeft: isCurrent ? "2px solid var(--brand-primary)" : "2px solid transparent",
                                cursor: "pointer",
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div
                                  style={{
                                    color: isCurrent ? "var(--accent-amber)" : "var(--text-primary)",
                                    fontSize: "0.8rem",
                                    fontWeight: isCurrent ? 600 : 500,
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {prob.title}
                                </div>
                                <div
                                  style={{
                                    color: "var(--text-secondary)",
                                    fontSize: "0.7rem",
                                    marginTop: "2px",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "0.45rem",
                                  }}
                                >
                                  <span>{prob.topic}</span>
                                  {prob.companies.length > 0 && (
                                    <span>· {prob.companies.slice(0, 2).join(", ")}</span>
                                  )}
                                </div>
                              </div>
                              <span
                                style={{
                                  color: diffColor,
                                  fontSize: "0.7rem",
                                  fontWeight: 600,
                                  flexShrink: 0,
                                }}
                              >
                                {prob.difficulty}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* TAB 1: DESCRIPTION */}
          {activeLeftTab === "description" && (
            <div style={{ flex: 1, overflowY: "auto", padding: "1.5rem" }}>
              {/* Problem Title & Meta Badges */}
              <div style={{ marginBottom: "1.25rem" }}>
                <h1 style={{ fontSize: "1.35rem", fontWeight: 700, marginBottom: "0.6rem", letterSpacing: "-0.01em" }}>
                  {selectedProblem.title}
                </h1>
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                  <span
                    style={{
                      fontSize: "0.7rem",
                      padding: "2px 8px",
                      borderRadius: "12px",
                      fontWeight: 600,
                      backgroundColor:
                        selectedProblem.difficulty === "Easy"
                          ? "rgba(16, 185, 129, 0.12)"
                          : selectedProblem.difficulty === "Medium"
                          ? "rgba(245, 158, 11, 0.12)"
                          : "rgba(244, 63, 94, 0.12)",
                      color:
                        selectedProblem.difficulty === "Easy"
                          ? "var(--accent-emerald)"
                          : selectedProblem.difficulty === "Medium"
                          ? "var(--accent-amber)"
                          : "var(--accent-rose)",
                    }}
                  >
                    {selectedProblem.difficulty}
                  </span>

                  <span
                    style={{
                      fontSize: "0.7rem",
                      padding: "2px 8px",
                      borderRadius: "12px",
                      backgroundColor: "var(--bg-surface-elevated)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {selectedProblem.topic}
                  </span>

                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    Acceptance: {selectedProblem.acceptance}
                  </span>
                </div>
              </div>

              {/* Description Body */}
              <div
                style={{
                  fontSize: "0.9rem",
                  lineHeight: 1.65,
                  color: "var(--text-secondary)",
                  whiteSpace: "pre-line",
                  marginBottom: "1.5rem",
                }}
              >
                {selectedProblem.description}
              </div>

              {/* Examples */}
              {selectedProblem.examples.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem", marginBottom: "1.5rem" }}>
                  <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)" }}>Examples:</div>
                  {selectedProblem.examples.map((ex, i) => (
                    <div
                      key={i}
                      style={{
                        backgroundColor: "var(--bg-code)",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: "var(--radius-md)",
                        padding: "0.85rem 1rem",
                        fontSize: "0.85rem",
                        fontFamily: "monospace",
                        lineHeight: 1.5,
                      }}
                    >
                      <div style={{ marginBottom: "0.25rem" }}>
                        <span style={{ color: "var(--text-muted)" }}>Input: </span>
                        <span style={{ color: "var(--text-primary)" }}>{ex.input}</span>
                      </div>
                      <div style={{ marginBottom: ex.explanation ? "0.25rem" : 0 }}>
                        <span style={{ color: "var(--text-muted)" }}>Output: </span>
                        <span style={{ color: "var(--text-primary)" }}>{ex.output}</span>
                      </div>
                      {ex.explanation && (
                        <div style={{ color: "var(--text-secondary)", fontFamily: "sans-serif", fontSize: "0.8rem", marginTop: "0.35rem" }}>
                          <span style={{ color: "var(--text-muted)" }}>Explanation: </span>
                          {ex.explanation}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Constraints */}
              {selectedProblem.constraints.length > 0 && (
                <div style={{ marginBottom: "1.25rem" }}>
                  <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", marginBottom: "0.4rem" }}>
                    Constraints:
                  </div>
                  <ul style={{ paddingLeft: "1.2rem", fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                    {selectedProblem.constraints.map((c, i) => (
                      <li key={i} style={{ fontFamily: "monospace", fontSize: "0.8rem" }}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* LeetCode-style Company Chips & Collapsible Hint Accordions */}
              {selectedProblem.companies.length > 0 && (
                <div
                  style={{
                    marginTop: "1.25rem",
                    paddingTop: "1rem",
                    borderTop: "1px solid var(--border-subtle)",
                  }}
                >
                  <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text-muted)", marginBottom: "0.5rem" }}>
                    Companies
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                    {selectedProblem.companies.map((comp) => (
                      <span
                        key={comp}
                        style={{
                          fontSize: "0.72rem",
                          padding: "3px 10px",
                          borderRadius: "999px",
                          backgroundColor: "var(--bg-surface-elevated)",
                          border: "1px solid var(--border-subtle)",
                          color: "var(--text-secondary)",
                          fontWeight: 500,
                        }}
                      >
                        {comp}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {selectedProblem.hints && selectedProblem.hints.length > 0 && (
                <div
                  style={{
                    marginTop: "1rem",
                    paddingTop: "0.75rem",
                    borderTop: "1px solid var(--border-subtle)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.45rem",
                  }}
                >
                  {selectedProblem.hints.map((h) => {
                    const isOpen = Boolean(openHints[h.sequence]);
                    return (
                      <div
                        key={h.sequence}
                        style={{
                          border: "1px solid var(--border-subtle)",
                          borderRadius: "8px",
                          backgroundColor: "var(--bg-surface-elevated)",
                          overflow: "hidden",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setOpenHints((prev) => ({ ...prev, [h.sequence]: !prev[h.sequence] }))}
                          style={{
                            width: "100%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "0.55rem 0.85rem",
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            color: "var(--text-primary)",
                            backgroundColor: "transparent",
                            cursor: "pointer",
                          }}
                        >
                          <span>💡 Hint {h.sequence}</span>
                          <span style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>{isOpen ? "▴" : "▾"}</span>
                        </button>
                        {isOpen && (
                          <div
                            style={{
                              padding: "0.6rem 0.85rem 0.75rem",
                              borderTop: "1px solid var(--border-subtle)",
                              fontSize: "0.82rem",
                              lineHeight: 1.55,
                              color: "var(--text-secondary)",
                            }}
                          >
                            {h.hint}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: VISUAL DIAGRAM CANVAS */}
          {activeLeftTab === "diagram" && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
              {/* Diagram Content Area */}
              <div style={{ flex: 1, overflowY: "auto", padding: "1.25rem" }}>
                {isTracing ? (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: "0.75rem", color: "var(--text-secondary)" }}>
                    <div
                      style={{
                        width: "28px",
                        height: "28px",
                        border: "2px solid rgba(245, 158, 11, 0.25)",
                        borderTopColor: "var(--brand-primary)",
                        borderRadius: "50%",
                        animation: "spin 1s linear infinite",
                      }}
                    />
                    <span style={{ fontSize: "0.85rem" }}>Executing code &amp; building diagram...</span>
                  </div>
                ) : !traceResult || totalSteps === 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", textAlign: "center", gap: "0.85rem", color: "var(--text-muted)", padding: "1.5rem" }}>
                    <div style={{ fontSize: "1.5rem", color: "var(--brand-primary)" }}>✦</div>
                    <div style={{ fontWeight: 600, fontSize: "0.95rem", color: "var(--text-primary)" }}>
                      {diagramNotice ? "Java & Python Diagram Tracer" : "Interactive Diagram Ready"}
                    </div>
                    <p style={{ fontSize: "0.85rem", maxWidth: "360px", lineHeight: 1.55, color: diagramNotice ? "var(--accent-amber)" : "var(--text-muted)" }}>
                      {diagramNotice ||
                        'Click "Animate Diagram" in the editor toolbar to run your Java or Python solution and watch arrays, pointers, maps, linked lists, and trees animate step by step.'}
                    </p>
                    {diagramNotice && (
                      <button
                        type="button"
                        onClick={() => {
                          const javaTemplate = selectedProblem.templates.java;
                          setLanguage("java");
                          setCode(javaTemplate);
                          void runTraceForLanguage("java", javaTemplate);
                        }}
                        style={{
                          padding: "0.5rem 1rem",
                          background: "var(--brand-gradient)",
                          color: "var(--brand-on-primary)",
                          borderRadius: "var(--radius-sm)",
                          fontSize: "0.8rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Switch to Java (JDK 21) &amp; Animate →
                      </button>
                    )}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                    {/* Unified Single-Stage Visual Diagram: Live Math + WHY + Variable Pills + 2.5D Blocks in one place */}
                    {currentStep ? (
                      <ExecutionStepInspector
                        sourceCode={code}
                        currentStep={currentStep}
                        prevStep={
                          currentStepIndex > 0
                            ? (traceResult?.steps?.[currentStepIndex - 1] ?? null)
                            : null
                        }
                        stepIndex={currentStepIndex}
                        totalSteps={totalSteps}
                      >
                        {selectedProblem.diagramType === "linked_list" && linkedLists.length > 0 && (
                          <LinkedListDiagram lists={linkedLists} />
                        )}
                        {selectedProblem.diagramType === "binary_tree" && trees.length > 0 && (
                          <BinaryTreeDiagram trees={trees} />
                        )}
                        {selectedProblem.diagramType === "stack" && stacks.length > 0 && (
                          <StackQueueDiagram stacks={stacks} />
                        )}
                        {selectedProblem.diagramType === "array_pointers" && arrays.length > 0 && (
                          <ArrayPointersDiagram arrays={arrays} />
                        )}

                        {selectedProblem.diagramType !== "binary_tree" && trees.length > 0 && (
                          <BinaryTreeDiagram trees={trees} />
                        )}
                        {selectedProblem.diagramType !== "linked_list" && linkedLists.length > 0 && (
                          <LinkedListDiagram lists={linkedLists} />
                        )}
                        {selectedProblem.diagramType !== "stack" && stacks.length > 0 && (
                          <StackQueueDiagram stacks={stacks} />
                        )}
                        {selectedProblem.diagramType !== "array_pointers" && arrays.length > 0 && (
                          <ArrayPointersDiagram arrays={arrays} />
                        )}

                        {/* Live 1D / 2D DP Table with Cell Diff & Transition Formula */}
                        {dpTables.length > 0 && (
                          <DpTableDiagram tables={dpTables} activeLineText={activeCodeLine} />
                        )}

                        {/* Synced Live Recursion Call Stack + Visual Recursion Tree */}
                        {recursionRoot && recursionRoot.children.length > 0 && memorySnapshot && (
                          <RecursionStackDiagram
                            recursionRoot={recursionRoot}
                            callStackFrames={memorySnapshot.frames}
                          />
                        )}

                        {/* Collapsible Live RAM: Stack vs. Heap Inspector */}
                        {memorySnapshot && <LiveMemoryPanel snapshot={memorySnapshot} />}
                      </ExecutionStepInspector>
                    ) : null}

                    {/* Helpful jump button only when no variables or structures are allocated yet */}
                    {linkedLists.length === 0 &&
                      trees.length === 0 &&
                      stacks.length === 0 &&
                      arrays.length === 0 &&
                      (!currentStep ||
                        (currentStep.stack[currentStep.stack.length - 1]?.vars?.length ?? 0) === 0) && (
                        <div
                          style={{
                            padding: "2rem 1.5rem",
                            textAlign: "center",
                            backgroundColor: "var(--bg-surface)",
                            borderRadius: "var(--radius-md)",
                            border: "1px dashed var(--border-subtle)",
                            color: "var(--text-secondary)",
                            fontSize: "0.85rem",
                          }}
                        >
                          <div style={{ fontWeight: 600, color: "var(--text-primary)", marginBottom: "0.4rem" }}>
                            Step {currentStepIndex + 1} of {totalSteps}
                            {currentStep ? ` (Line ${currentStep.line})` : ""} — Initializing Scope
                          </div>
                          <div style={{ color: "var(--text-muted)", marginBottom: "0.85rem", lineHeight: 1.5 }}>
                            Execution is currently on function or class definitions before data structures are allocated in memory.
                          </div>
                          {(() => {
                            const activeIdx = findFirstActiveDiagramStep(
                              traceResult?.steps || [],
                              selectedProblem.diagramType
                            );
                            if (activeIdx > 0 && activeIdx !== currentStepIndex) {
                              return (
                                <button
                                  type="button"
                                  onClick={() => setCurrentStepIndex(activeIdx)}
                                  style={{
                                    padding: "6px 14px",
                                    borderRadius: "6px",
                                    backgroundColor: "var(--brand-primary)",
                                    color: "var(--brand-on-primary)",
                                    fontSize: "0.78rem",
                                    fontWeight: 700,
                                    border: "none",
                                    cursor: "pointer",
                                  }}
                                >
                                  Jump to First Active Data Step (Step {activeIdx + 1}) ▶
                                </button>
                              );
                            }
                            return null;
                          })()}
                        </div>
                      )}
                  </div>
                )}
              </div>

              {/* Diagram Playback Controller (Clean & Minimalist at bottom of Diagram tab) */}
              {totalSteps > 0 && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0.6rem 1rem",
                    backgroundColor: "var(--bg-code)",
                    borderTop: "1px solid var(--border-subtle)",
                    gap: "0.75rem",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                    <button
                      onClick={() => setCurrentStepIndex(0)}
                      disabled={currentStepIndex === 0}
                      title="First Step"
                      style={{
                        padding: "3px 6px",
                        backgroundColor: "var(--bg-surface-elevated)",
                        border: "1px solid var(--border-subtle)",
                        color: currentStepIndex === 0 ? "var(--text-muted)" : "var(--text-primary)",
                        borderRadius: "4px",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                      }}
                    >
                      |◀
                    </button>
                    <button
                      onClick={() => setCurrentStepIndex((p) => Math.max(0, p - 1))}
                      disabled={currentStepIndex === 0}
                      title="Previous Step"
                      style={{
                        padding: "3px 8px",
                        backgroundColor: "var(--bg-surface-elevated)",
                        border: "1px solid var(--border-subtle)",
                        color: currentStepIndex === 0 ? "var(--text-muted)" : "var(--text-primary)",
                        borderRadius: "4px",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                      }}
                    >
                      ◀
                    </button>
                    <button
                      onClick={() => setIsPlaying(!isPlaying)}
                      style={{
                        padding: "3px 12px",
                        backgroundColor: isPlaying ? "var(--accent-amber)" : "var(--brand-primary)",
                        color: "var(--brand-on-primary)",
                        borderRadius: "4px",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                      }}
                    >
                      {isPlaying ? "Pause" : "Play"}
                    </button>
                    <button
                      onClick={() => setCurrentStepIndex((p) => Math.min(totalSteps - 1, p + 1))}
                      disabled={currentStepIndex >= totalSteps - 1}
                      title="Next Step"
                      style={{
                        padding: "3px 8px",
                        backgroundColor: "var(--bg-surface-elevated)",
                        border: "1px solid var(--border-subtle)",
                        color: currentStepIndex >= totalSteps - 1 ? "var(--text-muted)" : "var(--text-primary)",
                        borderRadius: "4px",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                      }}
                    >
                      ▶
                    </button>
                    <button
                      onClick={() => setCurrentStepIndex(totalSteps - 1)}
                      disabled={currentStepIndex >= totalSteps - 1}
                      title="Last Step"
                      style={{
                        padding: "3px 6px",
                        backgroundColor: "var(--bg-surface-elevated)",
                        border: "1px solid var(--border-subtle)",
                        color: currentStepIndex >= totalSteps - 1 ? "var(--text-muted)" : "var(--text-primary)",
                        borderRadius: "4px",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                      }}
                    >
                      ▶|
                    </button>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flex: 1, maxWidth: "260px" }}>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, totalSteps - 1)}
                      value={currentStepIndex}
                      onChange={(e) => setCurrentStepIndex(Number(e.target.value))}
                      style={{ flex: 1, accentColor: "var(--brand-primary)", cursor: "pointer" }}
                    />
                    <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", minWidth: "50px", textAlign: "right" }}>
                      {currentStepIndex + 1}/{totalSteps}
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                    {[
                      { label: "0.5x", ms: 1100 },
                      { label: "1x", ms: 650 },
                      { label: "2x", ms: 300 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setPlaybackSpeed(opt.ms)}
                        style={{
                          padding: "2px 6px",
                          borderRadius: "4px",
                          fontSize: "0.7rem",
                          fontWeight: 600,
                          backgroundColor: playbackSpeed === opt.ms ? "var(--bg-surface-elevated)" : "transparent",
                          color: playbackSpeed === opt.ms ? "var(--brand-primary)" : "var(--text-muted)",
                          border: playbackSpeed === opt.ms ? "1px solid var(--border-strong)" : "1px solid transparent",
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {currentStep && (
                    <span
                      style={{
                        fontSize: "0.7rem",
                        padding: "2px 6px",
                        borderRadius: "3px",
                        backgroundColor: "rgba(245, 158, 11, 0.15)",
                        color: "var(--brand-primary)",
                        fontWeight: 600,
                      }}
                    >
                      Line {currentStep.line}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SUBMISSIONS */}
          {activeLeftTab === "submissions" && (
            <div style={{ flex: 1, padding: "1.5rem", overflowY: "auto", color: "var(--text-secondary)", fontSize: "0.85rem" }}>
              <div style={{ fontWeight: 600, color: "var(--text-primary)", marginBottom: "0.75rem" }}>
                Submissions ({dbSubmissions.length})
              </div>
              {dbSubmissions.length === 0 ? (
                <p style={{ color: "var(--text-muted)" }}>
                  No submissions yet. Click &quot;Submit&quot; in the toolbar to grade your solution against hidden test cases — regular &quot;Run&quot; tests are not recorded here.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {dbSubmissions.map((sub) => {
                    const verdictLabel = (sub.verdict || sub.status || "queued").replace(/_/g, " ");
                    const isAccepted = sub.verdict === "accepted";
                    return (
                      <div
                        key={sub.id}
                        style={{
                          padding: "0.75rem 1rem",
                          borderRadius: "8px",
                          backgroundColor: "var(--bg-code)",
                          border: "1px solid var(--border-subtle)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "0.75rem",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                            {sub.questionTitle || selectedProblem.title}
                          </div>
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                            {sub.language.toUpperCase()} • {new Date(sub.createdAt).toLocaleString()}
                          </div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <span
                            style={{
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              textTransform: "capitalize",
                              color: isAccepted ? "var(--accent-emerald)" : sub.status === "completed" ? "var(--accent-rose)" : "var(--accent-amber)",
                            }}
                          >
                            {verdictLabel}
                          </span>
                          {sub.runtimeMs !== null && (
                            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>{sub.runtimeMs} ms</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Vertical Drag Splitter (Left Pane <-> Right Pane, LeetCode Dynamic Layout) */}
        <div
          className="lc-splitter-v"
          role="separator"
          aria-orientation="vertical"
          aria-label="Drag to resize problem and editor panes"
          data-active={isResizingSplit ? "true" : "false"}
          onPointerDown={(e) => {
            e.preventDefault();
            const container = workspaceRef.current;
            if (!container) return;
            setIsResizingSplit(true);
            const onMove = (ev: PointerEvent) => {
              const rect = container.getBoundingClientRect();
              if (rect.width <= 0) return;
              const pct = ((ev.clientX - rect.left) / rect.width) * 100;
              setLeftPanePct(Math.min(68, Math.max(28, Math.round(pct * 10) / 10)));
            };
            const onUp = () => {
              setIsResizingSplit(false);
              window.removeEventListener("pointermove", onMove);
              window.removeEventListener("pointerup", onUp);
            };
            window.addEventListener("pointermove", onMove);
            window.addEventListener("pointerup", onUp);
          }}
        >
          <span className="lc-splitter-v-pill" />
        </div>

        {/* ================= RIGHT PANE: Code Editor Card + Console Card ================= */}
        <div className="responsive-coding-pane-right">
          {/* TOP CARD: Code Editor */}
          <div className="lc-editor-card">
            {/* Editor Header Bar */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.4rem",
                padding: "0.3rem 0.7rem",
                minHeight: "42px",
                backgroundColor: "var(--bg-surface-elevated)",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              {/* Language Selector + Reset */}
              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                <span
                  style={{
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    color: "var(--accent-emerald)",
                    fontFamily: "monospace",
                    paddingRight: "2px",
                  }}
                >
                  &lt;/&gt;
                </span>
                <select
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value as EditorLanguage)}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    border: "1px solid var(--border-subtle)",
                    padding: "4px 8px",
                    borderRadius: "6px",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <option value="java">Java (JDK 21)</option>
                  <option value="cpp">C++ (G++ 14)</option>
                  <option value="python">Python 3</option>
                </select>

                <button
                  onClick={() => {
                    saveCodeDraft(selectedProblem, language, "");
                    setCode(buildStarterTemplate(selectedProblem.title, language, selectedProblem.defaultStdin));
                  }}
                  title="Reset to default code definition"
                  style={{
                    backgroundColor: "transparent",
                    color: "var(--text-muted)",
                    padding: "4px 7px",
                    borderRadius: "5px",
                    fontSize: "0.74rem",
                    display: "flex",
                    alignItems: "center",
                    gap: "3px",
                    cursor: "pointer",
                  }}
                >
                  <span>↺</span>
                  <span>Reset</span>
                </button>
              </div>

              {/* LeetCode Toolbar Actions: Complexity | Run | Submit | Animate Diagram */}
              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                {selectedProblem.dbId && (
                  <button
                    onClick={handleAnalyzeComplexity}
                    disabled={isAnalyzing || isRunning || isSubmitting}
                    title="Analyze Time & Space Complexity"
                    style={{
                      padding: "5px 10px",
                      backgroundColor: "var(--bg-surface)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--text-secondary)",
                      borderRadius: "6px",
                      fontSize: "0.76rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    <span>◔</span>
                    <span>{isAnalyzing ? "Analyzing..." : "Complexity"}</span>
                  </button>
                )}

                <button
                  onClick={handleFastRun}
                  disabled={isRunning || isSubmitting}
                  title="Run Testcases (Ctrl/Cmd + ')"
                  style={{
                    padding: "5px 12px",
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-strong)",
                    color: "var(--text-primary)",
                    borderRadius: "6px",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                  }}
                >
                  <span style={{ fontSize: "0.68rem", color: "var(--text-secondary)" }}>▶</span>
                  <span>{isRunning && !isTracing ? "Running..." : "Run"}</span>
                </button>

                {selectedProblem.dbId ? (
                  <button
                    onClick={handleSubmitToDatabase}
                    disabled={isSubmitting || isRunning}
                    title="Submit solution (Ctrl/Cmd + Enter)"
                    style={{
                      padding: "5px 13px",
                      backgroundColor: "rgba(16, 185, 129, 0.16)",
                      border: "1px solid rgba(16, 185, 129, 0.5)",
                      color: "var(--accent-emerald)",
                      borderRadius: "6px",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                    }}
                  >
                    <span>☁</span>
                    <span>{isSubmitting ? "Judging..." : "Submit"}</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setShowConsole(true);
                      setConsoleTab("result");
                      setConsoleMode("submit");
                      setSubmitSummary({
                        status: "failed",
                        verdict: "enrollment_required",
                        verdictPretty: "Enrollment Required",
                        runtimeMs: null,
                        testsPassed: null,
                        testsTotal: null,
                        score: null,
                        message:
                          "Graded Submit (hidden test cases & 450+ Company OA Sheet) unlocks with an active Batch 2.0 enrollment (₹2,399 Full Cohort or ₹750 Monthly). Visit /courses/complete-placement-batch-2 to enroll instantly via Razorpay.",
                      });
                      setRunVerdict("Enrollment Required");
                    }}
                    title="Enroll in Batch 2.0 to unlock graded Submit & hidden test cases"
                    style={{
                      padding: "5px 12px",
                      backgroundColor: "rgba(16, 185, 129, 0.08)",
                      border: "1px solid rgba(16, 185, 129, 0.3)",
                      color: "var(--accent-emerald)",
                      borderRadius: "6px",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    🔒 Submit
                  </button>
                )}

                <button
                  onClick={handleRunAndAnimate}
                  disabled={isTracing}
                  title="Step-by-step Visual Memory Diagram"
                  style={{
                    padding: "5px 13px",
                    background: "var(--brand-gradient)",
                    color: "var(--brand-on-primary)",
                    borderRadius: "6px",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    boxShadow: "var(--brand-glow)",
                    cursor: "pointer",
                  }}
                >
                  {isTracing ? "Animating..." : "✦ Animate"}
                </button>
              </div>
            </div>

            {/* Monaco Editor Container */}
            <div style={{ flex: 1, minHeight: "160px", position: "relative" }}>
              <Editor
                height="100%"
                language={language === "cpp" ? "cpp" : language === "javascript" ? "javascript" : language === "java" ? "java" : "python"}
                theme={isDarkTheme ? "vs-dark" : "light"}
                value={code}
                onChange={(val) => {
                  const next = val || "";
                  setCode(next);
                  saveCodeDraft(selectedProblem, language, next);
                }}
                onMount={handleEditorDidMount}
                options={{
                  fontSize: 14,
                  fontFamily: "JetBrains Mono, Menlo, Monaco, 'Courier New', monospace",
                  lineNumbers: "on",
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  tabSize: 4,
                  automaticLayout: true,
                  padding: { top: 12, bottom: 12 },
                }}
              />
            </div>
          </div>

          {/* Horizontal Drag Splitter (Editor Card <-> Console Card) */}
          {showConsole ? (
            <div
              className="lc-splitter-h"
              role="separator"
              aria-orientation="horizontal"
              aria-label="Drag to resize output console"
              title="Drag up or down to resize console"
              data-active={isResizingConsole ? "true" : "false"}
              onPointerDown={(e) => {
                e.preventDefault();
                const startY = e.clientY;
                const startH = consoleHeight;
                setIsResizingConsole(true);
                const onMove = (ev: PointerEvent) => {
                  const maxH = Math.max(280, Math.round(window.innerHeight * 0.68));
                  const nextH = Math.min(maxH, Math.max(135, startH + (startY - ev.clientY)));
                  setConsoleHeight(nextH);
                };
                const onUp = () => {
                  setIsResizingConsole(false);
                  window.removeEventListener("pointermove", onMove);
                  window.removeEventListener("pointerup", onUp);
                };
                window.addEventListener("pointermove", onMove);
                window.addEventListener("pointerup", onUp);
              }}
            >
              <span className="lc-splitter-h-pill" />
            </div>
          ) : (
            <div style={{ height: "6px", flexShrink: 0 }} />
          )}

          {/* BOTTOM CARD: LeetCode-Style [Testcase | Test Result] Console */}
          <div
            className="lc-console-card"
            style={{
              height: showConsole ? `${consoleHeight}px` : "38px",
              transition: isResizingConsole ? "none" : "height 0.15s ease",
            }}
          >
            {/* Console Header Bar */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 0.75rem",
                height: "38px",
                flexShrink: 0,
                backgroundColor: "var(--bg-surface-elevated)",
                borderBottom: showConsole ? "1px solid var(--border-subtle)" : "none",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowConsole(true);
                    setConsoleTab("testcase");
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "4px 10px",
                    fontSize: "0.76rem",
                    fontWeight: consoleTab === "testcase" ? 700 : 500,
                    borderRadius: "6px",
                    color: consoleTab === "testcase" ? "var(--text-primary)" : "var(--text-muted)",
                    backgroundColor: consoleTab === "testcase" && showConsole ? "var(--bg-surface)" : "transparent",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ color: "var(--accent-emerald)", fontSize: "0.78rem" }}>☑</span>
                  <span>Testcase</span>
                </button>

                <span style={{ color: "var(--border-strong)", fontSize: "0.75rem" }}>|</span>

                <button
                  type="button"
                  onClick={() => {
                    setShowConsole(true);
                    setConsoleTab("result");
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "4px 10px",
                    fontSize: "0.76rem",
                    fontWeight: consoleTab === "result" ? 700 : 500,
                    borderRadius: "6px",
                    color: consoleTab === "result" ? "var(--text-primary)" : "var(--text-muted)",
                    backgroundColor: consoleTab === "result" && showConsole ? "var(--bg-surface)" : "transparent",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ color: "var(--accent-emerald)", fontFamily: "monospace", fontWeight: 700 }}>&gt;_</span>
                  <span>Test Result</span>
                  {(isRunning || isSubmitting) && (
                    <span
                      style={{
                        width: "7px",
                        height: "7px",
                        borderRadius: "50%",
                        backgroundColor: "var(--accent-amber)",
                      }}
                    />
                  )}
                  {!isRunning && !isSubmitting && runVerdict && (
                    <span
                      style={{
                        width: "7px",
                        height: "7px",
                        borderRadius: "50%",
                        backgroundColor:
                          runVerdict === "Accepted" || runVerdict === "Finished"
                            ? "var(--accent-emerald)"
                            : "var(--accent-rose)",
                      }}
                    />
                  )}
                </button>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                {executionTimeMs !== null && !isRunning && !isSubmitting && (
                  <span
                    style={{
                      fontSize: "0.71rem",
                      color: "var(--text-muted)",
                      fontFamily: "monospace",
                      padding: "1px 7px",
                      borderRadius: "999px",
                      backgroundColor: "var(--bg-surface)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {executionTimeMs} ms
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowConsole(!showConsole)}
                  aria-label={showConsole ? "Collapse console" : "Expand console"}
                  style={{
                    color: "var(--text-muted)",
                    fontSize: "0.75rem",
                    padding: "2px 7px",
                    borderRadius: "5px",
                    cursor: "pointer",
                  }}
                >
                  {showConsole ? "▾" : "▴"}
                </button>
              </div>
            </div>

            {/* Console Body */}
            {showConsole && (
              <div
                style={{
                  flex: 1,
                  padding: "0.85rem 1rem",
                  overflowY: "auto",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                {consoleTab === "testcase" ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {/* Case Tabs Row: [Case 1] [Case 2] [+] */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                        {testCases.map((tc, idx) => {
                          const isActive = idx === activeCaseIndex;
                          return (
                            <div
                              key={tc.id}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                borderRadius: "7px",
                                backgroundColor: isActive ? "var(--bg-surface-elevated)" : "transparent",
                                border: isActive ? "1px solid var(--border-strong)" : "1px solid transparent",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveCaseIndex(idx);
                                  setStdin(tc.stdin);
                                }}
                                style={{
                                  padding: "4px 11px",
                                  fontSize: "0.76rem",
                                  fontWeight: isActive ? 600 : 500,
                                  color: isActive ? "var(--text-primary)" : "var(--text-muted)",
                                  cursor: "pointer",
                                }}
                              >
                                {tc.label}
                              </button>
                              {tc.isCustom && testCases.length > 1 && (
                                <button
                                  type="button"
                                  title="Remove custom case"
                                  onClick={() => {
                                    const next = testCases
                                      .filter((_, i) => i !== idx)
                                      .map((item, i) => ({ ...item, label: `Case ${i + 1}` }));
                                    const nextIdx = Math.min(activeCaseIndex, next.length - 1);
                                    setTestCases(next);
                                    setActiveCaseIndex(nextIdx);
                                    setStdin(next[nextIdx]?.stdin ?? "");
                                  }}
                                  style={{
                                    padding: "0 6px 0 0",
                                    fontSize: "0.75rem",
                                    color: "var(--text-muted)",
                                    cursor: "pointer",
                                  }}
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          );
                        })}
                        {testCases.length < 8 && (
                          <button
                            type="button"
                            title="Clone as new custom testcase"
                            onClick={() => {
                              const base = activeTestCase?.stdin ?? stdin;
                              const nextNum = testCases.length + 1;
                              const added: ConsoleTestCase = {
                                id: `custom-${Date.now()}`,
                                label: `Case ${nextNum}`,
                                stdin: base,
                                isCustom: true,
                              };
                              const next = [...testCases, added];
                              setTestCases(next);
                              setActiveCaseIndex(next.length - 1);
                              setStdin(base);
                            }}
                            style={{
                              padding: "3px 9px",
                              borderRadius: "7px",
                              border: "1px solid var(--border-subtle)",
                              color: "var(--text-secondary)",
                              fontSize: "0.82rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            +
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const defaults = buildDefaultTestCases(selectedProblem);
                          setTestCases(defaults);
                          setActiveCaseIndex(0);
                          setStdin(defaults[0]?.stdin ?? "");
                        }}
                        style={{
                          fontSize: "0.72rem",
                          color: "var(--text-muted)",
                          cursor: "pointer",
                        }}
                      >
                        Reset Cases
                      </button>
                    </div>

                    {/* Active Case Stdin Editor */}
                    <div>
                      <div
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          color: "var(--text-muted)",
                          fontFamily: "monospace",
                          marginBottom: "0.35rem",
                        }}
                      >
                        stdin =
                      </div>
                      <textarea
                        rows={3}
                        value={activeTestCase?.stdin ?? stdin}
                        onChange={(e) => {
                          const val = e.target.value;
                          setStdin(val);
                          setTestCases((prev) =>
                            prev.map((tc, i) =>
                              i === activeCaseIndex ? { ...tc, stdin: val, isCustom: true } : tc
                            )
                          );
                        }}
                        placeholder="Enter testcase stdin..."
                        spellCheck={false}
                        style={{
                          width: "100%",
                          backgroundColor: "var(--bg-code)",
                          color: "var(--text-primary)",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: "8px",
                          padding: "0.6rem 0.75rem",
                          fontFamily: "JetBrains Mono, Menlo, Monaco, monospace",
                          fontSize: "0.8rem",
                          lineHeight: 1.5,
                          resize: "vertical",
                          outline: "none",
                        }}
                      />
                    </div>

                    {/* Sample Expected Output Preview */}
                    {activeTestCase?.expected && !activeTestCase.isCustom && (
                      <div>
                        <div
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: 600,
                            color: "var(--text-muted)",
                            fontFamily: "monospace",
                            marginBottom: "0.35rem",
                          }}
                        >
                          expected =
                        </div>
                        <pre
                          style={{
                            margin: 0,
                            backgroundColor: "var(--bg-code)",
                            color: "var(--text-secondary)",
                            border: "1px solid var(--border-subtle)",
                            borderRadius: "8px",
                            padding: "0.55rem 0.75rem",
                            fontFamily: "JetBrains Mono, Menlo, Monaco, monospace",
                            fontSize: "0.8rem",
                            whiteSpace: "pre-wrap",
                          }}
                        >
                          {activeTestCase.expected}
                        </pre>
                      </div>
                    )}
                  </div>
                ) : (
                  /* ================= TEST RESULT TAB (LEETCODE STYLE) ================= */
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                    {/* Complexity Result Card pinned at top so clicking Complexity shows it immediately */}
                    {complexityAnalysis && (
                      <div
                        style={{
                          padding: "0.85rem 1rem",
                          borderRadius: "8px",
                          backgroundColor: "var(--bg-code)",
                          border: "1px solid var(--border-strong)",
                          display: "flex",
                          flexDirection: "column",
                          gap: "0.55rem",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.4rem" }}>
                          <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-primary)" }}>
                            ◔ Time &amp; Space Complexity
                          </span>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                            <span
                              style={{
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                padding: "2px 9px",
                                borderRadius: "999px",
                                backgroundColor: "rgba(245, 158, 11, 0.16)",
                                color: "var(--accent-amber)",
                                fontFamily: "monospace",
                              }}
                            >
                              Time: {complexityAnalysis.timeComplexity}
                            </span>
                            <span
                              style={{
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                padding: "2px 9px",
                                borderRadius: "999px",
                                backgroundColor: "var(--bg-surface-elevated)",
                                border: "1px solid var(--border-subtle)",
                                color: "var(--text-primary)",
                                fontFamily: "monospace",
                              }}
                            >
                              Space: {complexityAnalysis.spaceComplexity}
                            </span>
                            <button
                              type="button"
                              onClick={() => setComplexityAnalysis(null)}
                              aria-label="Close complexity analysis"
                              style={{
                                marginLeft: "0.25rem",
                                color: "var(--text-muted)",
                                fontSize: "0.8rem",
                                cursor: "pointer",
                                background: "none",
                                border: "none",
                                padding: "0 4px",
                              }}
                            >
                              ×
                            </button>
                          </div>
                        </div>
                        <p style={{ margin: 0, fontSize: "0.79rem", lineHeight: 1.55, color: "var(--text-secondary)" }}>
                          {complexityAnalysis.explanation}
                        </p>
                        {complexityAnalysis.betterApproach && (
                          <div
                            style={{
                              padding: "0.6rem 0.75rem",
                              borderRadius: "7px",
                              backgroundColor: "var(--bg-surface)",
                              border: "1px solid var(--border-subtle)",
                            }}
                          >
                            <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--accent-emerald)", marginBottom: "2px" }}>
                              Optimal Approach: {complexityAnalysis.betterApproach.title} ({complexityAnalysis.betterApproach.timeComplexity} time, {complexityAnalysis.betterApproach.spaceComplexity} space)
                            </div>
                            <div style={{ fontSize: "0.76rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                              {complexityAnalysis.betterApproach.hint}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {isRunning || isSubmitting ? (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "0.65rem",
                          padding: "0.5rem 0",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", color: "var(--text-secondary)", fontSize: "0.85rem", fontWeight: 600 }}>
                          <span
                            style={{
                              width: "14px",
                              height: "14px",
                              border: "2px solid rgba(245, 158, 11, 0.25)",
                              borderTopColor: "var(--brand-primary)",
                              borderRadius: "50%",
                              animation: "spin 0.9s linear infinite",
                              display: "inline-block",
                            }}
                          />
                          <span>
                            {isSubmitting
                              ? "Judging solution against sample & hidden testcases..."
                              : "Running testcases..."}
                          </span>
                        </div>
                        <div style={{ height: "38px", borderRadius: "8px", backgroundColor: "var(--bg-code)", border: "1px solid var(--border-subtle)", opacity: 0.65 }} />
                        <div style={{ height: "54px", borderRadius: "8px", backgroundColor: "var(--bg-code)", border: "1px solid var(--border-subtle)", opacity: 0.45 }} />
                      </div>
                    ) : consoleMode === "submit" && submitSummary ? (
                      /* ---------- GRADED SUBMIT RESULT CARD ---------- */
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                            <span
                              style={{
                                fontSize: "1.15rem",
                                fontWeight: 800,
                                letterSpacing: "-0.01em",
                                color:
                                  submitSummary.verdict === "accepted"
                                    ? "var(--accent-emerald)"
                                    : "var(--accent-rose)",
                              }}
                            >
                              {submitSummary.verdict === "accepted" ? "✓ Accepted" : submitSummary.verdictPretty}
                            </span>
                            {submitSummary.testsPassed !== null && submitSummary.testsTotal !== null && (
                              <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                                {submitSummary.testsPassed} / {submitSummary.testsTotal} testcases passed
                              </span>
                            )}
                          </div>

                          {selectedProblem.dbId && submitSummary.status === "completed" && (
                            <button
                              type="button"
                              onClick={handleAnalyzeComplexity}
                              disabled={isAnalyzing}
                              style={{
                                padding: "4px 10px",
                                borderRadius: "6px",
                                backgroundColor: "var(--bg-surface-elevated)",
                                border: "1px solid var(--border-strong)",
                                color: "var(--accent-amber)",
                                fontSize: "0.74rem",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              {isAnalyzing ? "Analyzing Big-O..." : "◔ Analyze Time & Space Complexity"}
                            </button>
                          )}
                        </div>

                        {submitSummary.message ? (
                          <div
                            style={{
                              padding: "0.75rem 0.9rem",
                              borderRadius: "8px",
                              backgroundColor: "rgba(244, 63, 94, 0.08)",
                              border: "1px solid rgba(244, 63, 94, 0.3)",
                              color: "var(--text-secondary)",
                              fontSize: "0.82rem",
                              lineHeight: 1.55,
                            }}
                          >
                            {submitSummary.message}
                          </div>
                        ) : (
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                              gap: "0.65rem",
                            }}
                          >
                            <div
                              style={{
                                padding: "0.75rem 0.9rem",
                                borderRadius: "8px",
                                backgroundColor: "var(--bg-code)",
                                border: "1px solid var(--border-subtle)",
                              }}
                            >
                              <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginBottom: "2px" }}>
                                Runtime
                              </div>
                              <div style={{ fontSize: "1rem", fontWeight: 700, color: "var(--text-primary)", fontFamily: "monospace" }}>
                                {submitSummary.runtimeMs !== null ? `${submitSummary.runtimeMs} ms` : "—"}
                              </div>
                            </div>

                            <div
                              style={{
                                padding: "0.75rem 0.9rem",
                                borderRadius: "8px",
                                backgroundColor: "var(--bg-code)",
                                border: "1px solid var(--border-subtle)",
                              }}
                            >
                              <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginBottom: "2px" }}>
                                Testcases
                              </div>
                              <div style={{ fontSize: "1rem", fontWeight: 700, color: "var(--text-primary)", fontFamily: "monospace" }}>
                                {submitSummary.testsPassed !== null && submitSummary.testsTotal !== null
                                  ? `${submitSummary.testsPassed} / ${submitSummary.testsTotal}`
                                  : submitSummary.verdict === "accepted"
                                  ? "All Passed"
                                  : "—"}
                              </div>
                            </div>

                            {submitSummary.score !== null && (
                              <div
                                style={{
                                  padding: "0.75rem 0.9rem",
                                  borderRadius: "8px",
                                  backgroundColor: "var(--bg-code)",
                                  border: "1px solid var(--border-subtle)",
                                }}
                              >
                                <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginBottom: "2px" }}>
                                  Score
                                </div>
                                <div style={{ fontSize: "1rem", fontWeight: 700, color: "var(--accent-emerald)", fontFamily: "monospace" }}>
                                  {submitSummary.score}%
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ) : caseResults.length > 0 ? (
                      /* ---------- PER-CASE LEETCODE RUN VIEW ---------- */
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                        {/* Verdict Title + Runtime */}
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                          <div style={{ display: "flex", alignItems: "baseline", gap: "0.65rem" }}>
                            <span
                              style={{
                                fontSize: "1.1rem",
                                fontWeight: 800,
                                letterSpacing: "-0.01em",
                                color:
                                  runVerdict === "Accepted" || runVerdict === "Finished"
                                    ? "var(--accent-emerald)"
                                    : "var(--accent-rose)",
                              }}
                            >
                              {runVerdict || "Finished"}
                            </span>
                            {executionTimeMs !== null && (
                              <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                                Runtime: {executionTimeMs} ms
                              </span>
                            )}
                            {checkedCaseCount > 0 && (
                              <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
                                · {passedCaseCount}/{checkedCaseCount} passed
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Case Pills with Pass/Fail Dots */}
                        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                          {caseResults.map((cr, idx) => {
                            const isSelected = idx === activeResultCaseIndex;
                            const dotColor =
                              cr.passed === false || cr.stderr
                                ? "var(--accent-rose)"
                                : "var(--accent-emerald)";
                            return (
                              <button
                                key={cr.caseId}
                                type="button"
                                onClick={() => setActiveResultCaseIndex(idx)}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "6px",
                                  padding: "4px 11px",
                                  borderRadius: "7px",
                                  fontSize: "0.76rem",
                                  fontWeight: isSelected ? 600 : 500,
                                  backgroundColor: isSelected ? "var(--bg-surface-elevated)" : "transparent",
                                  border: isSelected ? "1px solid var(--border-strong)" : "1px solid transparent",
                                  color: isSelected ? "var(--text-primary)" : "var(--text-muted)",
                                  cursor: "pointer",
                                }}
                              >
                                <span
                                  style={{
                                    width: "6px",
                                    height: "6px",
                                    borderRadius: "50%",
                                    backgroundColor: dotColor,
                                  }}
                                />
                                <span>{cr.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Selected Case Details: Error / Input / Output / Expected */}
                        {activeCaseResult && (
                          <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                            {activeCaseResult.stderr && (
                              <div>
                                <div style={{ fontSize: "0.72rem", fontWeight: 600, color: "var(--accent-rose)", marginBottom: "0.3rem" }}>
                                  Runtime / Compiler Error
                                </div>
                                <pre
                                  style={{
                                    margin: 0,
                                    padding: "0.65rem 0.8rem",
                                    borderRadius: "8px",
                                    backgroundColor: "rgba(244, 63, 94, 0.08)",
                                    border: "1px solid rgba(244, 63, 94, 0.35)",
                                    color: "var(--accent-rose)",
                                    fontFamily: "JetBrains Mono, Menlo, Monaco, monospace",
                                    fontSize: "0.78rem",
                                    lineHeight: 1.5,
                                    whiteSpace: "pre-wrap",
                                  }}
                                >
                                  {activeCaseResult.stderr}
                                </pre>
                              </div>
                            )}

                            <div>
                              <div style={{ fontSize: "0.72rem", fontWeight: 600, color: "var(--text-muted)", marginBottom: "0.3rem" }}>
                                Input
                              </div>
                              <pre
                                style={{
                                  margin: 0,
                                  padding: "0.6rem 0.8rem",
                                  borderRadius: "8px",
                                  backgroundColor: "var(--bg-code)",
                                  border: "1px solid var(--border-subtle)",
                                  color: "var(--text-primary)",
                                  fontFamily: "JetBrains Mono, Menlo, Monaco, monospace",
                                  fontSize: "0.8rem",
                                  lineHeight: 1.5,
                                  whiteSpace: "pre-wrap",
                                }}
                              >
                                {activeCaseResult.stdin || "(empty stdin)"}
                              </pre>
                            </div>

                            {!activeCaseResult.stderr && (
                              <div>
                                <div style={{ fontSize: "0.72rem", fontWeight: 600, color: "var(--text-muted)", marginBottom: "0.3rem" }}>
                                  Output
                                </div>
                                <pre
                                  style={{
                                    margin: 0,
                                    padding: "0.6rem 0.8rem",
                                    borderRadius: "8px",
                                    backgroundColor: "var(--bg-code)",
                                    border:
                                      activeCaseResult.passed === false
                                        ? "1px solid rgba(244, 63, 94, 0.45)"
                                        : activeCaseResult.passed === true
                                        ? "1px solid rgba(16, 185, 129, 0.35)"
                                        : "1px solid var(--border-subtle)",
                                    color:
                                      activeCaseResult.passed === false
                                        ? "var(--accent-rose)"
                                        : "var(--text-primary)",
                                    fontFamily: "JetBrains Mono, Menlo, Monaco, monospace",
                                    fontSize: "0.8rem",
                                    lineHeight: 1.5,
                                    whiteSpace: "pre-wrap",
                                  }}
                                >
                                  {activeCaseResult.stdout.trim().length > 0 ? (
                                    activeCaseResult.stdout.replace(/\n$/, "")
                                  ) : (
                                    <span style={{ color: "var(--text-muted)", fontStyle: "italic" }}>
                                      (no output printed to stdout)
                                    </span>
                                  )}
                                </pre>
                              </div>
                            )}

                            {activeCaseResult.expected !== undefined && (
                              <div>
                                <div style={{ fontSize: "0.72rem", fontWeight: 600, color: "var(--text-muted)", marginBottom: "0.3rem" }}>
                                  Expected
                                </div>
                                <pre
                                  style={{
                                    margin: 0,
                                    padding: "0.6rem 0.8rem",
                                    borderRadius: "8px",
                                    backgroundColor: "var(--bg-code)",
                                    border: "1px solid var(--border-subtle)",
                                    color: "var(--accent-emerald)",
                                    fontFamily: "JetBrains Mono, Menlo, Monaco, monospace",
                                    fontSize: "0.8rem",
                                    lineHeight: 1.5,
                                    whiteSpace: "pre-wrap",
                                  }}
                                >
                                  {activeCaseResult.expected.replace(/\n$/, "")}
                                </pre>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      /* ---------- IDLE EMPTY STATE ---------- */
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "1.75rem 1rem",
                          textAlign: "center",
                          color: "var(--text-muted)",
                          fontSize: "0.82rem",
                          gap: "0.35rem",
                        }}
                      >
                        <span>You must run or submit your code first.</span>
                        <span style={{ fontSize: "0.73rem", opacity: 0.8 }}>
                          Shortcut: <strong style={{ color: "var(--text-secondary)" }}>⌘/Ctrl + &apos;</strong> to Run ·{" "}
                          <strong style={{ color: "var(--text-secondary)" }}>⌘/Ctrl + Enter</strong> to Submit
                        </span>
                      </div>
                    )}

                    {outputStderr && consoleMode === "idle" && (
                      <div style={{ color: "var(--accent-rose)", fontSize: "0.78rem", fontFamily: "monospace" }}>
                        {outputStderr}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function CodingPageContent() {
  const searchParams = useSearchParams();
  const initialSlug = searchParams.get("problem");
  const initialTitle = searchParams.get("title");
  const initialLang = searchParams.get("lang");
  const initialTab = searchParams.get("tab");
  return (
    <CodingWorkspace
      key={`${initialSlug ?? ""}:${initialTitle ?? ""}:${initialLang ?? ""}:${initialTab ?? ""}`}
      initialSlug={initialSlug}
      initialTitle={initialTitle}
      initialLang={initialLang}
      initialTab={initialTab}
    />
  );
}

export default function CodingPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: "calc(100vh - 64px)",
            backgroundColor: "var(--bg-main)",
            color: "var(--text-muted)",
            fontSize: "0.9rem",
          }}
        >
          Loading compiler workspace...
        </div>
      }
    >
      <CodingPageContent />
    </Suspense>
  );
}
