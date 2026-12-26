export type StarterLanguage = "python" | "cpp" | "java" | "javascript";

export type InputShape =
  | "arr_and_target"
  | "two_arrays"
  | "two_ints"
  | "str_and_int"
  | "two_strings"
  | "arr_only"
  | "single_int"
  | "single_str"
  | "matrix"
  | "lines";

export type ReturnKind = "int" | "float" | "bool" | "str" | "int_list" | "int_matrix";

export type ParamSpec = {
  name: string;
  kind: "int_list" | "int" | "str" | "int_matrix" | "str_list";
};

function isIntLine(line: string): boolean {
  const cleaned = line.replace(/[\[\],]/g, " ").trim();
  if (!cleaned) return false;
  return cleaned.split(/\s+/).every((tok) => /^-?\d+$/.test(tok));
}

function intTokens(line: string): number[] {
  const cleaned = line.replace(/[\[\],]/g, " ").trim();
  if (!cleaned) return [];
  return cleaned
    .split(/\s+/)
    .map((t) => Number(t))
    .filter((n) => Number.isFinite(n));
}

function intCount(line: string): number {
  const cleaned = line.replace(/[\[\],]/g, " ").trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function isArrayLine(line: string): boolean {
  return isIntLine(line) && (line.includes("[") || intCount(line) >= 2);
}

export function inferInputShape(sampleStdin?: string | null): InputShape {
  const raw = (sampleStdin ?? "").trim();
  if (!raw) return "arr_only";
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return "arr_only";

  if (lines.length === 1) {
    if (/^\[\s*\[/.test(lines[0])) return "matrix";
    if (isArrayLine(lines[0])) return "arr_only";
    if (isIntLine(lines[0])) return "single_int";
    return "single_str";
  }

  if (lines.length === 2) {
    if (isArrayLine(lines[0]) && isIntLine(lines[1]) && !lines[1].includes("[") && intCount(lines[1]) === 1) {
      return "arr_and_target";
    }
    if (isArrayLine(lines[0]) && isArrayLine(lines[1])) {
      return "two_arrays";
    }
    if (isIntLine(lines[0]) && intCount(lines[0]) === 1 && isIntLine(lines[1]) && intCount(lines[1]) === 1) {
      return "two_ints";
    }
    if (!isIntLine(lines[0]) && isIntLine(lines[1]) && intCount(lines[1]) === 1) {
      return "str_and_int";
    }
    if (!isIntLine(lines[0]) && !isIntLine(lines[1])) {
      return "two_strings";
    }
  }

  if (
    lines.length >= 2 &&
    lines.every((l) => isIntLine(l) && intCount(l) >= 2 && intCount(l) === intCount(lines[0]))
  ) {
    return "matrix";
  }

  return "lines";
}

export function inferReturnKind(title: string, sampleExpected?: string | null): ReturnKind {
  const exp = (sampleExpected ?? "").trim();
  if (exp) {
    if (/^(true|false)$/i.test(exp)) return "bool";
    if (/^\[\s*\[/.test(exp)) return "int_matrix";
    const expLines = exp.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (expLines.length >= 2 && expLines.every((l) => isIntLine(l) && intCount(l) >= 2)) {
      return "int_matrix";
    }
    if (expLines.length === 1) {
      if (isArrayLine(expLines[0])) return "int_list";
      if (/^-?\d+$/.test(expLines[0])) return "int";
      if (/^-?\d+\.\d+$/.test(expLines[0])) return "float";
    }
    return "str";
  }

  const lower = title.toLowerCase();
  if (/\b(valid|contains|is |palindrome|cycle|same|symmetric|anagram|can |search matrix)\b/.test(lower)) {
    return "bool";
  }
  if (/\b(two sum|three sum|3sum|subsets|permutations|merge intervals|top k|product of array|sliding window maximum|inorder|preorder|postorder|level order)\b/.test(lower)) {
    return "int_list";
  }
  return "int";
}

const RESERVED_METHOD_WORDS = new Set([
  "def", "class", "return", "void", "int", "float", "double", "bool", "boolean",
  "char", "string", "for", "while", "if", "else", "switch", "case", "default",
  "public", "private", "static", "final", "const", "let", "var", "function", "new",
  "delete", "try", "catch", "import", "from", "in", "is", "not", "and", "or",
]);

export function inferLeetCodeMethodName(title: string): string {
  const stripped = (title || "solve")
    .replace(/^\s*\d+\s*[.):-]\s*/, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-zA-Z0-9\s]+/g, " ")
    .trim();

  const words = stripped.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "solve";

  const STOP = new Set(["of", "the", "a", "an", "in", "to", "with", "and", "or", "by", "from", "on", "at", "for", "ii", "iii", "iv"]);
  let filtered = words.filter((w, idx) => idx === 0 || !STOP.has(w.toLowerCase()));
  if (filtered.length > 4) filtered = filtered.slice(0, 4);

  const camel = filtered
    .map((w, idx) => {
      const low = w.toLowerCase();
      return idx === 0 ? low : low.charAt(0).toUpperCase() + low.slice(1);
    })
    .join("");

  if (!camel || /^\d/.test(camel) || RESERVED_METHOD_WORDS.has(camel)) {
    return `solve${camel.charAt(0).toUpperCase()}${camel.slice(1)}`;
  }
  return camel;
}

export function getLeetCodeParamSpecs(sampleStdin?: string | null): ParamSpec[] {
  const shape = inferInputShape(sampleStdin);
  switch (shape) {
    case "arr_and_target":
      return [
        { name: "nums", kind: "int_list" },
        { name: "target", kind: "int" },
      ];
    case "two_arrays":
      return [
        { name: "nums1", kind: "int_list" },
        { name: "nums2", kind: "int_list" },
      ];
    case "two_ints":
      return [
        { name: "m", kind: "int" },
        { name: "n", kind: "int" },
      ];
    case "str_and_int":
      return [
        { name: "s", kind: "str" },
        { name: "k", kind: "int" },
      ];
    case "two_strings":
      return [
        { name: "s", kind: "str" },
        { name: "t", kind: "str" },
      ];
    case "arr_only":
      return [{ name: "nums", kind: "int_list" }];
    case "single_int":
      return [{ name: "n", kind: "int" }];
    case "single_str":
      return [{ name: "s", kind: "str" }];
    case "matrix":
      return [{ name: "grid", kind: "int_matrix" }];
    case "lines":
    default:
      return [{ name: "lines", kind: "str_list" }];
  }
}

function formatLineForParamDisplay(rawLine: string, kind: ParamSpec["kind"]): string {
  const trimmed = (rawLine ?? "").trim();
  if (!trimmed) return kind === "int_list" ? "[]" : "";
  if (kind === "int_list") {
    if (trimmed.startsWith("[")) return trimmed;
    const nums = intTokens(trimmed);
    return `[${nums.join(", ")}]`;
  }
  return trimmed;
}

function normalizeParamDisplayToStdinLine(displayVal: string, kind: ParamSpec["kind"], preferBrackets: boolean): string {
  const trimmed = (displayVal ?? "").trim();
  if (kind === "int_list") {
    const nums = intTokens(trimmed);
    return preferBrackets ? `[${nums.join(",")}]` : nums.join(" ");
  }
  if (kind === "str") {
    if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
      return trimmed.slice(1, -1);
    }
  }
  return trimmed;
}

export function splitStdinToParamFields(
  stdin: string,
  specs: ParamSpec[]
): Array<{ name: string; value: string; multiline: boolean }> {
  const lines = (stdin ?? "").split(/\r?\n/);
  if (specs.length === 1) {
    const sp = specs[0];
    if (sp.kind === "int_matrix" || sp.kind === "str_list") {
      return [{ name: sp.name, value: stdin ?? "", multiline: true }];
    }
    const single = lines.map((l) => l.trim()).filter(Boolean)[0] ?? "";
    return [{ name: sp.name, value: formatLineForParamDisplay(single, sp.kind), multiline: false }];
  }

  const nonEmpty = lines.map((l) => l.trim()).filter(Boolean);
  return specs.map((sp, idx) => ({
    name: sp.name,
    value: formatLineForParamDisplay(nonEmpty[idx] ?? "", sp.kind),
    multiline: false,
  }));
}

export function joinParamFieldsToStdin(
  values: string[],
  specs: ParamSpec[],
  referenceStdin?: string
): string {
  const preferBrackets = Boolean(referenceStdin && referenceStdin.includes("["));
  if (specs.length === 1 && (specs[0].kind === "int_matrix" || specs[0].kind === "str_list")) {
    return values[0] ?? "";
  }
  return specs
    .map((sp, idx) => normalizeParamDisplayToStdinLine(values[idx] ?? "", sp.kind, preferBrackets))
    .join("\n");
}

function pyReturnType(ret: ReturnKind): string {
  switch (ret) {
    case "bool": return "bool";
    case "float": return "float";
    case "str": return "str";
    case "int_list": return "List[int]";
    case "int_matrix": return "List[List[int]]";
    case "int":
    default:
      return "int";
  }
}

function cppReturnType(ret: ReturnKind): string {
  switch (ret) {
    case "bool": return "bool";
    case "float": return "double";
    case "str": return "string";
    case "int_list": return "vector<int>";
    case "int_matrix": return "vector<vector<int>>";
    case "int":
    default:
      return "int";
  }
}

function javaReturnType(ret: ReturnKind): string {
  switch (ret) {
    case "bool": return "boolean";
    case "float": return "double";
    case "str": return "String";
    case "int_list": return "int[]";
    case "int_matrix": return "int[][]";
    case "int":
    default:
      return "int";
  }
}

function javaDefaultReturn(ret: ReturnKind): string {
  switch (ret) {
    case "bool": return "false";
    case "float": return "0.0";
    case "str": return "\"\"";
    case "int_list": return "new int[0]";
    case "int_matrix": return "new int[0][0]";
    case "int":
    default:
      return "0";
  }
}

function cppDefaultReturn(ret: ReturnKind): string {
  switch (ret) {
    case "bool": return "false";
    case "float": return "0.0";
    case "str": return "\"\"";
    case "int_list": return "{}";
    case "int_matrix": return "{}";
    case "int":
    default:
      return "0";
  }
}

function buildPythonLeetCodeStarter(method: string, specs: ParamSpec[], ret: ReturnKind): string {
  const pyType = (k: ParamSpec["kind"]) =>
    k === "int_list"
      ? "List[int]"
      : k === "int"
      ? "int"
      : k === "int_matrix"
      ? "List[List[int]]"
      : k === "str_list"
      ? "List[str]"
      : "str";
  const params = ["self", ...specs.map((s) => `${s.name}: ${pyType(s.kind)}`)].join(", ");
  return (
    `class Solution:\n` +
    `    def ${method}(${params}) -> ${pyReturnType(ret)}:\n` +
    `        pass\n`
  );
}

function buildCppLeetCodeStarter(method: string, specs: ParamSpec[], ret: ReturnKind): string {
  const cppType = (k: ParamSpec["kind"]) =>
    k === "int_list"
      ? "vector<int>&"
      : k === "int"
      ? "int"
      : k === "int_matrix"
      ? "vector<vector<int>>&"
      : k === "str_list"
      ? "vector<string>&"
      : "string";
  const params = specs.map((s) => `${cppType(s.kind)} ${s.name}`).join(", ");
  return (
    `class Solution {\n` +
    `public:\n` +
    `    ${cppReturnType(ret)} ${method}(${params}) {\n` +
    `        return ${cppDefaultReturn(ret)};\n` +
    `    }\n` +
    `};\n`
  );
}

function buildJavaLeetCodeStarter(method: string, specs: ParamSpec[], ret: ReturnKind): string {
  const javaType = (k: ParamSpec["kind"]) =>
    k === "int_list"
      ? "int[]"
      : k === "int"
      ? "int"
      : k === "int_matrix"
      ? "int[][]"
      : k === "str_list"
      ? "List<String>"
      : "String";

  const params = specs.map((s) => `${javaType(s.kind)} ${s.name}`).join(", ");
  const retType = javaReturnType(ret);
  const bodyReturn = `        // Write your solution here\n        return ${javaDefaultReturn(ret)};\n`;

  const needsParseInts = specs.some((s) => s.kind === "int_list" || s.kind === "int_matrix");
  const needsParseMatrix = specs.some((s) => s.kind === "int_matrix");
  const needsParseStrings = specs.some((s) => s.kind === "str_list");

  const readLines = specs.map((s) => {
    switch (s.kind) {
      case "int_list":
        return `        int[] ${s.name} = parseInts(nextNonEmpty(sc));`;
      case "int":
        return `        int ${s.name} = parseIntVal(nextNonEmpty(sc));`;
      case "int_matrix":
        return `        int[][] ${s.name} = parseMatrix(sc);`;
      case "str_list":
        return `        List<String> ${s.name} = parseStrings(nextNonEmpty(sc));`;
      default:
        return `        String ${s.name} = unquote(nextNonEmpty(sc));`;
    }
  });

  const callArgs = specs.map((s) => s.name).join(", ");
  let callBlock: string;
  if (ret === "int_list") {
    callBlock = `        System.out.println(Arrays.toString(${method}(${callArgs})));\n`;
  } else if (ret === "int_matrix") {
    callBlock = `        System.out.println(Arrays.deepToString(${method}(${callArgs})));\n`;
  } else {
    callBlock = `        System.out.println(${method}(${callArgs}));\n`;
  }

  const helpers: string[] = [];
  if (specs.length > 0) {
    helpers.push(
      `    static String nextNonEmpty(Scanner sc) {\n` +
      `        while (sc.hasNextLine()) {\n` +
      `            String line = sc.nextLine().trim();\n` +
      `            if (!line.isEmpty()) return line;\n` +
      `        }\n` +
      `        return "";\n` +
      `    }`
    );
  }
  if (specs.some((s) => s.kind === "int")) {
    helpers.push(
      `    static int parseIntVal(String s) {\n` +
      `        String clean = s.replaceAll("[^0-9\\\\-]", "").trim();\n` +
      `        return clean.isEmpty() ? 0 : Integer.parseInt(clean);\n` +
      `    }`
    );
  }
  if (needsParseInts) {
    helpers.push(
      `    static int[] parseInts(String s) {\n` +
      `        String clean = s.replaceAll("[\\\\[\\\\],]", " ").trim();\n` +
      `        if (clean.isEmpty()) return new int[0];\n` +
      `        String[] parts = clean.split("\\\\s+");\n` +
      `        int[] arr = new int[parts.length];\n` +
      `        for (int i = 0; i < parts.length; i++) arr[i] = Integer.parseInt(parts[i]);\n` +
      `        return arr;\n` +
      `    }`
    );
  }
  if (needsParseMatrix) {
    helpers.push(
      `    static int[][] parseMatrix(Scanner sc) {\n` +
      `        List<int[]> rows = new ArrayList<>();\n` +
      `        while (sc.hasNextLine()) {\n` +
      `            String line = sc.nextLine().trim();\n` +
      `            if (!line.isEmpty()) rows.add(parseInts(line));\n` +
      `        }\n` +
      `        return rows.toArray(new int[0][]);\n` +
      `    }`
    );
  }
  if (needsParseStrings) {
    helpers.push(
      `    static List<String> parseStrings(String s) {\n` +
      `        String clean = s.replaceAll("[\\\\[\\\\]\\"'\\\\s,]+", " ").trim();\n` +
      `        return clean.isEmpty() ? new ArrayList<>() : Arrays.asList(clean.split("\\\\s+"));\n` +
      `    }`
    );
  }
  if (specs.some((s) => s.kind === "str")) {
    helpers.push(
      `    static String unquote(String s) {\n` +
      `        if (s.length() >= 2 && ((s.startsWith("\\"") && s.endsWith("\\"")) || (s.startsWith("'") && s.endsWith("'")))) {\n` +
      `            return s.substring(1, s.length() - 1);\n` +
      `        }\n` +
      `        return s;\n` +
      `    }`
    );
  }

  return (
    `import java.util.*;\n\n` +
    `public class Main {\n` +
    `    public static ${retType} ${method}(${params}) {\n` +
    bodyReturn +
    `    }\n\n` +
    `    public static void main(String[] args) {\n` +
    (specs.length > 0 ? `        Scanner sc = new Scanner(System.in);\n` : "") +
    (readLines.length > 0 ? `${readLines.join("\n")}\n` : "") +
    callBlock +
    `    }\n` +
    (helpers.length > 0 ? `\n${helpers.join("\n\n")}\n` : "") +
    `}\n`
  );
}

export function buildSmartStarterTemplate(
  title: string,
  lang: StarterLanguage,
  sampleStdin?: string | null,
  sampleExpected?: string | null
): string {
  const method = inferLeetCodeMethodName(title);
  const specs = getLeetCodeParamSpecs(sampleStdin);
  const ret = inferReturnKind(title, sampleExpected);

  switch (lang) {
    case "python":
      return buildPythonLeetCodeStarter(method, specs, ret);
    case "cpp":
      return buildCppLeetCodeStarter(method, specs, ret);
    case "java":
      return buildJavaLeetCodeStarter(method, specs, ret);
    default:
      return buildPythonLeetCodeStarter(method, specs, ret);
  }
}

/**
 * Wraps a LeetCode-style `class Solution` submission with a hidden stdin/stdout
 * driver so it executes natively in Pyodide, C++20, Java 21, and the Docker Judge.
 * If the user wrote their own main/driver, returns their source untouched.
 */
export function wrapWithLeetCodeDriver(
  sourceCode: string,
  lang: StarterLanguage | string,
  options: {
    title?: string;
    sampleStdin?: string | null;
    sampleExpected?: string | null;
    forBackendJudge?: boolean;
  } = {}
): string {
  const code = sourceCode ?? "";
  if (!/\bclass\s+Solution\b/.test(code)) {
    return code;
  }

  const shape = inferInputShape(options.sampleStdin);
  const exp = (options.sampleExpected ?? "").trim();
  const bracketArrays = exp ? exp.startsWith("[") : false;
  const capitalBools = /^(True|False)$/.test(exp);

  if (lang === "python" || lang === "py") {
    if (/\bif\s+__name__\s*==/.test(code)) return code;

    const prelude = options.forBackendJudge
      ? `from typing import *\nimport sys, math, collections, heapq, bisect, itertools, functools\n\n`
      : "";

    const driver = `
# --- Input Driver (parses Testcase stdin automatically) ---
if __name__ == "__main__":
    import sys as _sys, json as _json, inspect as _inspect
    _raw = _sys.stdin.read()
    _lines = [l.strip() for l in _raw.splitlines() if l.strip()]
    def _parse_ints(s):
        return [int(x) for x in s.replace("[", " ").replace("]", " ").replace(",", " ").split()] if s else []
    def _parse_matrix(raw_text, ls):
        t = raw_text.strip()
        if t.startswith("[["):
            try:
                return _json.loads(t)
            except Exception:
                pass
        return [_parse_ints(row) for row in ls]
    _shape = ${JSON.stringify(shape)}
    if _shape == "arr_and_target":
        _args = [_parse_ints(_lines[0]) if _lines else [], int(_lines[1]) if len(_lines) > 1 else 0]
    elif _shape == "two_arrays":
        _args = [_parse_ints(_lines[0]) if _lines else [], _parse_ints(_lines[1]) if len(_lines) > 1 else []]
    elif _shape == "two_ints":
        _toks = _parse_ints(_raw)
        _args = [_toks[0] if len(_toks) > 0 else 0, _toks[1] if len(_toks) > 1 else 0]
    elif _shape == "str_and_int":
        _args = [_lines[0].strip('"') if _lines else "", int(_lines[1]) if len(_lines) > 1 else 0]
    elif _shape == "two_strings":
        _args = [_lines[0].strip('"') if _lines else "", _lines[1].strip('"') if len(_lines) > 1 else ""]
    elif _shape == "arr_only":
        _args = [_parse_ints(_raw)]
    elif _shape == "single_int":
        _toks = _parse_ints(_raw)
        _args = [_toks[0] if _toks else 0]
    elif _shape == "single_str":
        _args = [_lines[0].strip('"') if _lines else ""]
    elif _shape == "matrix":
        _args = [_parse_matrix(_raw, _lines)]
    else:
        _args = [_lines]

    _sol = Solution()
    _methods = [k for k, v in Solution.__dict__.items() if not k.startswith("_") and callable(v)]
    if _methods:
        _fn = getattr(_sol, _methods[0])
        try:
            _arity = len(_inspect.signature(_fn).parameters)
            _call_args = _args[:_arity] if _arity < len(_args) else _args
        except Exception:
            _call_args = _args
        _res = _fn(*_call_args)
        def _fmt(v):
            if isinstance(v, bool):
                return ("True" if v else "False") if ${capitalBools ? "True" : "False"} else ("true" if v else "false")
            if isinstance(v, (list, tuple)):
                if v and isinstance(v[0], (list, tuple)):
                    if ${bracketArrays ? "True" : "False"}:
                        return "[" + ", ".join("[" + ", ".join(str(_fmt(x)) for x in row) + "]" for row in v) + "]"
                    return "\\n".join(" ".join(str(_fmt(x)) for x in row) for row in v)
                if ${bracketArrays ? "True" : "False"}:
                    return "[" + ", ".join(str(_fmt(x)) for x in v) + "]"
                return " ".join(str(_fmt(x)) for x in v)
            return str(v)
        if _res is not None:
            print(_fmt(_res))
`;
    return prelude + code.trimEnd() + "\n" + driver;
  }

  if (lang === "cpp") {
    if (/\bint\s+main\s*\(/.test(code)) return code;

    const methodMatch = code.match(
      /public\s*:[\s\S]*?(?:[\w:<>,&\s*]+)\s+([a-zA-Z_]\w*)\s*\(/
    );
    const methodName = methodMatch?.[1] || inferLeetCodeMethodName(options.title || "solve");

    let parseAndCall = "";
    switch (shape) {
      case "arr_and_target":
        parseAndCall = `
    vector<int> a0 = _spura_ints(_lines.size() > 0 ? _lines[0] : "");
    int a1 = _lines.size() > 1 ? stoi(_lines[1]) : 0;
    if constexpr (is_void_v<decltype(_sol.${methodName}(a0, a1))>) { _sol.${methodName}(a0, a1); _spura_out(a0); }
    else { _spura_out(_sol.${methodName}(a0, a1)); }`;
        break;
      case "two_arrays":
        parseAndCall = `
    vector<int> a0 = _spura_ints(_lines.size() > 0 ? _lines[0] : "");
    vector<int> a1 = _spura_ints(_lines.size() > 1 ? _lines[1] : "");
    if constexpr (is_void_v<decltype(_sol.${methodName}(a0, a1))>) { _sol.${methodName}(a0, a1); _spura_out(a0); }
    else { _spura_out(_sol.${methodName}(a0, a1)); }`;
        break;
      case "two_ints":
        parseAndCall = `
    vector<int> toks = _spura_ints(_raw);
    int a0 = toks.size() > 0 ? toks[0] : 0;
    int a1 = toks.size() > 1 ? toks[1] : 0;
    _spura_out(_sol.${methodName}(a0, a1));`;
        break;
      case "str_and_int":
        parseAndCall = `
    string a0 = _spura_unquote(_lines.size() > 0 ? _lines[0] : "");
    int a1 = _lines.size() > 1 ? stoi(_lines[1]) : 0;
    _spura_out(_sol.${methodName}(a0, a1));`;
        break;
      case "two_strings":
        parseAndCall = `
    string a0 = _spura_unquote(_lines.size() > 0 ? _lines[0] : "");
    string a1 = _spura_unquote(_lines.size() > 1 ? _lines[1] : "");
    _spura_out(_sol.${methodName}(a0, a1));`;
        break;
      case "arr_only":
        parseAndCall = `
    vector<int> a0 = _spura_ints(_raw);
    if constexpr (is_void_v<decltype(_sol.${methodName}(a0))>) { _sol.${methodName}(a0); _spura_out(a0); }
    else { _spura_out(_sol.${methodName}(a0)); }`;
        break;
      case "single_int":
        parseAndCall = `
    vector<int> toks = _spura_ints(_raw);
    int a0 = toks.size() > 0 ? toks[0] : 0;
    _spura_out(_sol.${methodName}(a0));`;
        break;
      case "single_str":
        parseAndCall = `
    string a0 = _spura_unquote(_lines.size() > 0 ? _lines[0] : "");
    _spura_out(_sol.${methodName}(a0));`;
        break;
      case "matrix":
        parseAndCall = `
    vector<vector<int>> a0;
    for (const auto& r : _lines) a0.push_back(_spura_ints(r));
    if constexpr (is_void_v<decltype(_sol.${methodName}(a0))>) { _sol.${methodName}(a0); _spura_out(a0); }
    else { _spura_out(_sol.${methodName}(a0)); }`;
        break;
      case "lines":
      default:
        parseAndCall = `
    vector<string> a0 = _lines;
    _spura_out(_sol.${methodName}(a0));`;
        break;
    }

    return (
      `#include <bits/stdc++.h>\nusing namespace std;\n\n` +
      code.trimEnd() +
      `\n\nstatic vector<int> _spura_ints(string s) {\n` +
      `    for (char& c : s) if (c == '[' || c == ']' || c == ',') c = ' ';\n` +
      `    istringstream iss(s); vector<int> v; int x; while (iss >> x) v.push_back(x); return v;\n` +
      `}\n` +
      `static string _spura_unquote(string s) {\n` +
      `    if (s.size() >= 2 && ((s.front() == '"' && s.back() == '"') || (s.front() == '\\'' && s.back() == '\\''))) return s.substr(1, s.size() - 2);\n` +
      `    return s;\n` +
      `}\n` +
      `static void _spura_out(bool b) { cout << (b ? "${capitalBools ? "True" : "true"}" : "${capitalBools ? "False" : "false"}") << "\\n"; }\n` +
      `static void _spura_out(int x) { cout << x << "\\n"; }\n` +
      `static void _spura_out(long long x) { cout << x << "\\n"; }\n` +
      `static void _spura_out(size_t x) { cout << x << "\\n"; }\n` +
      `static void _spura_out(double x) { cout << x << "\\n"; }\n` +
      `static void _spura_out(const string& s) { cout << s << "\\n"; }\n` +
      `template <typename T> static void _spura_out(const vector<T>& v) {\n` +
      `    if (${bracketArrays ? "true" : "false"}) {\n` +
      `        cout << "["; for (size_t i = 0; i < v.size(); ++i) { if (i) cout << ", "; cout << v[i]; } cout << "]\\n";\n` +
      `    } else {\n` +
      `        for (size_t i = 0; i < v.size(); ++i) { if (i) cout << " "; cout << v[i]; } cout << "\\n";\n` +
      `    }\n` +
      `}\n` +
      `template <typename T> static void _spura_out(const vector<vector<T>>& m) {\n` +
      `    for (const auto& row : m) _spura_out(row);\n` +
      `}\n` +
      `int main() {\n` +
      `    ios::sync_with_stdio(false); cin.tie(nullptr);\n` +
      `    string _raw((istreambuf_iterator<char>(cin)), istreambuf_iterator<char>());\n` +
      `    vector<string> _lines; { istringstream ls(_raw); string l; while (getline(ls, l)) { while (!l.empty() && isspace((unsigned char)l.back())) l.pop_back(); size_t p = 0; while (p < l.size() && isspace((unsigned char)l[p])) ++p; if (p < l.size()) _lines.push_back(l.substr(p)); } }\n` +
      `    Solution _sol;\n` +
      `${parseAndCall}\n` +
      `    return 0;\n` +
      `}\n`
    );
  }

  if (lang === "java") {
    if (/\bstatic\s+void\s+main\s*\(/.test(code)) return code;
    const cleanedSolution = code.replace(/\bpublic\s+class\s+Solution\b/, "class Solution");
    return (
      `import java.util.*;\nimport java.io.*;\nimport java.lang.reflect.*;\n\n` +
      cleanedSolution.trimEnd() +
      `\n\npublic class Main {\n` +
      `    static int[] parseInts(String s) {\n` +
      `        if (s == null) return new int[0];\n` +
      `        String c = s.replaceAll("[\\\\[\\\\],]", " ").trim();\n` +
      `        if (c.isEmpty()) return new int[0];\n` +
      `        String[] p = c.split("\\\\s+");\n` +
      `        int[] a = new int[p.length];\n` +
      `        for (int i = 0; i < p.length; i++) a[i] = Integer.parseInt(p[i]);\n` +
      `        return a;\n` +
      `    }\n` +
      `    static String unquote(String s) {\n` +
      `        if (s == null) return "";\n` +
      `        String t = s.trim();\n` +
      `        if (t.length() >= 2 && ((t.startsWith("\\"") && t.endsWith("\\"")) || (t.startsWith("'") && t.endsWith("'")))) return t.substring(1, t.length() - 1);\n` +
      `        return t;\n` +
      `    }\n` +
      `    static void printOut(Object r, Object firstArg) {\n` +
      `        Object v = (r != null) ? r : firstArg;\n` +
      `        if (v == null) return;\n` +
      `        boolean brackets = ${bracketArrays ? "true" : "false"};\n` +
      `        if (v instanceof Boolean) {\n` +
      `            boolean b = (Boolean) v;\n` +
      `            System.out.println(b ? "${capitalBools ? "True" : "true"}" : "${capitalBools ? "False" : "false"}");\n` +
      `        } else if (v instanceof int[]) {\n` +
      `            int[] a = (int[]) v;\n` +
      `            StringBuilder sb = new StringBuilder();\n` +
      `            if (brackets) sb.append("[");\n` +
      `            for (int i = 0; i < a.length; i++) { if (i > 0) sb.append(brackets ? ", " : " "); sb.append(a[i]); }\n` +
      `            if (brackets) sb.append("]");\n` +
      `            System.out.println(sb.toString());\n` +
      `        } else if (v instanceof int[][]) {\n` +
      `            for (int[] row : (int[][]) v) printOut(row, null);\n` +
      `        } else if (v instanceof List) {\n` +
      `            List<?> list = (List<?>) v;\n` +
      `            StringBuilder sb = new StringBuilder();\n` +
      `            if (brackets) sb.append("[");\n` +
      `            for (int i = 0; i < list.size(); i++) { if (i > 0) sb.append(brackets ? ", " : " "); sb.append(list.get(i)); }\n` +
      `            if (brackets) sb.append("]");\n` +
      `            System.out.println(sb.toString());\n` +
      `        } else {\n` +
      `            System.out.println(v);\n` +
      `        }\n` +
      `    }\n` +
      `    public static void main(String[] args) throws Exception {\n` +
      `        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));\n` +
      `        StringBuilder rawSb = new StringBuilder();\n` +
      `        List<String> lines = new ArrayList<>();\n` +
      `        String line;\n` +
      `        while ((line = br.readLine()) != null) {\n` +
      `            rawSb.append(line).append("\\n");\n` +
      `            if (!line.trim().isEmpty()) lines.add(line.trim());\n` +
      `        }\n` +
      `        String raw = rawSb.toString();\n` +
      `        Solution sol = new Solution();\n` +
      `        Method target = null;\n` +
      `        for (Method m : Solution.class.getDeclaredMethods()) {\n` +
      `            if (Modifier.isPublic(m.getModifiers())) { target = m; break; }\n` +
      `        }\n` +
      `        if (target == null && Solution.class.getDeclaredMethods().length > 0) {\n` +
      `            target = Solution.class.getDeclaredMethods()[0];\n` +
      `            target.setAccessible(true);\n` +
      `        }\n` +
      `        if (target == null) return;\n` +
      `        Class<?>[] pts = target.getParameterTypes();\n` +
      `        Object[] callArgs = new Object[pts.length];\n` +
      `        int lineIdx = 0;\n` +
      `        int[] allInts = null;\n` +
      `        int intCursor = 0;\n` +
      `        for (int i = 0; i < pts.length; i++) {\n` +
      `            Class<?> pt = pts[i];\n` +
      `            String cur = lineIdx < lines.size() ? lines.get(lineIdx) : "";\n` +
      `            if (pt == int[].class) {\n` +
      `                callArgs[i] = parseInts(pts.length == 1 ? raw : cur);\n` +
      `                lineIdx++;\n` +
      `            } else if (pt == int.class || pt == Integer.class) {\n` +
      `                if (!cur.isEmpty() && parseInts(cur).length == 1) { callArgs[i] = parseInts(cur)[0]; lineIdx++; }\n` +
      `                else { if (allInts == null) allInts = parseInts(raw); callArgs[i] = intCursor < allInts.length ? allInts[intCursor++] : 0; }\n` +
      `            } else if (pt == long.class || pt == Long.class) {\n` +
      `                callArgs[i] = cur.isEmpty() ? 0L : Long.parseLong(cur.replaceAll("[^0-9-]", ""));\n` +
      `                lineIdx++;\n` +
      `            } else if (pt == String.class) {\n` +
      `                callArgs[i] = unquote(cur);\n` +
      `                lineIdx++;\n` +
      `            } else if (pt == int[][].class) {\n` +
      `                int[][] mat = new int[lines.size()][];\n` +
      `                for (int r = 0; r < lines.size(); r++) mat[r] = parseInts(lines.get(r));\n` +
      `                callArgs[i] = mat;\n` +
      `            } else if (List.class.isAssignableFrom(pt)) {\n` +
      `                callArgs[i] = lines;\n` +
      `            }\n` +
      `        }\n` +
      `        Object res = target.invoke(sol, callArgs);\n` +
      `        if (target.getReturnType() == void.class) printOut(null, callArgs.length > 0 ? callArgs[0] : null);\n` +
      `        else printOut(res, null);\n` +
      `    }\n` +
      `}\n`
    );
  }

  return code;
}

/**
 * Parses human-readable example input (e.g. `nums = [3, 2, 4], target = 6`)
 * into raw stdin lines matching `referenceStdin` format.
 */
export function parseExampleInputToStdin(exampleInput: string, referenceStdin?: string | null): string | null {
  const raw = (exampleInput ?? "").trim();
  if (!raw) return null;
  if (!raw.includes("=")) return raw;

  const specs = getLeetCodeParamSpecs(referenceStdin);
  const parts = raw
    .split(/\s*,\s*(?=[a-zA-Z_]\w*\s*=)/)
    .map((segment) => segment.replace(/^[a-zA-Z_]\w*\s*=\s*/, "").trim());

  if (parts.length === 0) return null;
  return joinParamFieldsToStdin(parts, specs, referenceStdin ?? undefined);
}

/**
 * Guarantees at least 3 distinct testcases (`Case 1`, `Case 2`, `Case 3`) for any problem,
 * combining DB samples, parsed problem examples, and shape-aware boundary variations.
 */
export function buildMinimumThreeTestCases(options: {
  dbSamples?: Array<{ stdin: string; expected: string }>;
  defaultStdin?: string;
  examples?: Array<{ input: string; output: string }>;
}): Array<{ id: string; label: string; stdin: string; expected?: string; isCustom: boolean }> {
  const out: Array<{ stdin: string; expected?: string; isCustom: boolean }> = [];
  const seen = new Set<string>();
  const addCase = (stdinVal: string, expectedVal?: string, isCustom = false) => {
    const clean = (stdinVal ?? "").trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push({ stdin: clean, expected: expectedVal, isCustom });
  };

  if (options.dbSamples && options.dbSamples.length > 0) {
    for (const s of options.dbSamples) {
      addCase(s.stdin, s.expected, false);
    }
  }

  const refStdin = out[0]?.stdin || options.defaultStdin || "";
  if (out.length === 0 && options.defaultStdin) {
    addCase(options.defaultStdin, options.examples?.[0]?.output, false);
  }

  if (options.examples && options.examples.length > 0) {
    for (const ex of options.examples) {
      const converted = parseExampleInputToStdin(ex.input, refStdin);
      if (converted) {
        addCase(converted, ex.output, false);
      }
    }
  }

  // Synthesize realistic shape-matched Cases 2 & 3 when fewer than 3 sample cases exist
  const base = out[0]?.stdin || refStdin;
  const shape = inferInputShape(base);
  const preferBrackets = base.includes("[");
  const fmtArr = (nums: number[]) => (preferBrackets ? `[${nums.join(",")}]` : nums.join(" "));

  if (out.length < 3) {
    const lines = base.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    switch (shape) {
      case "arr_and_target": {
        const arr = intTokens(lines[0] ?? "1 2 3 4");
        const target = intTokens(lines[1] ?? "0")[0] ?? 0;
        const altTarget = arr.length > 0 ? arr[0] : target + 1;
        const missTarget = (arr.length > 0 ? Math.max(...arr) : target) + 7;
        addCase(`${fmtArr(arr.length > 0 ? arr : [1, 3, 5, 7])}\n${altTarget}`, undefined, true);
        addCase(`${fmtArr(arr.length >= 2 ? arr.slice(0, Math.max(2, Math.ceil(arr.length / 2))) : [2, 5])}\n${missTarget}`, undefined, true);
        addCase(`${fmtArr([5])}\n5`, undefined, true);
        break;
      }
      case "two_arrays": {
        const a1 = intTokens(lines[0] ?? "1 2 3");
        const a2 = intTokens(lines[1] ?? "2 4 6");
        addCase(`${fmtArr(a1.slice(0, Math.max(1, a1.length - 1)))}\n${fmtArr(a2)}`, undefined, true);
        addCase(`${fmtArr([1])}\n${fmtArr([2])}`, undefined, true);
        break;
      }
      case "two_ints": {
        const toks = intTokens(base);
        const m = toks[0] ?? 3;
        const n = toks[1] ?? 3;
        addCase(`${Math.max(1, m - 1)}\n${n + 1}`, undefined, true);
        addCase(`1\n1`, undefined, true);
        break;
      }
      case "str_and_int": {
        const s = lines[0] || "abcabc";
        const k = intTokens(lines[1] ?? "2")[0] ?? 2;
        addCase(`${s.slice(0, Math.max(1, Math.ceil(s.length / 2)))}\n${Math.max(1, k - 1)}`, undefined, true);
        addCase(`${s[0] || "a"}${s[0] || "a"}${s[1] || "b"}\n1`, undefined, true);
        break;
      }
      case "two_strings": {
        const s = lines[0] || "abc";
        const t = lines[1] || "abc";
        addCase(`${s}\n${t.split("").reverse().join("") || "cba"}`, undefined, true);
        addCase(`${s[0] || "a"}\n${t[0] || "b"}`, undefined, true);
        break;
      }
      case "arr_only": {
        const arr = intTokens(base);
        const baseArr = arr.length > 0 ? arr : [1, 2, 3, 4];
        addCase(fmtArr([...baseArr].reverse()), undefined, true);
        addCase(fmtArr(baseArr.length >= 2 ? [baseArr[0], baseArr[baseArr.length - 1]] : [0, 1]), undefined, true);
        addCase(fmtArr([baseArr[0] ?? 1]), undefined, true);
        break;
      }
      case "single_int": {
        const n = intTokens(base)[0] ?? 5;
        addCase(String(Math.max(1, n + 2)), undefined, true);
        addCase(String(Math.max(1, n - 1 === n ? 2 : Math.max(1, n - 1))), undefined, true);
        addCase("1", undefined, true);
        break;
      }
      case "single_str": {
        const s = lines[0] || "abc";
        const rev = s.split("").reverse().join("");
        addCase(rev !== s ? rev : `${s}${s[0] || "a"}`, undefined, true);
        addCase(s.length > 2 ? s.slice(0, 2) : `${s}x`, undefined, true);
        addCase(s[0] || "a", undefined, true);
        break;
      }
      case "matrix":
      case "lines":
      default: {
        if (lines.length >= 2) {
          addCase([...lines].reverse().join("\n"), undefined, true);
          addCase(lines.slice(0, Math.max(1, lines.length - 1)).join("\n"), undefined, true);
        }
        addCase(lines[0] || "1", undefined, true);
        addCase("0", undefined, true);
        break;
      }
    }
  }

  return out.map((c, idx) => ({
    id: `case-${idx + 1}`,
    label: `Case ${idx + 1}`,
    stdin: c.stdin,
    expected: c.expected,
    isCustom: c.isCustom,
  }));
}
