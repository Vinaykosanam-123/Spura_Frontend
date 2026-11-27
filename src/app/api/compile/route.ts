import { NextResponse } from "next/server";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";

const MAX_OUTPUT_BYTES = 64 * 1024;
const MAX_CODE_CHARS = 100_000;
const MAX_STDIN_CHARS = 50_000;
const COMPILE_TIMEOUT_MS = 8000;
const RUN_TIMEOUT_MS = 4000;

function extractCompilerErrorLine(stderr: string, filename: string): number | undefined {
  const escaped = filename.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = stderr.match(new RegExp(`${escaped}:(\\d+):`));
  if (!match) return undefined;
  const line = Number(match[1]);
  return Number.isInteger(line) && line > 0 ? line : undefined;
}

function runProcess(
  cmd: string,
  args: string[],
  cwd: string,
  stdin: string,
  timeoutMs: number
): Promise<{ stdout: string; stderr: string; exitCode: number | null; timedOut: boolean }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd,
      stdio: ["pipe", "pipe", "pipe"],
      env: {
        NODE_ENV: process.env.NODE_ENV ?? "production",
        PATH: process.env.PATH ?? "/usr/bin:/bin:/usr/local/bin",
        HOME: cwd,
        TMPDIR: cwd,
        LANG: "C.UTF-8",
      },
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      if (stdoutBytes < MAX_OUTPUT_BYTES) {
        const slice = chunk.subarray(0, MAX_OUTPUT_BYTES - stdoutBytes);
        stdoutChunks.push(slice);
        stdoutBytes += slice.byteLength;
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      if (stderrBytes < MAX_OUTPUT_BYTES) {
        const slice = chunk.subarray(0, MAX_OUTPUT_BYTES - stderrBytes);
        stderrChunks.push(slice);
        stderrBytes += slice.byteLength;
      }
    });

    child.stdin.on("error", () => {
      // Ignore EPIPE when child process exits before reading all stdin
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      const stdout = Buffer.concat(stdoutChunks).toString("utf8");
      const stderr = Buffer.concat(stderrChunks).toString("utf8");
      resolve({ stdout, stderr: stderr || err.message, exitCode: 1, timedOut });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      const stdout = Buffer.concat(stdoutChunks).toString("utf8");
      const stderr = Buffer.concat(stderrChunks).toString("utf8");
      resolve({ stdout, stderr, exitCode: code, timedOut });
    });

    try {
      if (stdin) {
        child.stdin.write(stdin);
      }
      child.stdin.end();
    } catch {
      // Ignore synchronous stream write errors if child already closed
    }
  });
}

export async function POST(req: Request) {
  let workDir: string | null = null;
  try {
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { stdout: "", error: { message: "Invalid JSON request body." } },
        { status: 400 }
      );
    }
    const body = rawBody as {
      language?: string;
      code?: string;
      stdin?: string;
    };
    const language = body.language;
    const code = typeof body.code === "string" ? body.code : "";
    const stdin = typeof body.stdin === "string" ? body.stdin : "";

    if ((language !== "cpp" && language !== "java") || !code.trim()) {
      return NextResponse.json(
        { stdout: "", error: { message: "Unsupported language or empty source code." } },
        { status: 400 }
      );
    }

    if (code.length > MAX_CODE_CHARS || stdin.length > MAX_STDIN_CHARS) {
      return NextResponse.json(
        { stdout: "", error: { message: "Source code or stdin exceeds maximum allowed size." } },
        { status: 413 }
      );
    }

    workDir = await mkdtemp(path.join(tmpdir(), "spura-compile-"));

    if (language === "cpp") {
      const srcFile = path.join(workDir, "main.cpp");
      const binFile = path.join(workDir, "main.out");
      await writeFile(srcFile, code, "utf8");

      const compileRes = await runProcess(
        "g++",
        ["-O2", "-std=c++20", srcFile, "-o", binFile],
        workDir,
        "",
        COMPILE_TIMEOUT_MS
      );
      if (compileRes.timedOut) {
        return NextResponse.json({
          stdout: "",
          error: { message: "Compilation timed out." },
        });
      }
      if (compileRes.exitCode !== 0) {
        const msg = compileRes.stderr.trim() || "C++ compilation failed.";
        return NextResponse.json({
          stdout: "",
          error: {
            message: msg,
            line: extractCompilerErrorLine(msg, "main.cpp"),
          },
        });
      }

      const execRes = await runProcess(binFile, [], workDir, stdin, RUN_TIMEOUT_MS);
      if (execRes.timedOut) {
        return NextResponse.json({
          stdout: execRes.stdout,
          error: { message: `Time Limit Exceeded (${RUN_TIMEOUT_MS}ms)` },
        });
      }
      if (execRes.exitCode !== 0) {
        return NextResponse.json({
          stdout: execRes.stdout,
          error: {
            message:
              execRes.stderr.trim() || `Runtime error (exit code ${execRes.exitCode ?? 1})`,
          },
        });
      }
      return NextResponse.json({ stdout: execRes.stdout, error: null });
    }

    // Java
    const srcFile = path.join(workDir, "Main.java");
    await writeFile(srcFile, code, "utf8");

    const compileRes = await runProcess(
      "javac",
      ["-encoding", "UTF-8", srcFile],
      workDir,
      "",
      COMPILE_TIMEOUT_MS
    );
    if (compileRes.timedOut) {
      return NextResponse.json({
        stdout: "",
        error: { message: "Java compilation timed out." },
      });
    }
    if (compileRes.exitCode !== 0) {
      const msg = compileRes.stderr.trim() || "Java compilation failed.";
      return NextResponse.json({
        stdout: "",
        error: {
          message: msg,
          line: extractCompilerErrorLine(msg, "Main.java"),
        },
      });
    }

    const execRes = await runProcess(
      "java",
      ["-Xmx256m", "-cp", workDir, "Main"],
      workDir,
      stdin,
      RUN_TIMEOUT_MS
    );
    if (execRes.timedOut) {
      return NextResponse.json({
        stdout: execRes.stdout,
        error: { message: `Time Limit Exceeded (${RUN_TIMEOUT_MS}ms)` },
      });
    }
    if (execRes.exitCode !== 0) {
      return NextResponse.json({
        stdout: execRes.stdout,
        error: {
          message:
            execRes.stderr.trim() || `Runtime error (exit code ${execRes.exitCode ?? 1})`,
        },
      });
    }
    return NextResponse.json({ stdout: execRes.stdout, error: null });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        stdout: "",
        error: { message: err instanceof Error ? err.message : "Compiler execution error" },
      },
      { status: 500 }
    );
  } finally {
    if (workDir) {
      await rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}
