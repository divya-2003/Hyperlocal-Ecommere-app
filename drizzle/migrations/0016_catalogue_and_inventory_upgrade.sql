-- 1. Extend public.catalog_items with unified catalogue & stock tracking columns
ALTER TABLE public.catalog_items
  ADD COLUMN IF NOT EXISTS subcategory text,
  ADD COLUMN IF NOT EXISTS brand text,
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS barcode text,
  ADD COLUMN IF NOT EXISTS gst_percent numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS market_id uuid REFERENCES public.partner_markets(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reserved_stock integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sold_qty integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS batch_number text,
  ADD COLUMN IF NOT EXISTS low_stock_threshold integer NOT NULL DEFAULT 5;

CREATE UNIQUE INDEX IF NOT EXISTS catalog_items_sku_active_uidx
  ON public.catalog_items (lower(sku))
  WHERE is_deleted = false AND sku IS NOT NULL AND sku <> '';

CREATE UNIQUE INDEX IF NOT EXISTS catalog_items_barcode_active_uidx
  ON public.catalog_items (lower(barcode))
  WHERE is_deleted = false AND barcode IS NOT NULL AND barcode <> '';

CREATE INDEX IF NOT EXISTS catalog_items_market_id_idx
  ON public.catalog_items (market_id);

-- 2. Extend public.inventory_items with sold quantity, batch and expiry tracking
ALTER TABLE public.inventory_items
  ADD COLUMN IF NOT EXISTS sold_qty integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS batch_number text,
  ADD COLUMN IF NOT EXISTS expiry_date date;

-- 3. Catalog-level atomic reservations for products not yet split across partner_markets
CREATE TABLE IF NOT EXISTS public.catalog_stock_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id text NOT NULL,
  product_id text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'committed', 'released')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.catalog_stock_reservations TO service_role;
ALTER TABLE public.catalog_stock_reservations ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS catalog_stock_reservations_order_idx
  ON public.catalog_stock_reservations (order_id, status);
CREATE INDEX IF NOT EXISTS catalog_stock_reservations_product_idx
  ON public.catalog_stock_reservations (product_id, status);

