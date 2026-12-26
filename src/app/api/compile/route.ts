import { NextResponse } from "next/server";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";

export const preferredRegion = "bom1";

const MAX_OUTPUT_BYTES = 64 * 1024;
const MAX_CODE_CHARS = 100_000;
const MAX_STDIN_CHARS = 50_000;
const COMPILE_TIMEOUT_MS = 8000;
const RUN_TIMEOUT_MS = 4000;
const MEMORY_LIMIT_KB = 262_144; // 256 MB

// Per-IP sliding-window rate limiter (15 executions / 60s)
const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 15;
const ipBuckets = new Map<string, number[]>();

// Process-wide concurrency cap to protect the Next.js container from OOM
const MAX_CONCURRENT_COMPILES = 2;
const MAX_QUEUE_WAITERS = 6;
let activeCompiles = 0;
const waitQueue: Array<(acquired: boolean) => void> = [];

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  // Periodic pruning when map grows
  if (ipBuckets.size > 500) {
    for (const [k, timestamps] of ipBuckets.entries()) {
      const fresh = timestamps.filter((t) => now - t < RATE_WINDOW_MS);
      if (fresh.length === 0) ipBuckets.delete(k);
      else ipBuckets.set(k, fresh);
    }
  }
  const prev = ipBuckets.get(ip) ?? [];
  const recent = prev.filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    ipBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  ipBuckets.set(ip, recent);
  return true;
}

function acquireCompileSlot(timeoutMs = 3000): Promise<boolean> {
  if (activeCompiles < MAX_CONCURRENT_COMPILES) {
    activeCompiles += 1;
    return Promise.resolve(true);
  }
  if (waitQueue.length >= MAX_QUEUE_WAITERS) {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    let settled = false;
    const grant = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => {
      const idx = waitQueue.indexOf(grant);
      if (idx >= 0) waitQueue.splice(idx, 1);
      grant(false);
    }, timeoutMs);
    waitQueue.push(grant);
  });
}

function releaseCompileSlot(): void {
  const next = waitQueue.shift();
  if (next) {
    next(true);
    return;
  }
  activeCompiles = Math.max(0, activeCompiles - 1);
}

function extractCompilerErrorLine(stderr: string, filename: string): number | undefined {
  const escaped = filename.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = stderr.match(new RegExp(`${escaped}:(\\d+):`));
  if (!match) return undefined;
  const line = Number(match[1]);
  return Number.isInteger(line) && line > 0 ? line : undefined;
}

function wrapWithPosixUlimits(
  realCmd: string,
  realArgs: string[],
  timeoutMs: number,
  applyVirtualMemLimit: boolean
): { cmd: string; args: string[] } {
  const cpuSeconds = Math.max(1, Math.ceil(timeoutMs / 1000) + 1);
  const fileBlocks512 = Math.ceil((10 * 1024 * 1024) / 512); // 10 MB max file write
  const limits = [
    `ulimit -t ${cpuSeconds} 2>/dev/null || true`,
    `ulimit -f ${fileBlocks512} 2>/dev/null || true`,
    `ulimit -n 64 2>/dev/null || true`,
    `ulimit -c 0 2>/dev/null || true`,
  ];
  if (process.platform === "linux") {
    limits.push(`ulimit -u 64 2>/dev/null || true`);
    if (applyVirtualMemLimit) {
      limits.push(`ulimit -v ${MEMORY_LIMIT_KB} 2>/dev/null || true`);
    }
  }
  limits.push(`exec "$@"`);
  return {
    cmd: "/bin/sh",
    args: ["-c", limits.join("; "), "--", realCmd, ...realArgs],
  };
}

function killProcessGroup(pid: number | undefined): void {
  if (!pid) return;
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    // Ignore if already exited
  }
}

