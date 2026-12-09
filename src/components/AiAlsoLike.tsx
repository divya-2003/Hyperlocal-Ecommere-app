import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles } from "lucide-react";
import { RecommendationRow } from "@/components/RecommendationRow";
import { aiRelatedProductsFn } from "@/lib/ai-recommendations.functions";
import { useCatalog } from "@/lib/store";
import { validRecommendationIds } from "@/lib/ai-recommendations.shared";

/** "You may also like" — related products chosen by Lovable AI from the catalog. */
export function AiAlsoLike({ productId, className = "" }: { productId: string; className?: string }) {
  const recommend = useServerFn(aiRelatedProductsFn);
  const { products, loaded } = useCatalog();
  const q = useQuery({
    queryKey: ["ai-also-like", productId],
    queryFn: () => recommend({ data: { productId } }),
    staleTime: 60 * 60_000,
    retry: false,
  });
  const items = validRecommendationIds(q.data?.ids ?? [], products, productId).map((id, i) => ({ productId: id, type: "AI_SIMILAR", reason: "You may also like", score: 1 - i / 100, sourceProductId: productId }));
  if (q.isLoading || !loaded) {
    return (
      <section className={className} aria-busy="true">
        <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-extrabold"><Sparkles className="h-4 w-4 text-primary" /> You may also like</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-48 animate-pulse rounded-lg bg-secondary motion-reduce:animate-none" />)}</div>
      </section>
    );
  }
  return (
    <section className={className}>
      <h2 className="flex items-center gap-2 font-display text-lg font-extrabold"><Sparkles className="h-4 w-4 text-primary" /> You may also like</h2>
      {items.length > 0 ? <RecommendationRow title="" items={items} limit={8} compact /> : (
        <p className="mt-3 text-sm text-muted-foreground" role="status">{q.isError || q.data?.error ? "Recommendations are temporarily unavailable." : "No related products available right now."}</p>
      )}
    </section>
  );
}
