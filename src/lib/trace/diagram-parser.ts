import type { HeapObject, TraceStep, TraceValue } from "./types";

export type DiagramType = "array_pointers" | "linked_list" | "binary_tree" | "stack" | "graph";

/**
 * Diagrammatic Models extracted from raw execution traces.
 */

// 1. Linked List Node & Chain
export interface DiagramListNode {
  id: string;
  val: string;
  nextId: string | null;
  pointers: string[]; // names of variables pointing to this node (e.g. ['head', 'curr'])
}

export interface DiagramLinkedList {
  nodes: DiagramListNode[];
  name: string;
}

// 2. Array with Pointer Arrows
export interface DiagramPointer {
  name: string;
  index: number;
  color: string;
}

export interface DiagramArray {
  id: string;
  name: string;
  items: Array<{ index: number; value: string; isHighlighted?: boolean }>;
  pointers: DiagramPointer[];
  activeRange?: { start: number; end: number };
}

// 3. Binary Tree Node
export interface DiagramTreeNode {
  id: string;
  val: string;
  leftId: string | null;
  rightId: string | null;
  pointers: string[];
  x?: number;
  y?: number;
}

export interface DiagramTree {
  rootId: string;
  nodes: Record<string, DiagramTreeNode>;
  name: string;
}

// 4. Stack Container
export interface DiagramStack {
  name: string;
  items: string[];
}

// 5. Recursion Call Tree Node
export interface RecursionTreeNode {
  id: string;
  name: string;
  args: string;
  returnValue?: string;
  status: "active" | "returned" | "waiting";
  children: RecursionTreeNode[];
  depth: number;
}

const POINTER_COLORS = [
  "#f59e0b", // amber
  "#10b981", // emerald
  "#fb923c", // orange
  "#2dd4bf", // teal
  "#f43f5e", // rose
  "#eab308", // gold
  "#34d399", // mint
];

const DRIVER_TEMP_VARS = new Set(["lines", "tok", "raw"]);
const COMPREHENSION_FRAMES = new Set(["<listcomp>", "<dictcomp>", "<setcomp>", "<genexpr>"]);

function isStackOrQueueVarName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.includes("stack") ||
    lower.includes("queue") ||
    ["st", "q", "dq", "deque", "path"].includes(lower)
  );
}

/**
 * Returns stack frames ordered innermost-first, skipping "Global frame"
 * whenever a user function frame (e.g. `solve`) is active, and filtering
 * out input-driver temporary variables from "Global frame".
 */
function getRelevantFrames(step: TraceStep) {
  const hasUserFunc = step.stack.some(
    (f) => f.name !== "Global frame" && !COMPREHENSION_FRAMES.has(f.name)
  );
  const frames = hasUserFunc
    ? step.stack.filter((f) => f.name !== "Global frame")
    : step.stack;

  return [...frames].reverse().map((frame) => {
    if (frame.name !== "Global frame") return frame;
    return {
      ...frame,
      vars: frame.vars.filter(([name]) => !DRIVER_TEMP_VARS.has(name)),
    };
  });
}

/**
 * Helper to unwrap TraceValue to a human readable display string.
 */
export function traceValToString(val: TraceValue | undefined, heap: Record<string, HeapObject | null>): string {
  if (!val) return "undefined";
  if (val.t === "p") return val.r;
  const obj = heap[val.id];
  if (!obj) return `#${val.id}`;
  if (obj.kind === "list") return `[${obj.items.map((i) => traceValToString(i, heap)).join(", ")}]`;
  if (obj.kind === "object") return `${obj.cls} #${val.id}`;
  return `#${val.id}`;
}

/**
 * Detects and extracts Linked Lists from current step heap & stack.
 */