-- 4. Seed any bundled starter products not yet in public.catalog_items (never overwrites existing rows)
INSERT INTO public.catalog_items (id, name, category, price, mrp, unit, stock, emoji, description, source, is_active)
VALUES
  ('p1', 'Andhra Avakaya Pickle', 'pickles', 180, 360, '250g jar', 32, '🥭', 'Traditional mango pickle from Ongole homes — fiery, oil-rich and sun-cured.', 'seed', true),
  ('p2', 'Guntur Red Chilli Powder', 'spice-powders', 140, 190, '200g pack', 60, '🌶️', 'Stone-ground Guntur chillies. Bright red, sharp heat.', 'seed', true),
  ('p3', 'Sambar Powder', 'spice-powders', 95, 130, '200g pack', 44, '🍲', 'House-roasted dal and spice blend.', 'seed', true),
  ('p4', 'Murukku (Hot)', 'local-snacks', 60, 80, '200g', 25, '🥨', 'Crunchy rice-flour murukku, fresh batch daily.', 'seed', true),
  ('p5', 'Mixture Namkeen', 'snacks', 80, 110, '250g', 50, '🥜', 'Spicy South Indian mixture with peanuts and curry leaves.', 'seed', true),
  ('p6', 'Maggi 2-Min Noodles', 'instant-food', 14, 18, '70g pack', 120, '🍜', 'Classic masala noodles.', 'seed', true),
  ('p7', 'Yippee Magic Masala', 'instant-food', 14, 18, '70g pack', 100, '🍝', 'Non-sticky long noodles.', 'seed', true),
  ('p8', 'Classmate Notebook 200pg', 'stationery', 75, 110, '1 unit', 40, '📒', 'Single-line ruled notebook.', 'seed', true),
  ('p9', 'Reynolds Ball Pen (Blue)', 'stationery', 10, 20, '1 unit', 200, '🖊️', 'Smooth writing classic.', 'seed', true),
  ('p10', 'Park Avenue Soap', 'grooming', 55, 75, '125g', 35, '🧼', 'Refreshing daily-use soap.', 'seed', true),
  ('p11', 'Gillette Razor', 'grooming', 45, 65, '1 unit', 28, '🪒', 'Disposable twin-blade razor.', 'seed', true),
  ('p12', 'Idli Dosa Batter', 'tiffin-batter', 60, 85, '1 kg pouch', 18, '🥞', 'Freshly ground rice and urad dal batter — same-day delivery.', 'seed', true),
  ('p13', 'Ragi Dosa Batter', 'tiffin-batter', 75, 100, '1 kg pouch', 12, '🌾', 'Wholesome ragi-based batter.', 'seed', true),
  ('p14', 'Camphor Cubes', 'pooja', 35, 50, '50g box', 70, '🪔', 'Pure camphor for daily aarti.', 'seed', true),
  ('p15', 'Agarbatti — Sandalwood', 'pooja', 40, 55, '20 sticks', 90, '🕉️', 'Long-lasting sandal fragrance.', 'seed', true),
  ('p16', 'Lemon Pickle', 'pickles', 150, 210, '250g jar', 22, '🍋', 'Tangy lemon pickle, less oil.', 'seed', true),
  ('p17', 'Banana Chips', 'local-snacks', 70, 95, '200g', 38, '🍌', 'Coconut-oil fried Kerala-style chips.', 'seed', true),
  ('p18', 'Lays Classic Salted', 'snacks', 20, 30, '52g', 80, '🥔', 'Crispy salted potato chips.', 'seed', true),
  ('p19', 'Bru Coffee Powder', 'beverages', 85, 140, '50g jar', 55, '☕', 'Rich, aromatic instant coffee — perfect morning brew.', 'seed', true),
  ('p20', 'Tetley Tea Powder', 'beverages', 95, 150, '250g pack', 48, '🍵', 'Premium tea powder for a refreshing cup every day.', 'seed', true),
  ('p21', 'Paracetamol 500mg', 'pharmacy', 25, 35, '10 tablets', 80, '💊', 'Fever and pain relief tablets. For OTC use as directed.', 'seed', true),
  ('p22', 'Dettol Antiseptic Liquid', 'pharmacy', 95, 130, '125ml', 40, '🧴', 'Trusted antiseptic for cuts, wounds and first aid.', 'seed', true),
  ('p23', 'Band-Aid Strips', 'pharmacy', 45, 60, '20 strips', 70, '🩹', 'Sterile adhesive bandages for minor cuts.', 'seed', true),
  ('p24', 'Digital Thermometer', 'pharmacy', 180, 250, '1 unit', 25, '🌡️', 'Fast and accurate body temperature reading.', 'seed', true),
  ('p25', 'ORS Hydration Powder', 'pharmacy', 22, 30, '21.8g sachet', 90, '🥤', 'Oral rehydration salts to restore electrolytes.', 'seed', true),
  ('p26', 'Vitamin C Tablets', 'pharmacy', 110, 150, '20 tablets', 50, '🍊', 'Immunity-boosting chewable vitamin C.', 'seed', true),
  ('p27', 'Hand Sanitizer Gel', 'pharmacy', 60, 85, '100ml', 65, '🧼', '70% alcohol gel that kills germs instantly.', 'seed', true),
  ('p28', 'Cough Syrup', 'pharmacy', 85, 115, '100ml', 35, '🍶', 'Soothing relief for dry and chesty cough.', 'seed', true),
  ('p29', 'Pain Relief Balm', 'pharmacy', 55, 75, '25g', 48, '🫙', 'Fast-acting balm for headaches and body pain.', 'seed', true),
  ('p30', 'Surgical Face Mask', 'pharmacy', 50, 80, '10 pack', 100, '😷', '3-ply disposable protective face masks.', 'seed', true),
  ('c1', 'Aloe Vera Face Gel', 'cosmetics', 149, 199, '100ml tube', 40, '🌿', 'Soothing aloe gel that hydrates, cools and calms skin after sun exposure.', 'seed', true),
  ('c2', 'Kajal Eyeliner', 'cosmetics', 129, 175, '1 stick', 55, '🖤', 'Intense black, smudge-proof kajal that lasts all day.', 'seed', true),
  ('c3', 'Tinted Lip Balm', 'cosmetics', 99, 140, '10ml', 60, '💋', 'Nourishing lip balm with a soft rosy tint for everyday wear.', 'seed', true),
  ('c4', 'Sunscreen SPF 50', 'cosmetics', 299, 399, '118ml', 35, '☀️', 'Lightweight, non-greasy broad spectrum UVA/UVB protection, water resistant.', 'seed', true),
  ('c5', 'Rose Water Face Mist', 'cosmetics', 159, 220, '100ml', 45, '🌹', 'Alcohol-free rose water mist to refresh and tone skin anytime.', 'seed', true)
