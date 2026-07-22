import { Chess } from "chess.js";
import { getServerStockfish } from "@/lib/stockfish-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { fen?: string; depth?: number };
    const fen = body.fen;
    const depth = Math.max(1, Math.min(Number(body.depth) || 8, 14));

    if (!fen) {
      return Response.json({ error: "Missing FEN." }, { status: 400 });
    }

    try {
      new Chess(fen);
    } catch {
      return Response.json({ error: "Invalid FEN." }, { status: 400 });
    }

    const analysis = await getServerStockfish().analyze(fen, depth);
    return Response.json(analysis);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Stockfish analysis failed.",
      },
      { status: 500 },
    );
  }
}