function runProcess(
  rawCmd: string,
  rawArgs: string[],
  cwd: string,
  stdin: string,
  timeoutMs: number,
  applyVirtualMemLimit = false
): Promise<{ stdout: string; stderr: string; exitCode: number | null; timedOut: boolean }> {
  return new Promise((resolve) => {
    const { cmd, args } = wrapWithPosixUlimits(rawCmd, rawArgs, timeoutMs, applyVirtualMemLimit);
    const child = spawn(/*turbopackIgnore: true*/ cmd, args, {
      cwd,
      detached: true,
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
      killProcessGroup(child.pid);
      child.kill("SIGKILL");
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      if (stdoutBytes < MAX_OUTPUT_BYTES) {
        const slice = chunk.subarray(0, MAX_OUTPUT_BYTES - stdoutBytes);
        stdoutChunks.push(slice);
        stdoutBytes += slice.byteLength;
      } else {
        killProcessGroup(child.pid);
        child.kill("SIGKILL");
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
      killProcessGroup(child.pid);
      const stdout = Buffer.concat(stdoutChunks).toString("utf8");
      const stderr = Buffer.concat(stderrChunks).toString("utf8");
      resolve({ stdout, stderr: stderr || err.message, exitCode: 1, timedOut });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      killProcessGroup(child.pid);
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
  const ip =
    req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local";

  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      {
        stdout: "",
        error: { message: "Rate limit exceeded (max 15 runs per minute). Please wait a moment." },
      },
      { status: 429 }
    );
  }

  let workDir: string | null = null;
  let slotAcquired = false;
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

    // In cloud deployments (e.g. Vercel Serverless where g++/javac are unavailable),
    // forward C++/Java execution to the hardened Docker sandbox on our GCP backend.
    const remoteBase = (
      process.env.COMPILER_API_URL ||
      process.env.API_INTERNAL_URL ||
      ""
    ).replace(/\/+$/, "");
    if (remoteBase && !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(remoteBase)) {
      const sharedSecret = process.env.PLAYGROUND_SHARED_SECRET?.trim();
      const upstream = await fetch(`${remoteBase}/playground/compile`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(ip && ip !== "local" ? { "x-forwarded-for": ip } : {}),
          ...(sharedSecret ? { "x-playground-secret": sharedSecret } : {}),
        },
        body: JSON.stringify({ language, code, stdin }),
        cache: "no-store",
        signal: AbortSignal.timeout(18_000),
      });
      const data = await upstream.json().catch(() => ({
        stdout: "",
        error: { message: `Compiler sandbox returned HTTP ${upstream.status}.` },
      }));
      return NextResponse.json(data, { status: upstream.status });
    }

    slotAcquired = await acquireCompileSlot();
    if (!slotAcquired) {
      return NextResponse.json(
        {
          stdout: "",
          error: { message: "Compiler server is busy right now. Please retry in a few seconds." },
        },
        { status: 429 }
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
        COMPILE_TIMEOUT_MS,
        false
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

      const execRes = await runProcess(binFile, [], workDir, stdin, RUN_TIMEOUT_MS, true);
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

    // Java (JVM allocates large virtual address space on Linux, so use -Xmx256m instead of ulimit -v)
    const srcFile = path.join(workDir, "Main.java");
    await writeFile(srcFile, code, "utf8");

    const compileRes = await runProcess(
      "javac",
      ["-J-Xms32m", "-J-Xmx256m", "-encoding", "UTF-8", srcFile],
      workDir,
      "",
      COMPILE_TIMEOUT_MS,
      false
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
      ["-Xms16m", "-Xmx256m", "-XX:+ExitOnOutOfMemoryError", "-cp", workDir, "Main"],
      workDir,
      stdin,
      RUN_TIMEOUT_MS,
      false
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
  } catch {
    return NextResponse.json(
      {
        stdout: "",
        error: { message: "Compiler execution error. Please try again." },
      },
      { status: 500 }
    );
  } finally {
    if (slotAcquired) {
      releaseCompileSlot();
    }
    if (workDir) {
      await rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}
