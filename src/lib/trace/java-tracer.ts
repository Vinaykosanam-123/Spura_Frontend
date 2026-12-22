/**
 * Java 21 Source Instrumentor & Pure-Java Trace Runtime for SPURA /coding Diagram Visualizer.
 *
 * Instruments student Java code (both standalone `Main` and `class Solution` + driver)
 * to emit line-by-line snapshots in the exact `TraceStep[]` JSON schema consumed by
 * `diagram-parser.ts` (arrays, pointers, HashMaps, Sets, Stacks, Queues, ListNode, TreeNode).
 */

import type { TraceResult } from "./types";

export const JAVA_TRACE_START_MARKER = "__SPURA_TRACE_JSON_START__";
export const JAVA_TRACE_END_MARKER = "__SPURA_TRACE_JSON_END__";

type TokenKind = "ws" | "comment" | "string" | "char" | "ident" | "number" | "punct";

interface Token {
  kind: TokenKind;
  text: string;
  start: number;
  end: number;
  line: number;
}

const JAVA_KEYWORDS = new Set([
  "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class",
  "const", "continue", "default", "do", "double", "else", "enum", "extends", "final",
  "finally", "float", "for", "goto", "if", "implements", "import", "instanceof", "int",
  "interface", "long", "native", "new", "package", "private", "protected", "public",
  "return", "short", "static", "strictfp", "super", "switch", "synchronized", "this",
  "throw", "throws", "transient", "try", "void", "volatile", "while", "var", "record",
  "sealed", "permits", "yield", "true", "false", "null",
]);

const CONTROL_BEFORE_PAREN = new Set([
  "if", "for", "while", "switch", "catch", "synchronized", "assert",
]);

const TERMINAL_STMT_KEYWORDS = new Set(["return", "break", "continue", "throw"]);

const DECLARATION_MODIFIERS = new Set(["final", "volatile"]);

const PRIMITIVE_TYPES = new Set([
  "int", "long", "short", "byte", "double", "float", "boolean", "char", "var",
]);

function tokenizeJava(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;
  const n = src.length;

  while (i < n) {
    const ch = src[i];
    const start = i;
    const startLine = line;

    // Whitespace
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      while (i < n && (src[i] === " " || src[i] === "\t" || src[i] === "\r" || src[i] === "\n")) {
        if (src[i] === "\n") line++;
        i++;
      }
      tokens.push({ kind: "ws", text: src.slice(start, i), start, end: i, line: startLine });
      continue;
    }

    // Line comment
    if (ch === "/" && src[i + 1] === "/") {
      i += 2;
      while (i < n && src[i] !== "\n") i++;
      tokens.push({ kind: "comment", text: src.slice(start, i), start, end: i, line: startLine });
      continue;
    }

    // Block comment
    if (ch === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) {
        if (src[i] === "\n") line++;
        i++;
      }
      if (i < n) i += 2;
      tokens.push({ kind: "comment", text: src.slice(start, i), start, end: i, line: startLine });
      continue;
    }

    // String literal (including text blocks """)
    if (ch === '"') {
      if (src[i + 1] === '"' && src[i + 2] === '"') {
        i += 3;
        while (i < n && !(src[i] === '"' && src[i + 1] === '"' && src[i + 2] === '"')) {
          if (src[i] === "\\" && i + 1 < n) {
            if (src[i + 1] === "\n") line++;
            i += 2;
          } else {
            if (src[i] === "\n") line++;
            i++;
          }
        }
        if (i < n) i += 3;
      } else {
        i++;
        while (i < n && src[i] !== '"') {
          if (src[i] === "\\" && i + 1 < n) {
            i += 2;
          } else {
            if (src[i] === "\n") line++;
            i++;
          }
        }
        if (i < n) i++;
      }
      tokens.push({ kind: "string", text: src.slice(start, i), start, end: i, line: startLine });
      continue;
    }

    // Char literal
    if (ch === "'") {
      i++;
      while (i < n && src[i] !== "'") {
        if (src[i] === "\\" && i + 1 < n) i += 2;
        else i++;
      }
      if (i < n) i++;
      tokens.push({ kind: "char", text: src.slice(start, i), start, end: i, line: startLine });
      continue;
    }

    // Identifier
    if (/[A-Za-z_$]/.test(ch)) {
      i++;
      while (i < n && /[A-Za-z0-9_$]/.test(src[i])) i++;
      tokens.push({ kind: "ident", text: src.slice(start, i), start, end: i, line: startLine });
      continue;
    }

    // Number
    if (/[0-9]/.test(ch)) {
      i++;
      while (i < n && /[0-9A-Za-z_.]/.test(src[i])) i++;
      tokens.push({ kind: "number", text: src.slice(start, i), start, end: i, line: startLine });
      continue;
    }

    // Punctuation
    i++;
    tokens.push({ kind: "punct", text: ch, start, end: i, line: startLine });
  }

  return tokens;
}

