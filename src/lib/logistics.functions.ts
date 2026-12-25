import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type {
  DeliveryAssignment,
  DeliveryPartner,
  DriverStatus,
  LogisticsDashboard,
  TrackingSnapshot,
  VehicleType,
} from "./logistics/types";
import { DRIVER_STATUSES, VEHICLE_TYPES } from "./logistics/types";

// ============================================================================
// Logistics RPC surface.
//
// Three audiences, three token types — never trust a role the client claims:
//   • driver   — signed delivery token
//   • admin    — signed admin token
//   • customer — order id + the customer's own phone-bound token
// ============================================================================

async function requireDriver(token: string) {
  const { verifyDeliveryToken } = await import("./auth-tokens.server");
  const session = verifyDeliveryToken(token);
  if (!session) throw new Error("Your session has expired. Please log in again.");
  const { assertDriverActive } = await import("./driver-access.server");
  await assertDriverActive(session.driverId);
  const { ensurePartner } = await import("./logistics/partners.server");
  await ensurePartner(session.driverId);
  return session;
}

async function requireAdmin(token: string) {
  await (await import("./admin-session.server")).requireActiveAdmin(token);
}

const str = (v: unknown) => String(v ?? "");

// ---------------------------------------------------------------- driver ---

/** Phase 1 — rider goes online / offline / on break. */
export const setDriverStatusFn = createServerFn({ method: "POST" })
  .inputValidator((data: { token: string; status: DriverStatus; vehicleType?: VehicleType }) => {
    if (!["OFFLINE","ONLINE","AVAILABLE","BREAK"].includes(data?.status)) throw new Error("Delivery progress is controlled by your order workflow");
    const vehicleType = VEHICLE_TYPES.includes(data?.vehicleType as VehicleType)
      ? (data.vehicleType as VehicleType)
      : undefined;
    return { token: str(data?.token), status: data.status, vehicleType };
  })
  .handler(async ({ data }): Promise<DeliveryPartner | null> => {
    const session = await requireDriver(data.token);
    const { setStatus } = await import("./logistics/partners.server");

    if (data.vehicleType) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin
        .from("delivery_partners")
        .update({ vehicle_type: data.vehicleType })
        .eq("driver_id", session.driverId);
    }

    const { activeTrip } = await import("./logistics/trips.server");
    const trip = await activeTrip(session.driverId);
    const { getPartner } = await import("./logistics/partners.server");
    const partner = await getPartner(session.driverId);
    const {supabaseAdmin:db}=await import("@/integrations/supabase/client.server");
    const {data:service,error:serviceError}=await db.from("service_orders").select("id").eq("driver_id",session.driverId).not("status","in","(COMPLETED,CANCELLED)").limit(1);
    if(serviceError) throw new Error("Could not verify your current work. Try again.");
    if(service?.length) throw new Error("Finish your active food delivery or ride before changing duty status");
    const { canChangeDuty } = await import("./logistics/duty");
    if (partner && !canChangeDuty(partner.status,partner.activeOrderId,!!trip)) throw new Error("Finish your active delivery before changing duty status");
    return setStatus(session.driverId, data.status, {
      orderId: data.status === "OFFLINE" || data.status === "BREAK" ? null : undefined,
      actor: `driver:${session.driverId}`,
    });
  });

/** Phase 2 — 10-second GPS heartbeat. Sub-10 m movement is discarded. */
export const pingDriverLocationFn = createServerFn({ method: "POST" })
  .inputValidator((data: {
    token: string; lat: number; lng: number;
    accuracy?: number; speed?: number; heading?: number; observedAt?:number;
  }) => ({
    token: str(data?.token),
    lat: Number(data?.lat),
    lng: Number(data?.lng),
    accuracy: Number.isFinite(data?.accuracy) ? Number(data?.accuracy) : null,
    speed: Number.isFinite(data?.speed) ? Number(data?.speed) : null,
    heading: Number.isFinite(data?.heading) ? Number(data?.heading) : null,
    observedAt:Number.isFinite(data?.observedAt)?Number(data?.observedAt):null,
  }))
  .handler(async ({ data }) => {
    const session = await requireDriver(data.token);
    const { recordLocation } = await import("./logistics/partners.server");
    return recordLocation(
      session.driverId,
      { lat: data.lat, lng: data.lng },
      { accuracy: data.accuracy, speed: data.speed, heading: data.heading,observedAt:data.observedAt },
    );
  });