ON CONFLICT (id) DO NOTHING;

-- 5. Upgrade atomic inventory reservation / commit / release so untracked items
--    never bypass stock validation and concurrent orders can never oversell.
CREATE OR REPLACE FUNCTION public.reserve_inventory(p_order_id text, p_items jsonb, p_actor text DEFAULT 'customer'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  it jsonb;
  v_pid text;
  v_qty integer;
  v_need integer;
  v_take integer;
  r record;
  c record;
  v_alloc jsonb := '[]'::jsonb;
BEGIN
  -- Idempotency: repeated calls for the same order never reserve twice.
  IF EXISTS (SELECT 1 FROM public.inventory_reservations WHERE order_id = p_order_id AND status = 'reserved')
     OR EXISTS (SELECT 1 FROM public.catalog_stock_reservations WHERE order_id = p_order_id AND status = 'reserved') THEN
    RETURN jsonb_build_object('ok', true, 'already', true);
  END IF;

  FOR it IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb))
  LOOP
    v_pid := it ->> 'product_id';
    v_qty := COALESCE((it ->> 'quantity')::int, 0);
    IF v_pid IS NULL OR v_qty <= 0 THEN CONTINUE; END IF;

    -- Path A: Product is tracked in partner/warehouse inventory_items
    IF EXISTS (SELECT 1 FROM public.inventory_items WHERE product_id = v_pid) THEN
      v_need := v_qty;
      FOR r IN
        SELECT i.id, i.market_id, i.product_name, i.current_stock, i.reserved_stock,
               (i.current_stock - i.reserved_stock) AS avail
        FROM public.inventory_items i
        JOIN public.partner_markets m ON m.id = i.market_id
        WHERE i.product_id = v_pid AND m.is_active = true AND (i.current_stock - i.reserved_stock) > 0
        ORDER BY (i.current_stock - i.reserved_stock) DESC
        FOR UPDATE OF i
      LOOP
        EXIT WHEN v_need <= 0;
        v_take := LEAST(v_need, r.avail);

        UPDATE public.inventory_items
          SET reserved_stock = reserved_stock + v_take, updated_at = now()
          WHERE id = r.id;

        INSERT INTO public.inventory_reservations (order_id, market_id, product_id, quantity)
        VALUES (p_order_id, r.market_id, v_pid, v_take);

        INSERT INTO public.inventory_transactions
          (inventory_item_id, market_id, product_id, product_name, old_quantity, new_quantity,
           old_reserved, new_reserved, reason, order_id, actor)
        VALUES (r.id, r.market_id, v_pid, r.product_name, r.current_stock, r.current_stock,
                r.reserved_stock, r.reserved_stock + v_take, 'reserve', p_order_id, p_actor);

        v_alloc := v_alloc || jsonb_build_object('product_id', v_pid, 'market_id', r.market_id, 'quantity', v_take);
        v_need := v_need - v_take;
      END LOOP;

      IF v_need > 0 THEN
        RAISE EXCEPTION 'Out of stock: % (short by %)', COALESCE(v_pid, 'item'), v_need;
      END IF;
    ELSE
      -- Path B: Product is in central catalog_items only — still enforce atomic reservation!
      SELECT id, name, stock, reserved_stock, is_active, is_deleted, expiry_date
        INTO c
        FROM public.catalog_items
        WHERE id = v_pid
        FOR UPDATE;

      IF NOT FOUND OR c.is_deleted OR NOT c.is_active THEN
        RAISE EXCEPTION 'Out of stock: % is no longer available', COALESCE(v_pid, 'item');
      END IF;

      IF c.expiry_date IS NOT NULL AND c.expiry_date < (now() AT TIME ZONE 'Asia/Kolkata')::date THEN
        RAISE EXCEPTION 'Out of stock: % has expired', COALESCE(c.name, v_pid);
      END IF;

      IF (c.stock - c.reserved_stock) < v_qty THEN
        RAISE EXCEPTION 'Out of stock: % (only % available)', COALESCE(c.name, v_pid), GREATEST(0, c.stock - c.reserved_stock);
      END IF;

      UPDATE public.catalog_items
        SET reserved_stock = reserved_stock + v_qty, updated_at = now()
        WHERE id = c.id;

      INSERT INTO public.catalog_stock_reservations (order_id, product_id, quantity, status)
      VALUES (p_order_id, c.id, v_qty, 'reserved');

      v_alloc := v_alloc || jsonb_build_object('product_id', c.id, 'market_id', null, 'quantity', v_qty);
    END IF;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'allocations', v_alloc);