export function extractLinkedLists(
  step: TraceStep,
  heap: Record<string, HeapObject | null>
): DiagramLinkedList[] {
  const lists: DiagramLinkedList[] = [];
  const visitedNodes = new Set<string>();

  // Find all objects in heap that look like a ListNode (has .val or .data, and .next)
  const listNodeIds = new Set<string>();
  for (const [id, obj] of Object.entries(heap)) {
    if (obj && obj.kind === "object") {
      const fieldNames = obj.fields.map((f) => f[0]);
      if (
        (fieldNames.includes("val") || fieldNames.includes("value") || fieldNames.includes("data")) &&
        fieldNames.includes("next")
      ) {
        listNodeIds.add(id);
      }
    }
  }

  if (listNodeIds.size === 0) return [];

  // Map pointer variable names from stack to node ids (innermost active frame first)
  const pointerMap = new Map<string, string[]>(); // nodeId -> ['head', 'curr']
  for (const frame of getRelevantFrames(step)) {
    for (const [name, val] of frame.vars) {
      if (val.t === "r" && listNodeIds.has(val.id)) {
        const existing = pointerMap.get(val.id) || [];
        if (!existing.includes(name)) existing.push(name);
        pointerMap.set(val.id, existing);
      }
    }
  }

  // Find head nodes (nodes not pointed to by any other node's .next)
  const pointedTo = new Set<string>();
  for (const id of listNodeIds) {
    const obj = heap[id];
    if (obj && obj.kind === "object") {
      const nextField = obj.fields.find((f) => f[0] === "next");
      if (nextField && nextField[1].t === "r" && listNodeIds.has(nextField[1].id)) {
        pointedTo.add(nextField[1].id);
      }
    }
  }

  // Candidate heads: nodes that are in listNodeIds but not pointed to, or referenced by variables
  let candidateHeads = [...listNodeIds].filter((id) => !pointedTo.has(id));
  if (candidateHeads.length === 0) candidateHeads = [...listNodeIds];

  for (const headId of candidateHeads) {
    if (visitedNodes.has(headId)) continue;

    const chain: DiagramListNode[] = [];
    let currId: string | null = headId;
    let guard = 0;

    while (currId && guard < 50) {
      guard++;
      const currentKey: string = currId;
      if (chain.some((n) => n.id === currentKey)) {
        // cycle detected
        break;
      }
      visitedNodes.add(currentKey);
      const obj: HeapObject | null | undefined = heap[currentKey];
      if (!obj || obj.kind !== "object") break;

      const valField: [string, TraceValue] | undefined = obj.fields.find(
        (f: [string, TraceValue]) => f[0] === "val" || f[0] === "value" || f[0] === "data"
      );
      const nextField: [string, TraceValue] | undefined = obj.fields.find(
        (f: [string, TraceValue]) => f[0] === "next"
      );

      const valStr: string = valField ? traceValToString(valField[1], heap) : "?";
      const nextId: string | null = nextField && nextField[1].t === "r" ? nextField[1].id : null;

      chain.push({
        id: currentKey,
        val: valStr,
        nextId,
        pointers: pointerMap.get(currentKey) || [],
      });

      currId = nextId;
    }

    if (chain.length > 0) {
      // Find list name from pointer on head, or default
      const headPointers = pointerMap.get(headId) || [];
      const listName = headPointers.length > 0 ? headPointers.join(" / ") : `Linked List (${chain.length} nodes)`;
      lists.push({ name: listName, nodes: chain });
    }
  }

  return lists;
}

const NON_POINTER_VAR_NAMES = new Set([
  "x", "val", "v", "num", "target", "t", "k", "n", "h", "hours", "hrs",
  "s", "sum", "window_sum", "best", "ans", "res", "count", "cnt",
  "maxf", "mf", "water", "lmax", "rmax", "lm", "rm", "prefix", "suffix",
  "price", "min_price", "profit", "curr_sum", "max_sum", "missing",
  "amount", "c", "coin", "cur", "visited", "vis", "u", "ok", "first",
  "lh", "rh", "height", "width", "a", "b", "d", "e", "p", "q",
]);

/**
 * Detects and extracts Arrays/Lists with pointer variables (like i, j, left, right, mid).
 */
