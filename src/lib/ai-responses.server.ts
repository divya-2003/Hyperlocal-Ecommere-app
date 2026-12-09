// Shared server-only structured Lovable AI calls. Consume the stream to completion.
import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { z } from "zod";

export const DEFAULT_AI_MODEL = "openai/gpt-6-astra";

export class AiGatewayError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

function friendly(status: number): string {
  if (status === 402) return "Lovable AI credits have run out. Add credits in Settings → Plans & credits.";
  if (status === 403) return "Lovable AI is not available for this workspace right now.";
  if (status === 429) return "Lovable AI is busy right now. Please try again in a minute.";
  return "Lovable AI could not answer right now.";
}

export async function aiObject<T>(opts: {
  instructions: string;
  prompt: string;
  schema: z.ZodType<T>;
  effort?: "low" | "medium";
}): Promise<T> {
  try {
    const stream = await streamResponse({
      model: DEFAULT_AI_MODEL,
      instructions: opts.instructions,
      input: [{ role: "user", content: opts.prompt }],
      reasoning: { effort: opts.effort ?? "low", summary: "auto" },
      include: ["reasoning.encrypted_content"],
      text: { format: { type: "json_schema", name: "kartogo_result", strict: true, schema: z.toJSONSchema(opts.schema) } },
    });
    let text = "";
    let completed = false;
    let refused = false;
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
      if (event.type === "response.refusal.delta" || event.type === "response.refusal.done") refused = true;
      if (event.type === "response.completed") completed = true;
    }
    if (refused || !completed || !text) throw new AiGatewayError("Lovable AI could not provide a recommendation.", 422);
    return opts.schema.parse(JSON.parse(text));
  } catch (error) {
    if (error instanceof AiGatewayError) throw error;
    if (error instanceof GatewayError) {
      console.error("[ai] request failed", { code: error.code, ids: error.ids, outcome: error.outcome });
      throw new AiGatewayError(friendly(error.httpStatus ?? 500), error.httpStatus ?? 500);
    }
    throw new AiGatewayError("Lovable AI returned an unexpected answer.", 422);
  }
}