function isCodeToken(t: Token): boolean {
  return t.kind !== "ws" && t.kind !== "comment";
}

function findMatchingDelim(codeTokens: Token[], openIdx: number, openChar: string, closeChar: string): number {
  let depth = 0;
  for (let i = openIdx; i < codeTokens.length; i++) {
    const t = codeTokens[i];
    if (t.kind === "punct") {
      if (t.text === openChar) depth++;
      else if (t.text === closeChar) {
        depth--;
        if (depth === 0) return i;
      }
    }
  }
  return -1;
}

/**
 * Skips a Java type expression (e.g. `int[]`, `Map<Integer, List<String>>`, `java.util.List<Integer>[]`).
 * Returns the index immediately after the type, or -1 if not a valid type start.
 */
function skipTypeExpression(tokens: Token[], idx: number): number {
  let i = idx;
  while (i < tokens.length && tokens[i].kind === "ident" && DECLARATION_MODIFIERS.has(tokens[i].text)) {
    i++;
  }
  if (i >= tokens.length || tokens[i].kind !== "ident") return -1;
  const first = tokens[i].text;
  if (JAVA_KEYWORDS.has(first) && !PRIMITIVE_TYPES.has(first)) return -1;

  i++;
  // Qualified names like java.util.Map
  while (
    i + 1 < tokens.length &&
    tokens[i].kind === "punct" &&
    tokens[i].text === "." &&
    tokens[i + 1].kind === "ident"
  ) {
    i += 2;
  }

  // Optional generic arguments <...>
  if (i < tokens.length && tokens[i].kind === "punct" && tokens[i].text === "<") {
    let angle = 0;
    while (i < tokens.length) {
      if (tokens[i].kind === "punct" && tokens[i].text === "<") angle++;
      else if (tokens[i].kind === "punct" && tokens[i].text === ">") {
        angle--;
        if (angle === 0) {
          i++;
          break;
        }
      }
      i++;
    }
    if (angle !== 0) return -1;
  }

  // Optional array brackets [] [] or varargs ...
  while (
    i + 1 < tokens.length &&
    tokens[i].kind === "punct" &&
    tokens[i].text === "[" &&
    tokens[i + 1].kind === "punct" &&
    tokens[i + 1].text === "]"
  ) {
    i += 2;
  }
  if (
    i + 2 < tokens.length &&
    tokens[i].text === "." &&
    tokens[i + 1].text === "." &&
    tokens[i + 2].text === "."
  ) {
    i += 3;
  }

  return i;
}

/** Extracts parameter variable names from a method parameter list tokens slice. */
function extractMethodParams(paramTokens: Token[], isMainMethod: boolean): string[] {
  if (isMainMethod || paramTokens.length === 0) return [];
  const names: string[] = [];
  let depth = 0;
  let angle = 0;
  let segStart = 0;

  const processSegment = (seg: Token[]) => {
    // Parameter format: [annotations/final] Type name [[]*]
    // Walk backwards past trailing [] to find the identifier
    let end = seg.length - 1;
    while (end >= 1 && seg[end].text === "]" && seg[end - 1].text === "[") {
      end -= 2;
    }
    if (end >= 1 && seg[end].kind === "ident" && !JAVA_KEYWORDS.has(seg[end].text)) {
      names.push(seg[end].text);
    }
  };

  for (let i = 0; i < paramTokens.length; i++) {
    const t = paramTokens[i];
    if (t.kind === "punct") {
      if (t.text === "(" || t.text === "[") depth++;
      else if (t.text === ")" || t.text === "]") depth = Math.max(0, depth - 1);
      else if (t.text === "<") angle++;
      else if (t.text === ">") angle = Math.max(0, angle - 1);
      else if (t.text === "," && depth === 0 && angle === 0) {
        processSegment(paramTokens.slice(segStart, i));
        segStart = i + 1;
      }
    }
  }
  processSegment(paramTokens.slice(segStart));
  return names;
}