export function extractArraysWithPointers(
  step: TraceStep,
  heap: Record<string, HeapObject | null>
): DiagramArray[] {
  const result: DiagramArray[] = [];

  // Gather integer variables and array references from stack frames (innermost frame prioritized)
  const intVars: Array<{ name: string; val: number }> = [];
  const seenIntVarNames = new Set<string>();
  const arrayRefs = new Map<string, { name: string; id: string }>();

  for (const frame of getRelevantFrames(step)) {
    for (const [name, val] of frame.vars) {
      if (val.t === "p" && typeof val.n === "number" && Number.isInteger(val.n)) {
        if (!seenIntVarNames.has(name)) {
          seenIntVarNames.add(name);
          intVars.push({ name, val: val.n });
        }
      } else if (val.t === "r") {
        const obj = heap[val.id];
        if (obj && (obj.kind === "list" || obj.kind === "tuple")) {
          if (obj.kind === "list" && isStackOrQueueVarName(name)) continue;
          if (!arrayRefs.has(val.id)) {
            arrayRefs.set(val.id, { name, id: val.id });
          }
        }
      }
    }
  }

  let colorIdx = 0;

  for (const [id, { name }] of arrayRefs.entries()) {
    const obj = heap[id];
    if (!obj || (obj.kind !== "list" && obj.kind !== "tuple")) continue;

    const items = obj.items.map((it, idx) => ({
      index: idx,
      value: traceValToString(it, heap),
    }));

    // Find pointers pointing to this array's valid indices
    const pointers: DiagramPointer[] = [];
    for (const { name: varName, val } of intVars) {
      if (NON_POINTER_VAR_NAMES.has(varName.toLowerCase())) continue;
      if (val >= 0 && val < items.length) {
        pointers.push({
          name: varName,
          index: val,
          color: POINTER_COLORS[colorIdx % POINTER_COLORS.length],
        });
        colorIdx++;
      }
    }

    // Check for binary search / two pointers active range [left, right]
    let activeRange: { start: number; end: number } | undefined;
    const leftVar = intVars.find((v) =>
      ["left", "lo", "l", "low", "start"].includes(v.name.toLowerCase())
    );
    const rightVar = intVars.find((v) =>
      ["right", "hi", "r", "high", "end"].includes(v.name.toLowerCase())
    );
    if (leftVar && rightVar && leftVar.val <= rightVar.val) {
      activeRange = { start: Math.max(0, leftVar.val), end: Math.min(items.length - 1, rightVar.val) };
    }

    result.push({
      id,
      name,
      items,
      pointers,
      activeRange,
    });
  }

  return result;
}

/**
 * Detects and extracts Binary Trees.
 */
export function extractBinaryTrees(
  step: TraceStep,
  heap: Record<string, HeapObject | null>
): DiagramTree[] {
  const trees: DiagramTree[] = [];
  const treeNodeIds = new Set<string>();

  for (const [id, obj] of Object.entries(heap)) {
    if (obj && obj.kind === "object") {
      const fieldNames = obj.fields.map((f) => f[0]);
      if (
        (fieldNames.includes("val") || fieldNames.includes("value")) &&
        fieldNames.includes("left") &&
        fieldNames.includes("right")
      ) {
        treeNodeIds.add(id);
      }
    }
  }

  if (treeNodeIds.size === 0) return [];

  // Pointer map (innermost active frame first)
  const pointerMap = new Map<string, string[]>();
  for (const frame of getRelevantFrames(step)) {
    for (const [name, val] of frame.vars) {
      if (val.t === "r" && treeNodeIds.has(val.id)) {
        const existing = pointerMap.get(val.id) || [];
        if (!existing.includes(name)) existing.push(name);
        pointerMap.set(val.id, existing);
      }
    }
  }

  // Find root candidates (nodes not pointed to as left/right child)
  const children = new Set<string>();
  for (const id of treeNodeIds) {
    const obj = heap[id];
    if (obj && obj.kind === "object") {
      const left = obj.fields.find((f) => f[0] === "left");
      const right = obj.fields.find((f) => f[0] === "right");
      if (left && left[1].t === "r") children.add(left[1].id);
      if (right && right[1].t === "r") children.add(right[1].id);
    }
  }

  let roots = [...treeNodeIds].filter((id) => !children.has(id));
  if (roots.length === 0) roots = [[...treeNodeIds][0]];

  for (const rootId of roots) {
    const nodes: Record<string, DiagramTreeNode> = {};
    const queue = [rootId];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const currId = queue.shift()!;
      if (visited.has(currId)) continue;
      visited.add(currId);

      const obj = heap[currId];
      if (!obj || obj.kind !== "object") continue;

      const valField = obj.fields.find((f) => f[0] === "val" || f[0] === "value");
      const leftField = obj.fields.find((f) => f[0] === "left");
      const rightField = obj.fields.find((f) => f[0] === "right");

      const leftId = leftField && leftField[1].t === "r" && treeNodeIds.has(leftField[1].id) ? leftField[1].id : null;
      const rightId = rightField && rightField[1].t === "r" && treeNodeIds.has(rightField[1].id) ? rightField[1].id : null;

      nodes[currId] = {
        id: currId,
        val: valField ? traceValToString(valField[1], heap) : "?",
        leftId,
        rightId,
        pointers: pointerMap.get(currId) || [],
      };

      if (leftId) queue.push(leftId);
      if (rightId) queue.push(rightId);
    }

    const rootPointers = pointerMap.get(rootId) || [];
    const treeName = rootPointers.length > 0 ? rootPointers[0] : "Binary Tree";
    trees.push({ rootId, nodes, name: treeName });
  }

  return trees;
}

