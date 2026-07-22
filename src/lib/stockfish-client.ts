import type { EngineAnalysis } from "@/lib/chess-analysis";

type PendingAnalysis = {
  fen: string;
  depth: number;
  resolve: (analysis: EngineAnalysis) => void;
  reject: (error: Error) => void;
};

type ActiveAnalysis = PendingAnalysis & {
  controller: AbortController;
};

function isEngineAnalysis(payload: unknown): payload is EngineAnalysis {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "fen" in payload &&
    "depth" in payload &&
    "pv" in payload &&
    "whiteScore" in payload
  );
}

export class StockfishClient {
  private queue: PendingAnalysis[] = [];
  private active?: ActiveAnalysis;
  private disposed = false;

  analyze(fen: string, depth = 10) {
    return new Promise<EngineAnalysis>((resolve, reject) => {
      if (this.disposed) {
        reject(new Error("Stockfish has been disposed."));
        return;
      }

      this.queue.push({ fen, depth, resolve, reject });
      this.pump();
    });
  }

  clearPending() {
    while (this.queue.length > 0) {
      const item = this.queue.shift();
      item?.reject(new Error("Analysis superseded."));
    }

    this.active?.controller.abort();
  }

  dispose() {
    this.disposed = true;
    this.clearPending();
  }

  private async pump() {
    if (this.active || this.queue.length === 0 || this.disposed) return;

    const next = this.queue.shift();
    if (!next) return;

    const controller = new AbortController();
    this.active = { ...next, controller };

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fen: next.fen, depth: next.depth }),
        signal: controller.signal,
      });

      const payload = (await response.json()) as unknown;

      if (!response.ok || !isEngineAnalysis(payload)) {
        const errorMessage =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "Stockfish analysis failed.";
        throw new Error(
          errorMessage,
        );
      }

      next.resolve(payload);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        next.reject(new Error("Analysis superseded."));
      } else {
        next.reject(error instanceof Error ? error : new Error(String(error)));
      }
    } finally {
      this.active = undefined;
      this.pump();
    }
  }
}
