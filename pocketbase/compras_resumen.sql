SELECT
  c.id,
  c.numero_ordinario,
  c.estado,
  c.presupuesto,
  c.unidad_requirente,
  c.comprador,
  c.subvencion,
  c.fecha_inicio,
  c.created,
  c.updated,
  CAST(COALESCE(o.total, 0) AS REAL) AS total_oc,
  CAST(COALESCE(o.cantidad, 0) AS INTEGER) AS n_oc,
  CAST(COALESCE(o.primera_fecha, '') AS TEXT) AS primera_oc_fecha,
  CAST(COALESCE(o.primera_creada, '') AS TEXT) AS primera_oc_creada,
  CAST(COALESCE(f.total, 0) AS REAL) AS total_facturas
FROM compras c
LEFT JOIN (
  SELECT compra, SUM(oc_valor) AS total, COUNT(id) AS cantidad,
         MIN(NULLIF(oc_fecha, '')) AS primera_fecha, MIN(created) AS primera_creada
  FROM ordenes_compra
  GROUP BY compra
) o ON o.compra = c.id
LEFT JOIN (
  SELECT compra, SUM(monto) AS total FROM facturas GROUP BY compra
) f ON f.compra = c.id