/**
 * Detects and extracts Stacks & Queues from list/deque objects named 'stack', 'st', 'queue', 'q', 'dq', etc.
 */
export function extractStacks(
  step: TraceStep,
  heap: Record<string, HeapObject | null>
): DiagramStack[] {
  const stacks: DiagramStack[] = [];
  const seenIds = new Set<string>();

  for (const frame of getRelevantFrames(step)) {
    for (const [name, val] of frame.vars) {
      if (val.t !== "r" || seenIds.has(val.id)) continue;
      const obj = heap[val.id];
      if (!obj || (obj.kind !== "list" && obj.kind !== "deque")) continue;
      if (obj.kind === "deque" || isStackOrQueueVarName(name)) {
        seenIds.add(val.id);
        stacks.push({
          name,
          items: obj.items.map((it) => traceValToString(it, heap)),
        });
      }
    }
  }

  return stacks;
}

/**
 * Builds Recursion Tree by scanning the execution trace up to current step.
 */
export function buildRecursionTree(steps: TraceStep[], currentStepIdx: number): RecursionTreeNode | null {
  if (steps.length === 0) return null;

  const currentStep = steps[currentStepIdx];
  if (!currentStep) return null;

  // Root synthetic node representing global frame
  const rootNode: RecursionTreeNode = {
    id: "root",
    name: "main",
    args: "()",
    status: "active",
    children: [],
    depth: 0,
  };

  const stack: RecursionTreeNode[] = [rootNode];
  let nodeIdSeq = 1;

  for (let i = 0; i <= currentStepIdx; i++) {
    const step = steps[i];
    const frameDepth = step.stack.length;

    // Pop any completed frames if stack depth decreased without an explicit return step
    while (stack.length > frameDepth) {
      const popped = stack.pop();
      if (popped && popped.status !== "returned") {
        popped.status = "returned";
      }
    }

    // Push any newly entered frames
    while (stack.length < frameDepth) {
      const targetFrame = step.stack[stack.length];
      const argsStr = targetFrame.vars
        .filter(([k]) => k !== "self")
        .map(([k, v]) => `${k}=${v.t === "p" ? v.r : "#" + v.id}`)
        .join(", ");
      const newNode: RecursionTreeNode = {
        id: `call-${nodeIdSeq++}`,
        name: targetFrame.name,
        args: `(${argsStr})`,
        status: "waiting",
        children: [],
        depth: stack.length,
      };
      stack[stack.length - 1].children.push(newNode);
      stack.push(newNode);
    }

    // Handle explicit return event on the top frame
    if (step.event === "return" && stack.length > 1) {
      const current = stack[stack.length - 1];
      current.status = "returned";
      const frame = step.stack[step.stack.length - 1];
      if (frame?.ret) {
        current.returnValue = traceValToString(frame.ret, step.heap);
      }
      if (i < currentStepIdx) {
        stack.pop();
      }
    }
  }

  // Mark active vs waiting on the remaining live call stack
  for (let idx = 1; idx < stack.length; idx++) {
    if (stack[idx].status !== "returned") {
      stack[idx].status = idx === stack.length - 1 ? "active" : "waiting";
    }
  }

  return rootNode.children.length > 0 ? rootNode.children[0] : null;
}

// 6. 1D & 2D DP Table Model
export interface DiagramDpCell {
  row: number;
  col: number;
  value: string;
  prevValue: string | null;
  changed: boolean;
  isCurrent: boolean;
}

export interface DiagramDpTable {
  id: string;
  name: string;
  is2D: boolean;
  rows: number;
  cols: number;
  cells: DiagramDpCell[][];
  rowPointer?: { name: string; index: number };
  colPointer?: { name: string; index: number };
  changedSummary?: string;
}

const DP_VAR_PATTERN = /^(dp|memo|cache|tab|table|ways|cost|minCost|maxProfit|dist|f|grid|matrix|prefix|suffix)/i;

/**
 * Extracts 1D DP arrays (named dp/memo/table/etc.) and 2D matrices (list of lists)
 * with cell-level mutation diffs against prevStep.
 */
