import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
const { streamResponse } = vi.hoisted(() => ({ streamResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ streamResponse, GatewayError: class extends Error {} }));
import { aiObject } from "./ai-responses.server";

function events(values: unknown[]) { return (async function* () { for (const value of values) yield value; })(); }
beforeEach(() => streamResponse.mockReset());
describe("structured Lovable AI responses", () => {
  it("consumes the complete streamed response and validates its object", async () => {
    streamResponse.mockResolvedValue(events([{ type: "response.output_text.delta", delta: '{"ids":' }, { type: "response.output_text.delta", delta: '["p12"]}' }, { type: "response.completed" }]));
    expect(await aiObject({ instructions: "Catalog picks", prompt: "Pick related items", schema: z.object({ ids: z.array(z.string()) }) })).toEqual({ ids: ["p12"] });
  });
  it("does not accept partial responses or replay inference", async () => {
    streamResponse.mockResolvedValue(events([{ type: "response.output_text.delta", delta: '{"ids":["p12"]}' }]));
    await expect(aiObject({ instructions: "Catalog picks", prompt: "Pick related items", schema: z.object({ ids: z.array(z.string()) }) })).rejects.toThrow();
    expect(streamResponse).toHaveBeenCalledTimes(1);
  });
});