/** Phases 3+4 — the rider's live offer (if any) plus their own record. */
export const getDriverDispatchFn = createServerFn({ method: "POST" })
  .inputValidator((data: { token: string }) => ({ token: str(data?.token) }))
  .handler(async ({ data }): Promise<{
    partner: DeliveryPartner | null;
    trip: import("./logistics/trips").RiderTrip | null;
    offer:
      | (DeliveryAssignment & {
          orderTotal: number;
          itemCount: number;
          area: string;
          payout: number;
          payoutReasons: string[];
          batchedOrders: number;
        })
      | null;
  }> => {
    const session = await requireDriver(data.token);
    const { sweepExpiredOffers } = await import("./logistics/dispatch.server");
    // Opportunistic timeout sweep — no external scheduler needed at launch.
    await sweepExpiredOffers();

    const { getPartner } = await import("./logistics/partners.server");
    const partner = await getPartner(session.driverId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("delivery_assignments")
      .select("*")
      .eq("driver_id", session.driverId)
      .eq("status", "OFFERED")
      .gt("expires_at", new Date().toISOString())
      .order("offered_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { activeTrip } = await import("./logistics/trips.server");
    const trip = await activeTrip(session.driverId);
    if (!row) return { partner, trip, offer: null };

    const { data: order } = await supabaseAdmin
      .from("app_orders").select("total, items, address").eq("id", row.order_id as string).maybeSingle();
    const items = (order?.items ?? []) as unknown[];

    const drop = row.drop_latitude != null
      ? { lat: row.drop_latitude as number, lng: row.drop_longitude as number } : null;
    const { quoteOrderPayout, batchMatesFor } = await import("./logistics/dispatch.server");
    const [payout, mates] = await Promise.all([
      quoteOrderPayout(row.order_id as string, Number(row.distance_meters ?? 0), drop),
      batchMatesFor(row.order_id as string),
    ]);

    return {
      partner,
      trip,
      offer: {
        id: row.id as string,
        orderId: row.order_id as string,
        driverId: row.driver_id as string,
        status: "OFFERED",
        attempt: row.attempt as number,
        distanceMeters: row.distance_meters as number | null,
        pickup: row.pickup_latitude != null
          ? { lat: row.pickup_latitude as number, lng: row.pickup_longitude as number } : null,
        drop,
        offeredAt: row.offered_at as string,
        expiresAt: row.expires_at as string,
        respondedAt: null,
        reason: null,
        orderTotal: Number(order?.total ?? 0),
        itemCount: items.length,
        /** Dynamic payout for this run (distance + peak/traffic/demand + batch bonus). */
        payout: payout.amount,
        payoutReasons: payout.reasons,
        batchedOrders: mates.length,
        // Coarse area only — the full address unlocks after acceptance.
        area: String(order?.address ?? "").split(",").slice(-2).join(",").trim(),
      },
    };
  });

export const respondToOfferFn = createServerFn({ method: "POST" })
  .inputValidator((data: { token: string; orderId: string; accept: boolean }) => ({
    token: str(data?.token),
    orderId: str(data?.orderId),
    accept: !!data?.accept,
  }))
  .handler(async ({ data }) => {
    const session = await requireDriver(data.token);
    const { acceptOffer, rejectOffer } = await import("./logistics/dispatch.server");
    if (data.accept) return acceptOffer(data.orderId, session.driverId);
    await rejectOffer(data.orderId, session.driverId);
    return { ok: true as const };
  });

// ----------------------------------------------------------------- admin ---

/** Phase 8 — control tower. */
export const getLogisticsDashboardFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ adminToken:z.string().min(1),from:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),to:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),driver:z.string().max(100).optional(),status:z.string().max(40).optional(),area:z.string().max(100).optional() }).parse(d))
  .handler(async ({data}):Promise<LogisticsDashboard> => {
    await requireAdmin(data.adminToken);
    const { listPartners }=await import("./logistics/partners.server");
    const { deliveryDateBounds,isDeliveryDelayed }=await import("./logistics/operations");
    const {supabaseAdmin:d}=await import("@/integrations/supabase/client.server");
    const {start,end}=deliveryDateBounds(data.from,data.to);
    let query=d.from("app_orders").select("id,status,customer_name,address,delivery_boy_id,created_at,delivery_speed,scheduled_date,scheduled_end").order("created_at",{ascending:false}).order("id",{ascending:false}).limit(100);
    if(start) query=query.gte("created_at",start);
    if(end) query=query.lt("created_at",end);
    if(data.driver) query=query.eq("delivery_boy_id",data.driver);
    if(data.status) query=query.eq("status",data.status);
    if(data.area) query=query.ilike("address",`%${data.area}%`);
    const [partners,stats,rows]=await Promise.all([listPartners(),d.rpc("delivery_operational_summary",{...(start?{p_from:start}:{}),...(end?{p_to:end}:{}),...(data.driver?{p_driver:data.driver}:{}),...(data.status?{p_status:data.status}:{}),...(data.area?{p_area:data.area}:{})}),query]);
    if(stats.error || rows.error) throw new Error("Could not load delivery operations");
    const counts=stats.data as unknown as {orders:{total:number;active:number;unassigned:number;completed:number;cancelled:number;delayed:number};partners:{online:number;available:number;busy:number;offline:number;on_break:number}};
    return {onlineDrivers:counts.partners.online,availableDrivers:counts.partners.available,busyDrivers:counts.partners.busy,offlineDrivers:counts.partners.offline,breakDrivers:counts.partners.on_break,ordersWaitingForDriver:counts.orders.unassigned,ordersInDelivery:counts.orders.active,deliveredToday:counts.orders.completed,cancelledOrders:counts.orders.cancelled,delayedOrders:counts.orders.delayed,totalOrders:counts.orders.total,averageDeliveryMinutes:null,partners,orders:(rows.data??[]).map(o=>({...o,delayed:isDeliveryDelayed(o)}))};
  });