/**
 * Extracts initialized variable names from a local declaration statement or `for` init clause.
 * Only returns variables that are assigned with `=` (or enhanced-for `:`) so javac never
 * complains about uninitialized variables.
 */
function extractInitializedVars(stmtTokens: Token[], isForHeader = false): string[] {
  if (stmtTokens.length < 2) return [];
  const afterType = skipTypeExpression(stmtTokens, 0);
  if (afterType < 0 || afterType >= stmtTokens.length) return [];
  if (stmtTokens[afterType].kind !== "ident" || JAVA_KEYWORDS.has(stmtTokens[afterType].text)) {
    return [];
  }

  // Enhanced for-loop: `Type name : iterable`
  if (isForHeader) {
    let probe = afterType + 1;
    while (
      probe + 1 < stmtTokens.length &&
      stmtTokens[probe].text === "[" &&
      stmtTokens[probe + 1].text === "]"
    ) {
      probe += 2;
    }
    if (probe < stmtTokens.length && stmtTokens[probe].kind === "punct" && stmtTokens[probe].text === ":") {
      return [stmtTokens[afterType].text];
    }
  }

  // Standard declaration(s): `Type a = expr, b = expr;`
  const names: string[] = [];
  let i = afterType;
  let paren = 0;
  let brace = 0;
  let bracket = 0;
  let angle = 0;

  while (i < stmtTokens.length) {
    if (stmtTokens[i].kind !== "ident" || JAVA_KEYWORDS.has(stmtTokens[i].text)) break;
    const varName = stmtTokens[i].text;
    i++;
    // Skip trailing [] on variable name like `int a[] = ...`
    while (i + 1 < stmtTokens.length && stmtTokens[i].text === "[" && stmtTokens[i + 1].text === "]") {
      i += 2;
    }

    let initialized = false;
    if (i < stmtTokens.length && stmtTokens[i].kind === "punct" && stmtTokens[i].text === "=") {
      // Make sure it's `=` not `==`
      if (i + 1 < stmtTokens.length && stmtTokens[i + 1].text === "=") break;
      initialized = true;
      i++;
    }

    // Advance to next top-level `,` or `;`
    while (i < stmtTokens.length) {
      const t = stmtTokens[i];
      if (t.kind === "punct") {
        if (t.text === "(") paren++;
        else if (t.text === ")") paren = Math.max(0, paren - 1);
        else if (t.text === "{") brace++;
        else if (t.text === "}") brace = Math.max(0, brace - 1);
        else if (t.text === "[") bracket++;
        else if (t.text === "]") bracket = Math.max(0, bracket - 1);
        else if (t.text === "<" && paren === 0 && brace === 0 && bracket === 0) angle++;
        else if (t.text === ">" && angle > 0) angle--;
        else if (t.text === "," && paren === 0 && brace === 0 && bracket === 0 && angle === 0) {
          i++;
          break;
        } else if (t.text === ";" && paren === 0 && brace === 0 && bracket === 0) {
          i = stmtTokens.length;
          break;
        }
      }
      i++;
    }

    if (initialized) {
      names.push(varName);
    }
  }

  return names;
}

interface MethodInfo {
  name: string;
  isMain: boolean;
  bodyOpenIdx: number;
  bodyCloseIdx: number;
  params: string[];
}

