export type StarterLanguage = "python" | "cpp" | "java" | "javascript";

type InputShape = "arr_and_target" | "arr_only" | "single_int" | "single_str" | "lines";

function isIntLine(line: string): boolean {
  const cleaned = line.replace(/[\[\],]/g, " ").trim();
  if (!cleaned) return false;
  return cleaned.split(/\s+/).every((tok) => /^-?\d+$/.test(tok));
}

function intCount(line: string): number {
  const cleaned = line.replace(/[\[\],]/g, " ").trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function inferInputShape(sampleStdin?: string | null): InputShape {
  const raw = (sampleStdin ?? "").trim();
  if (!raw) return "lines";
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 2 && isIntLine(lines[0]) && isIntLine(lines[1]) && intCount(lines[1]) === 1) {
    return "arr_and_target";
  }
  if (lines.length === 1) {
    if (isIntLine(lines[0])) {
      return intCount(lines[0]) === 1 ? "single_int" : "arr_only";
    }
    return "single_str";
  }
  return "lines";
}

function buildPythonStarter(title: string, shape: InputShape): string {
  const header = `# ${title}\nimport sys\n\n`;
  switch (shape) {
    case "arr_and_target":
      return (
        header +
        `def solve(arr: list[int], target: int):\n` +
        `    # Write your logic here\n` +
        `    pass\n\n` +
        `# --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `if __name__ == "__main__":\n` +
        `    lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]\n` +
        `    arr = [int(x) for x in lines[0].replace("[", " ").replace("]", " ").replace(",", " ").split()] if lines else []\n` +
        `    target = int(lines[1]) if len(lines) > 1 else 0\n` +
        `    solve(arr, target)\n`
      );
    case "arr_only":
      return (
        header +
        `def solve(arr: list[int]):\n` +
        `    # Write your logic here\n` +
        `    pass\n\n` +
        `# --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `if __name__ == "__main__":\n` +
        `    raw = sys.stdin.read().replace("[", " ").replace("]", " ").replace(",", " ")\n` +
        `    arr = [int(x) for x in raw.split()]\n` +
        `    solve(arr)\n`
      );
    case "single_int":
      return (
        header +
        `def solve(n: int):\n` +
        `    # Write your logic here\n` +
        `    pass\n\n` +
        `# --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `if __name__ == "__main__":\n` +
        `    tok = sys.stdin.read().strip().split()\n` +
        `    n = int(tok[0]) if tok else 0\n` +
        `    solve(n)\n`
      );
    case "single_str":
      return (
        header +
        `def solve(s: str):\n` +
        `    # Write your logic here\n` +
        `    pass\n\n` +
        `# --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `if __name__ == "__main__":\n` +
        `    s = sys.stdin.read().strip()\n` +
        `    solve(s)\n`
      );
    case "lines":
    default:
      return (
        header +
        `def solve(lines: list[str]):\n` +
        `    # Write your logic here\n` +
        `    pass\n\n` +
        `# --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `if __name__ == "__main__":\n` +
        `    lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]\n` +
        `    solve(lines)\n`
      );
  }
}

function buildCppStarter(title: string, shape: InputShape): string {
  const header = `// ${title}\n#include <bits/stdc++.h>\nusing namespace std;\n\n`;
  switch (shape) {
    case "arr_and_target":
      return (
        header +
        `void solve(vector<int>& arr, int target) {\n` +
        `    // Write your logic here\n\n` +
        `}\n\n` +
        `// --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `int main() {\n` +
        `    ios::sync_with_stdio(false);\n` +
        `    cin.tie(nullptr);\n` +
        `    string line;\n` +
        `    getline(cin, line);\n` +
        `    for (char& ch : line) if (ch == '[' || ch == ']' || ch == ',') ch = ' ';\n` +
        `    istringstream iss(line);\n` +
        `    vector<int> arr;\n` +
        `    int x;\n` +
        `    while (iss >> x) arr.push_back(x);\n` +
        `    int target = 0;\n` +
        `    cin >> target;\n` +
        `    solve(arr, target);\n` +
        `    return 0;\n` +
        `}\n`
      );
    case "arr_only":
      return (
        header +
        `void solve(vector<int>& arr) {\n` +
        `    // Write your logic here\n\n` +
        `}\n\n` +
        `// --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `int main() {\n` +
        `    ios::sync_with_stdio(false);\n` +
        `    cin.tie(nullptr);\n` +
        `    string raw((istreambuf_iterator<char>(cin)), istreambuf_iterator<char>());\n` +
        `    for (char& ch : raw) if (ch == '[' || ch == ']' || ch == ',') ch = ' ';\n` +
        `    istringstream iss(raw);\n` +
        `    vector<int> arr;\n` +
        `    int x;\n` +
        `    while (iss >> x) arr.push_back(x);\n` +
        `    solve(arr);\n` +
        `    return 0;\n` +
        `}\n`
      );
    case "single_int":
      return (
        header +
        `void solve(int n) {\n` +
        `    // Write your logic here\n\n` +
        `}\n\n` +
        `// --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `int main() {\n` +
        `    ios::sync_with_stdio(false);\n` +
        `    cin.tie(nullptr);\n` +
        `    int n = 0;\n` +
        `    cin >> n;\n` +
        `    solve(n);\n` +
        `    return 0;\n` +
        `}\n`
      );
    case "single_str":
      return (
        header +
        `void solve(string& s) {\n` +
        `    // Write your logic here\n\n` +
        `}\n\n` +
        `// --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `int main() {\n` +
        `    ios::sync_with_stdio(false);\n` +
        `    cin.tie(nullptr);\n` +
        `    string s;\n` +
        `    getline(cin, s);\n` +
        `    solve(s);\n` +
        `    return 0;\n` +
        `}\n`
      );
    case "lines":
    default:
      return (
        header +
        `void solve(vector<string>& lines) {\n` +
        `    // Write your logic here\n\n` +
        `}\n\n` +
        `// --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `int main() {\n` +
        `    ios::sync_with_stdio(false);\n` +
        `    cin.tie(nullptr);\n` +
        `    vector<string> lines;\n` +
        `    string line;\n` +
        `    while (getline(cin, line)) {\n` +
        `        if (!line.empty()) lines.push_back(line);\n` +
        `    }\n` +
        `    solve(lines);\n` +
        `    return 0;\n` +
        `}\n`
      );
  }
}

function buildJavaStarter(title: string, shape: InputShape): string {
  const header = `// ${title}\nimport java.util.*;\n\npublic class Main {\n`;
  switch (shape) {
    case "arr_and_target":
      return (
        header +
        `    public static void solve(int[] arr, int target) {\n` +
        `        // Write your logic here\n\n` +
        `    }\n\n` +
        `    // --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `    public static void main(String[] args) {\n` +
        `        Scanner sc = new Scanner(System.in);\n` +
        `        String line = sc.hasNextLine() ? sc.nextLine().replaceAll("[\\\\[\\\\],]", " ").trim() : "";\n` +
        `        String[] parts = line.isEmpty() ? new String[0] : line.split("\\\\s+");\n` +
        `        int[] arr = new int[parts.length];\n` +
        `        for (int i = 0; i < parts.length; i++) arr[i] = Integer.parseInt(parts[i]);\n` +
        `        int target = sc.hasNextInt() ? sc.nextInt() : 0;\n` +
        `        solve(arr, target);\n` +
        `        sc.close();\n` +
        `    }\n` +
        `}\n`
      );
    case "arr_only":
      return (
        header +
        `    public static void solve(int[] arr) {\n` +
        `        // Write your logic here\n\n` +
        `    }\n\n` +
        `    // --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `    public static void main(String[] args) {\n` +
        `        Scanner sc = new Scanner(System.in);\n` +
        `        List<Integer> list = new ArrayList<>();\n` +
        `        while (sc.hasNextLine()) {\n` +
        `            String line = sc.nextLine().replaceAll("[\\\\[\\\\],]", " ").trim();\n` +
        `            if (!line.isEmpty()) {\n` +
        `                for (String tok : line.split("\\\\s+")) list.add(Integer.parseInt(tok));\n` +
        `            }\n` +
        `        }\n` +
        `        int[] arr = new int[list.size()];\n` +
        `        for (int i = 0; i < list.size(); i++) arr[i] = list.get(i);\n` +
        `        solve(arr);\n` +
        `        sc.close();\n` +
        `    }\n` +
        `}\n`
      );
    case "single_int":
      return (
        header +
        `    public static void solve(int n) {\n` +
        `        // Write your logic here\n\n` +
        `    }\n\n` +
        `    // --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `    public static void main(String[] args) {\n` +
        `        Scanner sc = new Scanner(System.in);\n` +
        `        int n = sc.hasNextInt() ? sc.nextInt() : 0;\n` +
        `        solve(n);\n` +
        `        sc.close();\n` +
        `    }\n` +
        `}\n`
      );
    case "single_str":
      return (
        header +
        `    public static void solve(String s) {\n` +
        `        // Write your logic here\n\n` +
        `    }\n\n` +
        `    // --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `    public static void main(String[] args) {\n` +
        `        Scanner sc = new Scanner(System.in);\n` +
        `        String s = sc.hasNextLine() ? sc.nextLine().trim() : "";\n` +
        `        solve(s);\n` +
        `        sc.close();\n` +
        `    }\n` +
        `}\n`
      );
    case "lines":
    default:
      return (
        header +
        `    public static void solve(List<String> lines) {\n` +
        `        // Write your logic here\n\n` +
        `    }\n\n` +
        `    // --- Input Driver (parses Testcase stdin automatically) ---\n` +
        `    public static void main(String[] args) {\n` +
        `        Scanner sc = new Scanner(System.in);\n` +
        `        List<String> lines = new ArrayList<>();\n` +
        `        while (sc.hasNextLine()) {\n` +
        `            String line = sc.nextLine().trim();\n` +
        `            if (!line.isEmpty()) lines.add(line);\n` +
        `        }\n` +
        `        solve(lines);\n` +
        `        sc.close();\n` +
        `    }\n` +
        `}\n`
      );
  }
}

export function buildSmartStarterTemplate(
  title: string,
  lang: StarterLanguage,
  sampleStdin?: string | null
): string {
  const shape = inferInputShape(sampleStdin);
  switch (lang) {
    case "python":
      return buildPythonStarter(title, shape);
    case "cpp":
      return buildCppStarter(title, shape);
    case "java":
      return buildJavaStarter(title, shape);
    default:
      return buildPythonStarter(title, shape);
  }
}
