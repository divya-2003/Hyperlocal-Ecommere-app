import { ListingCard, PartnerCard } from "@/components/marketplace/Cards";
import type { MpListing, MpPartner } from "@/lib/marketplace";
import { useCurrentSection } from "./use-section";
import { ServiceListing, ProviderListing } from "./DiscoveryParts";
export function AdaptiveListing({ l, compact = false }: { l: MpListing; compact?: boolean }) {
  const section = useCurrentSection();
  return section === "health" || section === "beauty" || section === "home" || section === "events" ? <ServiceListing l={l} kind={section} /> : <ListingCard l={l} compact={compact} />;
}
export function AdaptivePartner({ p, compact = false }: { p: MpPartner; compact?: boolean }) {
  const section = useCurrentSection();
  return section === "health" || section === "beauty" || section === "home" || section === "events" ? <ProviderListing p={p} kind={section} /> : <PartnerCard p={p} compact={compact} />;
}