function findMethods(codeTokens: Token[]): MethodInfo[] {
  const methods: MethodInfo[] = [];
  const classNames = new Set<string>();

  // Track class declarations & brace depth
  const braceKinds: Array<"class" | "method" | "other"> = [];

  for (let i = 0; i < codeTokens.length; i++) {
    const t = codeTokens[i];
    if (t.kind === "ident" && (t.text === "class" || t.text === "interface" || t.text === "enum" || t.text === "record")) {
      if (i + 1 < codeTokens.length && codeTokens[i + 1].kind === "ident") {
        classNames.add(codeTokens[i + 1].text);
      }
    }

    if (t.kind !== "punct") continue;

    if (t.text === "}") {
      braceKinds.pop();
      continue;
    }

    if (t.text !== "{") continue;

    // Check if this `{` opens a class/interface/enum/record
    let lookback = i - 1;
    let isTypeBody = false;
    while (lookback >= 0) {
      const prev = codeTokens[lookback];
      if (prev.kind === "punct" && (prev.text === ";" || prev.text === "{" || prev.text === "}" || prev.text === ")")) {
        break;
      }
      if (prev.kind === "ident" && (prev.text === "class" || prev.text === "interface" || prev.text === "enum" || prev.text === "record")) {
        isTypeBody = true;
        break;
      }
      lookback--;
    }

    if (isTypeBody) {
      braceKinds.push("class");
      continue;
    }

    // Only detect methods directly inside a class body
    const enclosing = braceKinds[braceKinds.length - 1];
    if (enclosing === "class") {
      // Walk backward past optional `throws A, B` to find `)`
      let pClose = i - 1;
      while (pClose >= 0) {
        const pt = codeTokens[pClose];
        if (pt.kind === "punct" && pt.text === ")") break;
        if (pt.kind === "punct" && (pt.text === ";" || pt.text === "{" || pt.text === "}" || pt.text === "=")) {
          pClose = -1;
          break;
        }
        pClose--;
      }

      if (pClose > 0 && codeTokens[pClose].text === ")") {
        // Find matching `(`
        let depth = 0;
        let pOpen = -1;
        for (let k = pClose; k >= 0; k--) {
          if (codeTokens[k].kind === "punct" && codeTokens[k].text === ")") depth++;
          else if (codeTokens[k].kind === "punct" && codeTokens[k].text === "(") {
            depth--;
            if (depth === 0) {
              pOpen = k;
              break;
            }
          }
        }

        if (pOpen > 0 && codeTokens[pOpen - 1].kind === "ident") {
          const methodName = codeTokens[pOpen - 1].text;
          const isConstructor = classNames.has(methodName);
          if (!isConstructor && !CONTROL_BEFORE_PAREN.has(methodName) && !JAVA_KEYWORDS.has(methodName)) {
            const closeIdx = findMatchingDelim(codeTokens, i, "{", "}");
            if (closeIdx > i) {
              const isMain = methodName === "main";
              const params = extractMethodParams(codeTokens.slice(pOpen + 1, pClose), isMain);
              methods.push({
                name: methodName,
                isMain,
                bodyOpenIdx: i,
                bodyCloseIdx: closeIdx,
                params,
              });
              braceKinds.push("method");
              continue;
            }
          }
        }
      }
    }

    braceKinds.push("other");
  }

  return methods;
}

function buildStepCall(line: number, methodName: string, vars: string[]): string {
  const safeName = methodName.replace(/[^A-Za-z0-9_$]/g, "_");
  if (vars.length === 0) {
    return `__SpuraTrace.step(${line}, "${safeName}");`;
  }
  const pairs = vars.map((v) => `"${v}", ${v}`).join(", ");
  return `__SpuraTrace.step(${line}, "${safeName}", new Object[]{${pairs}});`;
}

/**
 * Instruments Java source code with `__SpuraTrace.step(...)` calls and appends the
 * self-contained `__SpuraTrace` runtime class.
 *
 * Line numbers in trace steps match the ORIGINAL `sourceCode` line numbers 1-to-1
 * because all injected calls are single-line insertions (no extra newlines added).
 */