END;
$function$;

CREATE OR REPLACE FUNCTION public.commit_inventory(p_order_id text, p_actor text DEFAULT 'system'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r record;
  v record;
  cr record;
BEGIN
  -- 1. Commit per-store warehouse reservations
  FOR r IN
    SELECT * FROM public.inventory_reservations WHERE order_id = p_order_id AND status = 'reserved' FOR UPDATE
  LOOP
    SELECT * INTO v FROM public.inventory_items
      WHERE market_id = r.market_id AND product_id = r.product_id FOR UPDATE;
    IF FOUND THEN
      UPDATE public.inventory_items
        SET current_stock = GREATEST(0, current_stock - r.quantity),
            reserved_stock = GREATEST(0, reserved_stock - r.quantity),
            sold_qty = sold_qty + r.quantity,
            updated_at = now()
        WHERE id = v.id;

      INSERT INTO public.inventory_transactions
        (inventory_item_id, market_id, product_id, product_name, old_quantity, new_quantity,
         old_reserved, new_reserved, reason, order_id, actor)
      VALUES (v.id, v.market_id, v.product_id, v.product_name, v.current_stock,
              GREATEST(0, v.current_stock - r.quantity), v.reserved_stock,
              GREATEST(0, v.reserved_stock - r.quantity), 'deliver', p_order_id, p_actor);
    END IF;

    UPDATE public.inventory_reservations SET status = 'committed', updated_at = now() WHERE id = r.id;
  END LOOP;

  -- 2. Commit central catalog reservations
  FOR cr IN
    SELECT * FROM public.catalog_stock_reservations WHERE order_id = p_order_id AND status = 'reserved' FOR UPDATE
  LOOP
    UPDATE public.catalog_items
      SET stock = GREATEST(0, stock - cr.quantity),
          reserved_stock = GREATEST(0, reserved_stock - cr.quantity),
          sold_qty = sold_qty + cr.quantity,
          updated_at = now()
      WHERE id = cr.product_id;

    UPDATE public.catalog_stock_reservations SET status = 'committed', updated_at = now() WHERE id = cr.id;
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.release_inventory(p_order_id text, p_actor text DEFAULT 'system'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r record;
  v record;
  cr record;
BEGIN
  -- 1. Release per-store warehouse reservations
  FOR r IN
    SELECT * FROM public.inventory_reservations WHERE order_id = p_order_id AND status = 'reserved' FOR UPDATE
  LOOP
    SELECT * INTO v FROM public.inventory_items
      WHERE market_id = r.market_id AND product_id = r.product_id FOR UPDATE;
    IF FOUND THEN
      UPDATE public.inventory_items
        SET reserved_stock = GREATEST(0, reserved_stock - r.quantity), updated_at = now()
        WHERE id = v.id;

      INSERT INTO public.inventory_transactions
        (inventory_item_id, market_id, product_id, product_name, old_quantity, new_quantity,
         old_reserved, new_reserved, reason, order_id, actor)
      VALUES (v.id, v.market_id, v.product_id, v.product_name, v.current_stock, v.current_stock,
              v.reserved_stock, GREATEST(0, v.reserved_stock - r.quantity), 'release', p_order_id, p_actor);
    END IF;

    UPDATE public.inventory_reservations SET status = 'released', updated_at = now() WHERE id = r.id;
  END LOOP;

  -- 2. Release central catalog reservations
  FOR cr IN
    SELECT * FROM public.catalog_stock_reservations WHERE order_id = p_order_id AND status = 'reserved' FOR UPDATE
  LOOP
    UPDATE public.catalog_items
      SET reserved_stock = GREATEST(0, reserved_stock - cr.quantity), updated_at = now()
      WHERE id = cr.product_id;

    UPDATE public.catalog_stock_reservations SET status = 'released', updated_at = now() WHERE id = cr.id;
  END LOOP;
END;
$function$;