export function extractDpTables(
  step: TraceStep,
  prevStep: TraceStep | null
): DiagramDpTable[] {
  const tables: DiagramDpTable[] = [];
  const seenIds = new Set<string>();
  const heap = step.heap ?? {};
  const prevHeap = prevStep?.heap ?? {};

  const frames = getRelevantFrames(step);
  const topFrame = frames[0];
  if (!topFrame) return tables;

  // Gather scalar integer pointers from active frame for row/col highlighting
  const intScalars = new Map<string, number>();
  for (const [k, v] of topFrame.vars) {
    if (v.t === "p" && /^-?\d+$/.test(v.r.trim())) {
      intScalars.set(k, Number(v.r.trim()));
    }
  }

  for (const frame of frames) {
    for (const [name, val] of frame.vars) {
      if (val.t !== "r" || seenIds.has(val.id)) continue;
      const obj = heap[val.id];
      if (!obj || obj.kind !== "list" || obj.items.length === 0) continue;

      // Check if 2D matrix (items are refs to list objects)
      const firstItem = obj.items[0];
      const firstRowObj = firstItem?.t === "r" ? heap[firstItem.id] : null;
      const is2D = Boolean(firstRowObj && firstRowObj.kind === "list");

      if (!is2D && !DP_VAR_PATTERN.test(name)) continue;
      seenIds.add(val.id);

      const prevObj = prevHeap[val.id];

      if (is2D) {
        const maxRows = Math.min(obj.items.length, 10);
        const cells: DiagramDpCell[][] = [];
        let maxCols = 0;
        let changedSummary: string | undefined;

        const rowPtrName = ["i", "r", "row"].find((k) => intScalars.has(k));
        const colPtrName = ["j", "c", "col", "w", "k"].find((k) => intScalars.has(k));
        const rowPtrIdx = rowPtrName ? intScalars.get(rowPtrName)! : -1;
        const colPtrIdx = colPtrName ? intScalars.get(colPtrName)! : -1;

        for (let r = 0; r < maxRows; r++) {
          const rowRef = obj.items[r];
          const rowObj = rowRef?.t === "r" ? heap[rowRef.id] : null;
          if (!rowObj || rowObj.kind !== "list") continue;

          const prevRowRef =
            prevObj && prevObj.kind === "list" ? prevObj.items[r] : undefined;
          const prevRowObj =
            prevRowRef?.t === "r" ? prevHeap[prevRowRef.id] : null;

          const cols = Math.min(rowObj.items.length, 12);
          maxCols = Math.max(maxCols, cols);
          const rowCells: DiagramDpCell[] = [];
          for (let c = 0; c < cols; c++) {
            const curVal = traceValToString(rowObj.items[c], heap);
            const prevVal =
              prevRowObj && prevRowObj.kind === "list" && c < prevRowObj.items.length
                ? traceValToString(prevRowObj.items[c], prevHeap)
                : null;
            const changed = prevStep !== null && prevVal !== null && prevVal !== curVal;
            if (changed && !changedSummary) {
              changedSummary = `${name}[${r}][${c}]: ${prevVal} → ${curVal}`;
            }
            rowCells.push({
              row: r,
              col: c,
              value: curVal,
              prevValue: prevVal,
              changed,
              isCurrent: r === rowPtrIdx && c === colPtrIdx,
            });
          }
          cells.push(rowCells);
        }

        if (cells.length > 0 && maxCols > 0) {
          tables.push({
            id: val.id,
            name,
            is2D: true,
            rows: cells.length,
            cols: maxCols,
            cells,
            rowPointer: rowPtrName ? { name: rowPtrName, index: rowPtrIdx } : undefined,
            colPointer: colPtrName ? { name: colPtrName, index: colPtrIdx } : undefined,
            changedSummary,
          });
        }
      } else {
        // 1D DP Table
        const cols = Math.min(obj.items.length, 16);
        const colPtrName = ["i", "idx", "amount", "n", "k", "j"].find((k) => intScalars.has(k));
        const colPtrIdx = colPtrName ? intScalars.get(colPtrName)! : -1;
        let changedSummary: string | undefined;

        const rowCells: DiagramDpCell[] = [];
        for (let c = 0; c < cols; c++) {
          const curVal = traceValToString(obj.items[c], heap);
          const prevVal =
            prevObj && prevObj.kind === "list" && c < prevObj.items.length
              ? traceValToString(prevObj.items[c], prevHeap)
              : null;
          const changed = prevStep !== null && prevVal !== null && prevVal !== curVal;
          if (changed && !changedSummary) {
            changedSummary = `${name}[${c}]: ${prevVal} → ${curVal}`;
          }
          rowCells.push({
            row: 0,
            col: c,
            value: curVal,
            prevValue: prevVal,
            changed,
            isCurrent: c === colPtrIdx,
          });
        }
        tables.push({
          id: val.id,
          name,
          is2D: false,
          rows: 1,
          cols,
          cells: [rowCells],
          colPointer: colPtrName ? { name: colPtrName, index: colPtrIdx } : undefined,
          changedSummary,
        });
      }
    }
  }

  return tables;
}