/** Admin override — force-dispatch or re-dispatch an order. */
export const dispatchOrderFn = createServerFn({ method: "POST" })
  .inputValidator((data: { adminToken: string; orderId: string; release?: boolean }) => ({
    adminToken: str(data?.adminToken),
    orderId: str(data?.orderId),
    release: !!data?.release,
  }))
  .handler(async ({ data }) => {
    await requireAdmin(data.adminToken);
    const { offerOrder, releaseDriver } = await import("./logistics/dispatch.server");
    return data.release
      ? releaseDriver(data.orderId, "admin_reassign")
      : offerOrder(data.orderId);
  });

/** Admin: the full event trail for one order. */
export const listDeliveryEventsFn = createServerFn({ method: "POST" })
  .inputValidator((data: { adminToken: string; orderId: string }) => ({
    adminToken: str(data?.adminToken),
    orderId: str(data?.orderId),
  }))
  .handler(async ({ data }) => {
    await requireAdmin(data.adminToken);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin
      .from("delivery_events")
      .select("id, event_type, driver_id, payload, created_at")
      .eq("order_id", data.orderId)
      .order("created_at", { ascending: false })
      .limit(50);
    return (rows ?? []).map((r) => ({
      id: r.id as string,
      type: r.event_type as string,
      driverId: r.driver_id as string | null,
      createdAt: r.created_at as string,
    }));
  });

// -------------------------------------------------------------- customer ---

/** Phase 5 + 6 — live tracking for the order's own customer. */
export const trackOrderFn = createServerFn({ method: "POST" })
  .inputValidator((data: { token: string; orderId: string }) => ({
    token: str(data?.token),
    orderId: str(data?.orderId),
  }))
  .handler(async ({ data }): Promise<TrackingSnapshot | null> => {
    const { verifyCustomerToken } = await import("./auth-tokens.server");
    const session = verifyCustomerToken(data.token);
    if (!session) throw new Error("Please log in to track this order");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin
      .from("app_orders")
      .select("id, status, customer_phone, delivery_boy_id, updated_at")
      .eq("id", data.orderId)
      .maybeSingle();
    if (!order || order.customer_phone !== session.phone) return null;

    const status = order.status as string;
    if (status === "cancelled") return null;
    const driverId = order.delivery_boy_id as string | null;

    const stage: TrackingSnapshot["stage"] =
      status === "delivered" ? "delivered"
      : status === "out_for_delivery" ? "on_the_way"
      : driverId ? "driver_assigned"
      : "preparing";

    const { getPartner, hasFreshLocation } = await import("./logistics/partners.server");
    const partner = driverId ? await getPartner(driverId) : null;

    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const { data: assignment } = await sb
      .from("delivery_assignments")
      .select("pickup_latitude, pickup_longitude, drop_latitude, drop_longitude")
      .eq("order_id", data.orderId)
      .in("status", ["ACCEPTED", "COMPLETED"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const pickup = assignment?.pickup_latitude != null
      ? { lat: assignment.pickup_latitude as number, lng: assignment.pickup_longitude as number } : null;
    const drop = assignment?.drop_latitude != null
      ? { lat: assignment.drop_latitude as number, lng: assignment.drop_longitude as number } : null;

    // Live position is only exposed once the rider actually has the order.
    const showLive = stage === "on_the_way";
    const driverPoint = partner && showLive && hasFreshLocation(partner) ? partner.location : null;

    let route: TrackingSnapshot["route"] = null;
    if (driverPoint && drop) {
      const { getRoute } = await import("./logistics/directions.server");
      route = await getRoute(driverPoint, drop);
    }

    return {
      orderId: data.orderId,
      stage,
      driver: partner
        ? {
            name: partner.name,
            vehicleType: partner.vehicleType,
            rating: partner.rating,
            location: driverPoint,
            lastLocationAt: hasFreshLocation(partner) ? partner.lastLocationAt : partner.lastLocationAt,
          }
        : null,
      pickup,
      drop,
      route,
      etaMinutes: route && route.source !== "estimate" ? Math.max(1, Math.round(route.durationSeconds / 60)) : null,
      updatedAt: order.updated_at as string,
    };
  });
