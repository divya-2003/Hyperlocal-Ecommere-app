import { useRouter } from "@tanstack/react-router";
import { SectionTop } from "./SectionTop";
export function CustomerPageTop({ title, back = "/", onBack }: { title: string; back?: string; onBack?: () => void }) {
  const router = useRouter();
  return <SectionTop title={title} onBack={onBack ?? (() => { if (router.history.canGoBack()) router.history.back(); else void router.navigate({ to: back }); })} />;
}