// 7. Live RAM Snapshot: Stack Frames vs Heap Objects
export interface MemoryStackVar {
  name: string;
  isRef: boolean;
  refId?: string;
  displayValue: string;
  changed: boolean;
}

export interface MemoryStackFrame {
  name: string;
  line: number;
  isActive: boolean;
  returnValue?: string;
  vars: MemoryStackVar[];
}

export interface MemoryHeapEntry {
  id: string;
  label: string;
  kind: string;
  preview: string;
  mutated: boolean;
  isNew: boolean;
}

export interface MemorySnapshot {
  frames: MemoryStackFrame[];
  heapEntries: MemoryHeapEntry[];
}

export function extractMemorySnapshot(
  step: TraceStep,
  prevStep: TraceStep | null
): MemorySnapshot {
  const heap = step.heap ?? {};
  const prevHeap = prevStep?.heap ?? {};
  const activeStack = step.stack.filter(
    (f) => f.name !== "Global frame" && !COMPREHENSION_FRAMES.has(f.name)
  );
  const effectiveStack = activeStack.length > 0 ? activeStack : step.stack;
  const prevTop = prevStep?.stack[prevStep.stack.length - 1];
  const prevVarMap = new Map<string, TraceValue>(prevTop?.vars ?? []);

  const reachableIds = new Map<string, string>();

  const frames: MemoryStackFrame[] = [...effectiveStack].reverse().map((frame, idx) => {
    const isActive = idx === 0;
    const vars: MemoryStackVar[] = [];
    for (const [k, v] of frame.vars) {
      if (k.startsWith("__") || k === "self" || k === "this") continue;
      if (v.t === "r") {
        if (!reachableIds.has(v.id)) reachableIds.set(v.id, k);
        const prevV = isActive ? prevVarMap.get(k) : undefined;
        const changed = Boolean(isActive && prevStep && (!prevV || prevV.t !== "r" || prevV.id !== v.id));
        vars.push({
          name: k,
          isRef: true,
          refId: v.id,
          displayValue: `@${v.id}`,
          changed,
        });
      } else {
        const prevV = isActive ? prevVarMap.get(k) : undefined;
        const changed = Boolean(isActive && prevStep && (!prevV || prevV.t !== "p" || prevV.r !== v.r));
        vars.push({
          name: k,
          isRef: false,
          displayValue: v.r,
          changed,
        });
      }
    }
    return {
      name: frame.name,
      line: frame.line,
      isActive,
      returnValue: isActive && step.event === "return" && frame.ret ? traceValToString(frame.ret, heap) : undefined,
      vars,
    };
  });

  const heapEntries: MemoryHeapEntry[] = [];
  for (const [id, varLabel] of reachableIds.entries()) {
    const obj = heap[id];
    if (!obj) continue;
    const curPreview = traceValToString({ t: "r", id }, heap);
    const prevObj = prevHeap[id];
    const prevPreview = prevObj ? traceValToString({ t: "r", id }, prevHeap) : null;
    const isNew = prevStep !== null && !prevObj;
    const mutated = prevStep !== null && prevPreview !== null && prevPreview !== curPreview;

    let kindLabel: string = obj.kind;
    if (obj.kind === "list") {
      const firstRef = obj.items[0];
      const nested = firstRef?.t === "r" && heap[firstRef.id]?.kind === "list";
      kindLabel = nested ? `int[][] (${obj.len} rows)` : `Array[${obj.len}]`;
    } else if (obj.kind === "dict") {
      kindLabel = `HashMap (${obj.len})`;
    } else if (obj.kind === "set" || obj.kind === "frozenset") {
      kindLabel = `HashSet (${obj.len})`;
    } else if (obj.kind === "object") {
      kindLabel = obj.cls;
    }

    heapEntries.push({
      id,
      label: varLabel,
      kind: kindLabel,
      preview: curPreview.length > 64 ? `${curPreview.slice(0, 61)}…` : curPreview,
      mutated,
      isNew,
    });
  }

  return { frames, heapEntries };
}