export function instrumentJavaForTrace(sourceCode: string): string {
  const allTokens = tokenizeJava(sourceCode);
  const codeTokens = allTokens.filter(isCodeToken);
  const methods = findMethods(codeTokens);

  if (methods.length === 0) {
    return sourceCode;
  }

  const nonMainMethods = methods.filter((m) => !m.isMain);
  const mainMethod = methods.find((m) => m.isMain) ?? null;

  // If there are helper/Solution methods, trace those (skipping stdin boilerplate in main).
  // If all logic lives inside main(), trace main() directly.
  const methodsToTrace = nonMainMethods.length > 0 ? nonMainMethods : mainMethod ? [mainMethod] : [];

  // Map: character offset in sourceCode -> list of strings to insert at that offset
  const insertions = new Map<number, string[]>();
  const addInsert = (offset: number, text: string) => {
    const arr = insertions.get(offset) ?? [];
    arr.push(text);
    insertions.set(offset, arr);
  };

  // Wrap main() body in try { ... } finally { __SpuraTrace.dump(); }
  if (mainMethod) {
    const openTok = codeTokens[mainMethod.bodyOpenIdx];
    const closeTok = codeTokens[mainMethod.bodyCloseIdx];
    addInsert(openTok.end, " try { ");
    addInsert(closeTok.start, " } finally { __SpuraTrace.dump(); } ");
  }

  for (const method of methodsToTrace) {
    const scopeStack: Set<string>[] = [new Set(method.params)];
    const collectVars = (): string[] => {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const s of scopeStack) {
        for (const v of s) {
          if (!seen.has(v)) {
            seen.add(v);
            out.push(v);
          }
        }
      }
      return out;
    };

    // Emit initial entry snapshot with method parameters (if any)
    if (method.params.length > 0) {
      const openTok = codeTokens[method.bodyOpenIdx];
      addInsert(openTok.end, ` ${buildStepCall(openTok.line, method.name, collectVars())} `);
    }

    // Track whether the next statement is a direct child of a `{ ... }` block
    // (as opposed to a single unbraced statement after `if (...)` / `else` / `for (...)` / `while (...)`)
    let stmtStartIdx = method.bodyOpenIdx + 1;
    let isBlockDirectStmt = true;
    let pendingForScopeVars: string[] | null = null;
    let pendingLoopHeaderLine: number | null = null;

    let i = method.bodyOpenIdx + 1;
    while (i < method.bodyCloseIdx) {
      const t = codeTokens[i];

      // Handle `for (...)`, `while (...)`, `if (...)`, `switch (...)`, `catch (...)`
      if (t.kind === "ident" && CONTROL_BEFORE_PAREN.has(t.text)) {
        const nextTok = codeTokens[i + 1];
        if (nextTok && nextTok.kind === "punct" && nextTok.text === "(") {
          const closeParen = findMatchingDelim(codeTokens, i + 1, "(", ")");
          if (closeParen > i + 1 && closeParen < method.bodyCloseIdx) {
            if (t.text === "for") {
              const headerTokens = codeTokens.slice(i + 2, closeParen);
              const semiIdx = headerTokens.findIndex((ht) => ht.kind === "punct" && ht.text === ";");
              const initTokens = semiIdx >= 0 ? headerTokens.slice(0, semiIdx) : headerTokens;
              pendingForScopeVars = extractInitializedVars(initTokens, true);
              pendingLoopHeaderLine = t.line;
            } else if (t.text === "while") {
              pendingForScopeVars = [];
              pendingLoopHeaderLine = t.line;
            } else {
              pendingForScopeVars = null;
              pendingLoopHeaderLine = null;
            }

            // Advance right past `)`
            i = closeParen + 1;
            const afterParen = codeTokens[i];
            if (afterParen && afterParen.kind === "punct" && afterParen.text === "{") {
              // Braced block — handled on next iteration at `{`
              stmtStartIdx = i;
              isBlockDirectStmt = true;
            } else {
              // Single unbraced statement (e.g., `if (x) return y;`) — do NOT inject into it
              pendingForScopeVars = null;
              pendingLoopHeaderLine = null;
              stmtStartIdx = i;
              isBlockDirectStmt = false;
            }
            continue;
          }
        }
      }

      if (t.kind === "ident" && (t.text === "else" || t.text === "do" || t.text === "try" || t.text === "finally")) {
        const afterKw = codeTokens[i + 1];
        if (afterKw && afterKw.kind === "punct" && afterKw.text === "{") {
          i++;
          stmtStartIdx = i;
          isBlockDirectStmt = true;
          continue;
        }
        if (t.text === "else" && afterKw && afterKw.kind === "ident" && afterKw.text === "if") {
          i++;
          stmtStartIdx = i;
          isBlockDirectStmt = true;
          continue;
        }
        // Unbraced `else stmt;`
        i++;
        stmtStartIdx = i;
        isBlockDirectStmt = false;
        continue;
      }

      // Opening brace `{` inside method
      if (t.kind === "punct" && t.text === "{") {
        // Check if this `{` is an array initializer (`= {1, 2}` or `new int[]{1, 2}`)
        const prev = codeTokens[i - 1];
        const isArrayInit =
          prev &&
          prev.kind === "punct" &&
          (prev.text === "=" || prev.text === "]" || prev.text === "," || prev.text === "(");

        if (isArrayInit) {
          const closeInit = findMatchingDelim(codeTokens, i, "{", "}");
          if (closeInit > i) {
            i = closeInit + 1;
            continue;
          }
        }

        const newScope = new Set<string>(pendingForScopeVars ?? []);
        scopeStack.push(newScope);
        if (pendingLoopHeaderLine !== null) {
          addInsert(t.end, ` ${buildStepCall(pendingLoopHeaderLine, method.name, collectVars())} `);
        }
        pendingForScopeVars = null;
        pendingLoopHeaderLine = null;
        i++;
        stmtStartIdx = i;
        isBlockDirectStmt = true;
        continue;
      }

      // Closing brace `}` inside method
      if (t.kind === "punct" && t.text === "}") {
        if (scopeStack.length > 1) {
          scopeStack.pop();
        }
        pendingForScopeVars = null;
        pendingLoopHeaderLine = null;
        i++;
        stmtStartIdx = i;
        isBlockDirectStmt = true;
        continue;
      }

      // Skip parenthesized expressions (e.g. lambda/call arguments) without splitting on `;`
      if (t.kind === "punct" && t.text === "(") {
        const closeP = findMatchingDelim(codeTokens, i, "(", ")");
        if (closeP > i) {
          i = closeP + 1;
          continue;
        }
      }

      // Statement terminator `;`
      if (t.kind === "punct" && t.text === ";") {
        const stmtSlice = codeTokens.slice(stmtStartIdx, i + 1);
        const firstTok = stmtSlice[0];

        if (isBlockDirectStmt && firstTok) {
          const isCaseLabel =
            firstTok.kind === "ident" && (firstTok.text === "case" || firstTok.text === "default");
          const isTerminal =
            firstTok.kind === "ident" && TERMINAL_STMT_KEYWORDS.has(firstTok.text);

          if (!isCaseLabel) {
            if (isTerminal) {
              // For `return ...;`, emit snapshot right BEFORE `return` (never after, to avoid unreachable code)
              if (firstTok.text === "return") {
                addInsert(
                  firstTok.start,
                  `${buildStepCall(firstTok.line, method.name, collectVars())} `
                );
              }
            } else {
              // Check for newly initialized local variables in this declaration
              const newVars = extractInitializedVars(stmtSlice, false);
              const topScope = scopeStack[scopeStack.length - 1];
              for (const v of newVars) {
                topScope.add(v);
              }
              addInsert(t.end, ` ${buildStepCall(firstTok.line, method.name, collectVars())} `);
            }
          }
        }

        i++;
        stmtStartIdx = i;
        isBlockDirectStmt = true;
        continue;
      }

      i++;
    }
  }

  // Reconstruct instrumented source by applying insertions in descending offset order
  const offsets = Array.from(insertions.keys()).sort((a, b) => b - a);
  let instrumented = sourceCode;
  for (const offset of offsets) {
    const chunk = insertions.get(offset)!.join("");
    instrumented = instrumented.slice(0, offset) + chunk + instrumented.slice(offset);
  }

  return `${instrumented}\n\n${JAVA_TRACE_RUNTIME_CLASS}\n`;
}

