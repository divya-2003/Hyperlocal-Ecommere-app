import { createFileRoute, Link } from "@tanstack/react-router";
import { listInventoryFn } from "@/lib/studio.functions";
import { useStudioQuery } from "@/components/studio/StudioContext";
import { PageHeader, Card, Empty, ErrorBox, Loading, btnOutline } from "@/components/studio/ui";
export const Route=createFileRoute("/supplier/studio/categories")({component:Categories,head:()=>({meta:[{title:"Categories — Kartogo Partner Studio"},{name:"description",content:"Product categories assigned to your business."},{name:"robots",content:"noindex"}]})});
function Categories(){
 const q=useStudioQuery("inventory",a=>listInventoryFn({data:a}));
 return <div><PageHeader title="Categories" crumb="Categories" sub="Your approved business categories. Category assignments are managed by Kartogo."/>
 {q.isLoading?<Loading/>:q.error?<ErrorBox message={q.error.message} onRetry={()=>q.refetch()}/>:!q.data?.categories.length?<Empty title="No categories assigned"/>:<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{q.data.categories.map(c=><Card key={c.slug} title={c.name}><p className="mb-3 text-sm text-muted-foreground">{c.slug}</p><Link to="/supplier/studio/inventory" search={{category:c.slug}} className={btnOutline}>View products</Link></Card>)}</div>}
 </div>;
}
