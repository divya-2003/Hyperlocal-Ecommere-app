import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const aiRelatedProductsFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ productId: z.string().min(1).max(80) }).parse(d))
  .handler(async ({ data }) => {
    const { relatedProducts } = await import("./ai-recommendations.server");
    return relatedProducts(data.productId);
  });