/**
 * Extracts `__SPURA_TRACE_JSON_START__...__SPURA_TRACE_JSON_END__` from Java stdout
 * and returns the clean user stdout + parsed `TraceResult`.
 */
export function extractJavaTraceFromStdout(
  rawStdout: string,
  error: { message: string; line?: number } | null,
  runtimeMs?: number
): TraceResult {
  const startIdx = rawStdout.indexOf(JAVA_TRACE_START_MARKER);
  const endIdx = rawStdout.indexOf(JAVA_TRACE_END_MARKER);

  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return {
      steps: [],
      stdout: rawStdout,
      error,
      truncated: false,
      runtimeMs,
    };
  }

  const cleanStdout = (
    rawStdout.slice(0, startIdx) + rawStdout.slice(endIdx + JAVA_TRACE_END_MARKER.length)
  ).replace(/\n$/, "");
  const jsonPayload = rawStdout.slice(startIdx + JAVA_TRACE_START_MARKER.length, endIdx).trim();

  try {
    const parsed = JSON.parse(jsonPayload) as {
      steps?: TraceResult["steps"];
      truncated?: boolean;
    };
    return {
      steps: Array.isArray(parsed.steps) ? parsed.steps : [],
      stdout: cleanStdout,
      error,
      truncated: Boolean(parsed.truncated),
      runtimeMs,
    };
  } catch {
    return {
      steps: [],
      stdout: cleanStdout,
      error,
      truncated: false,
      runtimeMs,
    };
  }
}

