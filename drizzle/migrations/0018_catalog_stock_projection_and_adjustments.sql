CREATE OR REPLACE VIEW public.catalog_stock_projection WITH (security_invoker=true) AS
SELECT c.id,c.name,c.category,c.price,c.is_active,c.is_deleted,
 CASE WHEN count(i.id)>0 THEN coalesce(sum(i.current_stock) FILTER(WHERE m.is_active AND (i.expiry_date IS NULL OR i.expiry_date>=(now() AT TIME ZONE 'Asia/Kolkata')::date)),0)::integer ELSE c.stock END physical_stock,
 CASE WHEN count(i.id)>0 THEN coalesce(sum(i.reserved_stock) FILTER(WHERE m.is_active AND (i.expiry_date IS NULL OR i.expiry_date>=(now() AT TIME ZONE 'Asia/Kolkata')::date)),0)::integer ELSE c.reserved_stock END reserved_stock,
 CASE WHEN count(i.id)>0 THEN coalesce(sum(i.sold_qty),0)::integer ELSE c.sold_qty END sold_qty,
 CASE WHEN count(i.id)>0 THEN coalesce(sum(greatest(0,i.current_stock-i.reserved_stock)) FILTER(WHERE m.is_active AND (i.expiry_date IS NULL OR i.expiry_date>=(now() AT TIME ZONE 'Asia/Kolkata')::date)),0)::integer ELSE greatest(0,c.stock-c.reserved_stock) END available_stock,
 count(i.id)>0 warehouse_tracked
FROM public.catalog_items c LEFT JOIN public.inventory_items i ON i.product_id=c.id LEFT JOIN public.partner_markets m ON m.id=i.market_id GROUP BY c.id;
GRANT SELECT ON public.catalog_stock_projection TO service_role;

CREATE OR REPLACE FUNCTION public.adjust_inventory_stock(p_id uuid,p_delta integer,p_reason text,p_actor text) RETURNS public.inventory_items LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old_row public.inventory_items%ROWTYPE; new_row public.inventory_items%ROWTYPE;
BEGIN
 SELECT * INTO old_row FROM inventory_items WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Inventory record not found'; END IF;
 IF old_row.current_stock+p_delta<old_row.reserved_stock THEN RAISE EXCEPTION 'Cannot reduce physical stock below reserved stock'; END IF;
 UPDATE inventory_items SET current_stock=current_stock+p_delta,updated_at=now() WHERE id=p_id RETURNING * INTO new_row;
 INSERT INTO inventory_transactions(inventory_item_id,market_id,product_id,product_name,old_quantity,new_quantity,old_reserved,new_reserved,reason,actor) VALUES(old_row.id,old_row.market_id,old_row.product_id,old_row.product_name,old_row.current_stock,new_row.current_stock,old_row.reserved_stock,new_row.reserved_stock,coalesce(nullif(trim(p_reason),''),'manual_adjustment'),p_actor);
 RETURN new_row;
END $$;
REVOKE ALL ON FUNCTION public.adjust_inventory_stock(uuid,integer,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_inventory_stock(uuid,integer,text,text) TO service_role;