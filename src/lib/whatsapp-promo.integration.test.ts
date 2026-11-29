import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { indiaDay } from "./whatsapp-promo.shared";

const url = process.env["SUPABASE_URL"];
const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
// Explicit opt-in: these tests create and clean isolated records in the connected database.
const integration = process.env["WHATSAPP_DB_TESTS"] === "1" && url && key ? describe : describe.skip;

integration("WhatsApp database transactions (isolated fixtures, cleaned after tests)", () => {
  const client = createClient(url ?? "http://localhost", key ?? "missing", { auth: { persistSession: false, autoRefreshToken: false } });
  const run = randomUUID();
  const ids: string[] = [];
  let productId = "";
  let baseline = 0;
  async function fixture(overrides: Record<string, unknown> = {}) {
    const id = randomUUID(); ids.push(id);
    const phone = `9${String(BigInt(`0x${id.replaceAll("-", "").slice(0, 12)}`) % 1000000000n).padStart(9, "0")}`;
    const { data, error } = await client.from("customers").insert({ id, phone, name: `_wa_test_${run}`, created_at: new Date(Date.now() - 48 * 3600000).toISOString(), whatsapp_marketing_opt_in: true, whatsapp_marketing_opt_in_at: new Date().toISOString(), ...overrides }).select("id,phone,whatsapp_marketing_opt_in,whatsapp_marketing_opt_in_at,promo_sent_at,promo_skipped").single();
    expect(error).toBeNull();
    if (!data) throw new Error("Test fixture was not created");
    return data;
  }
  beforeAll(async () => {
    const product = await client.from("catalog_items").select("id").eq("is_deleted", false).gt("stock", 0).or(`expiry_date.is.null,expiry_date.gte.${indiaDay()}`).limit(1).single();
    expect(product.error).toBeNull();
    if (!product.data) throw new Error("Needs a real active product for database checks");
    productId = product.data.id;
    const count = await client.rpc("wa_promo_sent_today"); expect(count.error).toBeNull(); baseline = Number(count.data);
  }, 30000);
  afterAll(async () => {
    if (!ids.length) return;
    const audit = await client.from("admin_audit_log").delete().in("entity_id", ids).eq("actor", `_wa_test_${run}`);
    const rows = await client.from("customers").delete().in("id", ids).eq("name", `_wa_test_${run}`);
    expect(audit.error).toBeNull(); expect(rows.error).toBeNull();
  }, 30000);
  it("existing defaults do not grant consent", async () => {
    const c = await fixture({ whatsapp_marketing_opt_in: undefined, whatsapp_marketing_opt_in_at: null });
    expect(c.whatsapp_marketing_opt_in).toBe(false);
    expect(c.promo_sent_at).toBeNull(); expect(c.promo_skipped).toBe(false);
    const eligible = await client.rpc("wa_campaign_eligible", { p_customer: c.id }); expect(eligible.error).toBeNull(); expect(eligible.data).toBe(false);
  });
  it("excludes accounts newer than 24 hours", async () => {
    const c = await fixture({ created_at: new Date().toISOString() });
    const eligible = await client.rpc("wa_campaign_eligible", { p_customer: c.id }); expect(eligible.data).toBe(false);
  });
  it("requires consent timestamp", async () => {
    const c = await fixture({ whatsapp_marketing_opt_in_at: null });
    expect((await client.rpc("wa_campaign_eligible", { p_customer: c.id })).data).toBe(false);
  });
  it("includes opted-in no-order customers after 24 hours and withdrawal excludes them", async () => {
    const c = await fixture(); expect((await client.rpc("wa_campaign_eligible", { p_customer: c.id })).data).toBe(true);
    const withdrawal = await client.rpc("wa_set_consent", { p_phone: c.phone, p_opt_in: false }); expect(withdrawal.error).toBeNull();
    expect((await client.rpc("wa_campaign_eligible", { p_customer: c.id })).data).toBe(false);
    const read = await client.from("customers").select("whatsapp_marketing_opt_in_at").eq("id", c.id).single(); expect(read.data?.whatsapp_marketing_opt_in_at).toBeNull();
  });
  for (const status of ["delivered", "cancelled"]) it(`excludes customers with persisted ${status} orders`, async () => {
    const existing = await client.from("app_orders").select("customer_phone").eq("status", status).limit(1).single(); expect(existing.error).toBeNull();
    const phone = String(existing.data?.customer_phone ?? "");
    const digits = phone.replace(/\D/g, "");
    const variant = digits.length === 10 ? `+91${status === "cancelled" ? "-" : " "}${digits}` : `+${status === "cancelled" ? " " : ""}${digits}`;
    const c = await fixture({ phone: variant });
    expect((await client.rpc("wa_customer_has_order", { p_customer: c.id })).data).toBe(true);
    expect((await client.rpc("wa_campaign_eligible", { p_customer: c.id })).data).toBe(false);
  });
  it("skip commits audit but not sent counter and rejects duplicates", async () => {
    const c = await fixture();
    const skip = await client.rpc("skip_whatsapp_promo", { p_customer: c.id, p_admin: `_wa_test_${run}` }); expect(skip.error).toBeNull(); expect(skip.data).toBe(baseline);
    expect((await client.rpc("skip_whatsapp_promo", { p_customer: c.id, p_admin: `_wa_test_${run}` })).error).not.toBeNull();
    const audit = await client.from("admin_audit_log").select("details").eq("entity_id", c.id).eq("actor", `_wa_test_${run}`); expect(audit.data).toHaveLength(1); expect(audit.data?.[0]?.details).toMatchObject({ action: "skip", campaign: "registered_not_ordered", customer_id: c.id });
  });
  it("rejects inactive product without committing status", async () => {
    const c = await fixture(); const result = await client.rpc("claim_whatsapp_promo", { p_customer: c.id, p_admin: `_wa_test_${run}`, p_product: `_missing_${run}`, p_limit: 999 });
    expect(result.error).not.toBeNull(); expect((await client.from("customers").select("promo_sent_at").eq("id", c.id).single()).data?.promo_sent_at).toBeNull();
  });
  it("concurrent duplicates record exactly one sent status and selected-product audit", async () => {
    const c = await fixture();
    const results = await Promise.all([1, 2, 3].map(() => client.rpc("claim_whatsapp_promo", { p_customer: c.id, p_admin: `_wa_test_${run}`, p_product: productId, p_limit: 25 })));
    expect(results.filter(r => !r.error)).toHaveLength(1);
    const read = await client.from("customers").select("promo_sent_at").eq("id", c.id).single(); expect(read.data?.promo_sent_at).toBeTruthy();
    const audit = await client.from("admin_audit_log").select("details").eq("entity_id", c.id).eq("actor", `_wa_test_${run}`); expect(audit.data).toHaveLength(1); expect(audit.data?.[0]?.details).toMatchObject({ action: "sent", product_id: productId, campaign: "registered_not_ordered" });
  });
  it("serializes admins competing for the last two slots and ignores caller limit overrides", async () => {
    const current = Number((await client.rpc("wa_promo_sent_today")).data);
    if (current > 23) throw new Error("Test needs at least two unused campaign slots");
    await Promise.all(Array.from({ length: 23 - current }, () => fixture({ promo_sent_at: new Date().toISOString() })));
    const candidates = await Promise.all([1, 2, 3, 4, 5].map(() => fixture()));
    const results = await Promise.all(candidates.map(c => client.rpc("claim_whatsapp_promo", { p_customer: c.id, p_admin: `_wa_test_${run}`, p_product: productId, p_limit: 999 })));
    expect(results.filter(r => !r.error)).toHaveLength(2);
    expect(results.filter(r => r.error)).toHaveLength(3);
    expect((await client.rpc("wa_promo_sent_today")).data).toBe(25);
    const more = await fixture(); expect((await client.rpc("claim_whatsapp_promo", { p_customer: more.id, p_admin: `_wa_test_${run}`, p_product: productId })).error).not.toBeNull();
  }, 60000);
});