const JAVA_TRACE_RUNTIME_CLASS = `final class __SpuraTrace {
  private static final int MAX_STEPS = 250;
  private static final int MAX_ITEMS = 40;
  private static final java.util.List<String> STEPS = new java.util.ArrayList<>();
  private static boolean TRUNCATED = false;

  public static void step(int line, String fn, Object... kv) {
    if (STEPS.size() >= MAX_STEPS) {
      TRUNCATED = true;
      return;
    }
    try {
      java.util.IdentityHashMap<Object, String> seen = new java.util.IdentityHashMap<>();
      java.util.LinkedHashMap<String, String> heap = new java.util.LinkedHashMap<>();
      int[] nextId = new int[]{1};

      StringBuilder varsJson = new StringBuilder("[");
      if (kv != null) {
        int written = 0;
        for (int i = 0; i + 1 < kv.length; i += 2) {
          String k = String.valueOf(kv[i]);
          Object v = kv[i + 1];
          if (written > 0) varsJson.append(",");
          varsJson.append("[").append(jsonStr(k)).append(",").append(encodeVal(v, seen, heap, nextId, 0)).append("]");
          written++;
        }
      }
      varsJson.append("]");

      StringBuilder heapJson = new StringBuilder("{");
      int hCount = 0;
      for (java.util.Map.Entry<String, String> e : heap.entrySet()) {
        if (hCount > 0) heapJson.append(",");
        heapJson.append(jsonStr(e.getKey())).append(":").append(e.getValue());
        hCount++;
      }
      heapJson.append("}");

      String frame = "{\\"name\\":" + jsonStr(fn) + ",\\"line\\":" + line + ",\\"vars\\":" + varsJson + "}";
      String stepJson = "{\\"line\\":" + line + ",\\"event\\":\\"line\\",\\"stack\\":[" + frame + "],\\"heap\\":" + heapJson + ",\\"stdout\\":\\"\\"}";
      STEPS.add(stepJson);
    } catch (Throwable ignored) {
    }
  }

  private static String encodeVal(
      Object v,
      java.util.IdentityHashMap<Object, String> seen,
      java.util.LinkedHashMap<String, String> heap,
      int[] nextId,
      int depth
  ) {
    if (v == null) {
      return "{\\"t\\":\\"p\\",\\"r\\":\\"null\\",\\"k\\":\\"None\\"}";
    }
    if (v instanceof Boolean) {
      return "{\\"t\\":\\"p\\",\\"r\\":" + jsonStr(v.toString()) + ",\\"k\\":\\"bool\\"}";
    }
    if (v instanceof Integer || v instanceof Long || v instanceof Short || v instanceof Byte) {
      return "{\\"t\\":\\"p\\",\\"r\\":" + jsonStr(v.toString()) + ",\\"k\\":\\"int\\",\\"n\\":" + v + "}";
    }
    if (v instanceof Double || v instanceof Float) {
      double d = ((Number) v).doubleValue();
      if (Double.isNaN(d) || Double.isInfinite(d)) {
        return "{\\"t\\":\\"p\\",\\"r\\":" + jsonStr(v.toString()) + ",\\"k\\":\\"float\\"}";
      }
      return "{\\"t\\":\\"p\\",\\"r\\":" + jsonStr(v.toString()) + ",\\"k\\":\\"float\\",\\"n\\":" + d + "}";
    }
    if (v instanceof Character) {
      return "{\\"t\\":\\"p\\",\\"r\\":" + jsonStr("'" + v + "'") + ",\\"k\\":\\"str\\"}";
    }
    if (v instanceof CharSequence) {
      String s = v.toString();
      if (s.length() > 60) s = s.substring(0, 60) + "...";
      return "{\\"t\\":\\"p\\",\\"r\\":" + jsonStr("\\"" + s + "\\"") + ",\\"k\\":\\"str\\"}";
    }
    if (depth > 8) {
      return "{\\"t\\":\\"p\\",\\"r\\":" + jsonStr(v.getClass().getSimpleName()) + ",\\"k\\":\\"str\\"}";
    }

    String existing = seen.get(v);
    if (existing != null) {
      return "{\\"t\\":\\"r\\",\\"id\\":" + jsonStr(existing) + "}";
    }

    String id = "h" + (nextId[0]++);
    seen.put(v, id);
    heap.put(id, "null");

    Class<?> cls = v.getClass();
    if (cls.isArray()) {
      int len = java.lang.reflect.Array.getLength(v);
      int cap = Math.min(len, MAX_ITEMS);
      StringBuilder items = new StringBuilder("[");
      for (int i = 0; i < cap; i++) {
        if (i > 0) items.append(",");
        items.append(encodeVal(java.lang.reflect.Array.get(v, i), seen, heap, nextId, depth + 1));
      }
      items.append("]");
      heap.put(id, "{\\"kind\\":\\"list\\",\\"items\\":" + items + ",\\"len\\":" + len + "}");
      return "{\\"t\\":\\"r\\",\\"id\\":" + jsonStr(id) + "}";
    }

    if (v instanceof java.util.Map<?, ?>) {
      java.util.Map<?, ?> map = (java.util.Map<?, ?>) v;
      StringBuilder entries = new StringBuilder("[");
      int count = 0;
      for (java.util.Map.Entry<?, ?> e : map.entrySet()) {
        if (count >= MAX_ITEMS) break;
        if (count > 0) entries.append(",");
        entries.append("[")
          .append(encodeVal(e.getKey(), seen, heap, nextId, depth + 1))
          .append(",")
          .append(encodeVal(e.getValue(), seen, heap, nextId, depth + 1))
          .append("]");
        count++;
      }
      entries.append("]");
      heap.put(id, "{\\"kind\\":\\"dict\\",\\"entries\\":" + entries + ",\\"len\\":" + map.size() + "}");
      return "{\\"t\\":\\"r\\",\\"id\\":" + jsonStr(id) + "}";
    }

    if (v instanceof java.util.Collection<?>) {
      java.util.Collection<?> col = (java.util.Collection<?>) v;
      String kind = (v instanceof java.util.Set<?>)
        ? "set"
        : (v instanceof java.util.Deque<?> || v instanceof java.util.Queue<?>)
          ? "deque"
          : "list";
      StringBuilder items = new StringBuilder("[");
      int count = 0;
      for (Object elem : col) {
        if (count >= MAX_ITEMS) break;
        if (count > 0) items.append(",");
        items.append(encodeVal(elem, seen, heap, nextId, depth + 1));
        count++;
      }
      items.append("]");
      heap.put(id, "{\\"kind\\":" + jsonStr(kind) + ",\\"items\\":" + items + ",\\"len\\":" + col.size() + "}");
      return "{\\"t\\":\\"r\\",\\"id\\":" + jsonStr(id) + "}";
    }

    // Custom objects (e.g., ListNode, TreeNode, Node)
    StringBuilder fields = new StringBuilder("[");
    int fCount = 0;
    for (java.lang.reflect.Field f : cls.getDeclaredFields()) {
      int mod = f.getModifiers();
      if (java.lang.reflect.Modifier.isStatic(mod)) continue;
      String fname = f.getName();
      if (fname.startsWith("this$")) continue;
      try {
        f.setAccessible(true);
        Object fval = f.get(v);
        if (fCount > 0) fields.append(",");
        fields.append("[").append(jsonStr(fname)).append(",").append(encodeVal(fval, seen, heap, nextId, depth + 1)).append("]");
        fCount++;
      } catch (Throwable ignored) {
      }
    }
    fields.append("]");
    String simpleName = cls.getSimpleName().isEmpty() ? "Object" : cls.getSimpleName();
    heap.put(id, "{\\"kind\\":\\"object\\",\\"cls\\":" + jsonStr(simpleName) + ",\\"fields\\":" + fields + "}");
    return "{\\"t\\":\\"r\\",\\"id\\":" + jsonStr(id) + "}";
  }

  private static String jsonStr(String s) {
    if (s == null) return "null";
    StringBuilder sb = new StringBuilder("\\"");
    for (int i = 0; i < s.length(); i++) {
      char c = s.charAt(i);
      if (c == '\\\\') sb.append("\\\\\\\\");
      else if (c == '"') sb.append("\\\\\\"");
      else if (c == '\\n') sb.append("\\\\n");
      else if (c == '\\r') sb.append("\\\\r");
      else if (c == '\\t') sb.append("\\\\t");
      else if (c < 0x20) sb.append(String.format("\\\\u%04x", (int) c));
      else sb.append(c);
    }
    sb.append("\\"");
    return sb.toString();
  }

  public static void dump() {
    StringBuilder out = new StringBuilder();
    out.append("\\n${JAVA_TRACE_START_MARKER}{\\"steps\\":[");
    for (int i = 0; i < STEPS.size(); i++) {
      if (i > 0) out.append(",");
      out.append(STEPS.get(i));
    }
    out.append("],\\"truncated\\":").append(TRUNCATED).append("}${JAVA_TRACE_END_MARKER}");
    System.out.print(out.toString());
    System.out.flush();
  }
}`;
