import { spawn, type ChildProcessWithoutNullStreams } from "child_process";
import path from "path";
import {
  scoreToWhiteCentipawns,
  type EngineAnalysis,
  type EngineScore,
} from "@/lib/chess-analysis";

type PendingServerAnalysis = {
  fen: string;
  depth: number;
  resolve: (analysis: EngineAnalysis) => void;
  reject: (error: Error) => void;
};

type ActiveServerAnalysis = PendingServerAnalysis & {
  latest?: Omit<EngineAnalysis, "fen" | "whiteScore">;
};

function parseInfoLine(line: string) {
  const depthMatch = line.match(/\bdepth\s+(\d+)/);
  const scoreMatch = line.match(/\bscore\s+(cp|mate)\s+(-?\d+)/);
  const pvMatch = line.match(/\bpv\s+(.+)$/);

  if (!depthMatch || !scoreMatch) return null;

  const score: EngineScore = {
    type: scoreMatch[1] as "cp" | "mate",
    value: Number(scoreMatch[2]),
  };

  return {
    depth: Number(depthMatch[1]),
    score,
    pv: pvMatch ? pvMatch[1].trim().split(/\s+/) : [],
  };
}

class ServerStockfish {
  private process?: ChildProcessWithoutNullStreams;
  private readyPromise?: Promise<void>;
  private queue: PendingServerAnalysis[] = [];
  private active?: ActiveServerAnalysis;
  private outputBuffer = "";
  private readyResolver?: () => void;
  private readyRejecter?: (error: Error) => void;

  analyze(fen: string, depth: number) {
    return new Promise<EngineAnalysis>((resolve, reject) => {
      this.queue.push({ fen, depth, resolve, reject });
      this.pump();
    });
  }

  private async ready() {
    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = new Promise((resolve, reject) => {
      const enginePath = path.join(
        process.cwd(),
        "node_modules",
        "stockfish",
        "bin",
        "stockfish-18-lite-single.js",
      );

      const engine = spawn(process.execPath, [enginePath], {
        cwd: path.dirname(enginePath),
        stdio: "pipe",
      });

      this.process = engine;
      this.readyResolver = resolve;
      this.readyRejecter = reject;

      const timeout = setTimeout(() => {
        reject(new Error("Stockfish did not become ready in time."));
      }, 20000);

      engine.stdout.setEncoding("utf8");
      engine.stderr.setEncoding("utf8");
      engine.stdout.on("data", (chunk: string) => this.handleOutput(chunk));
      engine.stderr.on("data", (chunk: string) => {
        const line = chunk.trim();
        if (line) console.warn(`Stockfish: ${line}`);
      });
      engine.once("error", (error) => reject(error));
      engine.once("exit", () => {
        this.rejectActive(new Error("Stockfish process exited."));
        this.readyPromise = undefined;
        this.process = undefined;
      });

      const resolveReady = this.readyResolver;
      this.readyResolver = () => {
        clearTimeout(timeout);
        resolveReady?.();
      };

      this.send("uci");
      this.send("isready");
    });

    return this.readyPromise;
  }

  private async pump() {
    if (this.active || this.queue.length === 0) return;

    const next = this.queue.shift();
    if (!next) return;

    try {
      await this.ready();
      this.active = next;
      this.send("ucinewgame");
      this.send(`position fen ${next.fen}`);
      this.send(`go depth ${next.depth}`);
    } catch (error) {
      next.reject(error instanceof Error ? error : new Error(String(error)));
      this.active = undefined;
      this.pump();
    }
  }

  private handleOutput(chunk: string) {
    this.outputBuffer += chunk;
    const lines = this.outputBuffer.split(/\r?\n/);
    this.outputBuffer = lines.pop() ?? "";

    for (const rawLine of lines) {
      this.handleLine(rawLine.trim());
    }
  }

  private handleLine(line: string) {
    if (!line) return;

    if (line === "readyok") {
      this.readyResolver?.();
      return;
    }

    const active = this.active;
    if (!active) return;

    if (line.startsWith("info ")) {
      const info = parseInfoLine(line);
      if (info) {
        active.latest = {
          depth: info.depth,
          score: info.score,
          pv: info.pv,
          bestMove: info.pv[0],
        };
      }
      return;
    }

    if (line.startsWith("bestmove ")) {
      const [, bestMove, , ponder] = line.split(/\s+/);
      const latest = active.latest ?? {
        depth: active.depth,
        pv: bestMove && bestMove !== "(none)" ? [bestMove] : [],
        bestMove: bestMove && bestMove !== "(none)" ? bestMove : undefined,
      };
      const score = latest.score;
      const whiteScore = scoreToWhiteCentipawns(score, active.fen);

      active.resolve({
        fen: active.fen,
        depth: latest.depth,
        bestMove: bestMove && bestMove !== "(none)" ? bestMove : latest.bestMove,
        ponder,
        pv: latest.pv,
        score,
        whiteScore,
      });

      this.active = undefined;
      this.pump();
    }
  }

  private rejectActive(error: Error) {
    this.active?.reject(error);
    this.active = undefined;

    while (this.queue.length > 0) {
      this.queue.shift()?.reject(error);
    }
  }

  private send(command: string) {
    this.process?.stdin.write(`${command}\n`);
  }
}

const globalForStockfish = globalThis as typeof globalThis & {
  chessWebStockfish?: ServerStockfish;
};

export function getServerStockfish() {
  globalForStockfish.chessWebStockfish ??= new ServerStockfish();
  return globalForStockfish.chessWebStockfish;
}
