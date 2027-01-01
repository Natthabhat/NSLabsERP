import { loadPgModule, lockPgRecord } from './pg-store.mjs';
import { loadStLogData } from './st-log-links.mjs';
import { missingUnits } from './st-log-auto.mjs';
import { AppError, fingerprint } from './security.mjs';

// Order units that only become unrecorded because row `id` goes away. Automatic rows are already recorded in
// st_log_auto, so this finds something only for hand-entered rows paired with an imported order.
export function unitsToBlock(data, autoUnits, id) {
  const key = m => `${m.line.platform}|${m.line.orderId}|${m.line.lineKey}|${m.unit}`;
  const before = new Set(missingUnits(data, autoUnits).map(key));
  return missingUnits({ ...data, rows: data.rows.filter(r => r.id !== id) }, autoUnits).filter(m => !before.has(key(m)));
}

// Deletes one ST log row, keeps its values in erp_web.edits, and stops the daily refresh from adding it back.
export async function deleteStLogRow(pool, actor, request) {
  if (!request || !/^[-a-zA-Z0-9]{16,80}$/.test(request.operationId || '') || !Number.isSafeInteger(request.row) || request.row < 1 || typeof request.token !== 'string') throw new AppError('Invalid delete request.');
  const config = await loadPgModule(pool, request.tab);
  if (config.table !== 'st_sales_log') throw new AppError('Only ST Log entries can be deleted.');
  const digest = fingerprint(request), client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [actor + ':' + request.operationId]);
    const prior = (await client.query('SELECT digest,result FROM erp_web.edits WHERE actor=$1 AND operation_id=$2', [actor, request.operationId])).rows[0];
    if (prior) { if (prior.digest !== digest) throw new AppError('Request identifier already used.', 409); await client.query('COMMIT'); return prior.result; }
    // Same lock as the automatic rows, so a refresh cannot run between the delete and the block.
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('st-log-auto',0))");
    const { version, ...record } = await lockPgRecord(client, config, request.row, request.token);
    const autoUnits = (await client.query('SELECT platform,order_id,line_key,unit,log_id FROM erp_web.st_log_auto')).rows;
    for (const { line, unit } of unitsToBlock(await loadStLogData(client), autoUnits, request.row))
      await client.query("INSERT INTO erp_web.st_log_auto(platform,order_id,line_key,unit,log_id,price_basis) VALUES($1,$2,$3,$4,$5,'deleted')", [line.platform, line.orderId, line.lineKey, unit, request.row]);
    await client.query('DELETE FROM public.st_sales_log WHERE id=$1', [request.row]);
    const result = { deleted: true, row: request.row };
    await client.query('INSERT INTO erp_web.edits(actor,operation_id,digest,table_name,record_id,column_name,old_value,new_value,result) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,NULL,$8::jsonb)', [actor, request.operationId, digest, config.table, request.row, 'delete', JSON.stringify(record), JSON.stringify(result)]);
    await client.query('COMMIT');
    return result;
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
  finally { client.release(); }
}
