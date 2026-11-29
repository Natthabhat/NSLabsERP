import { database } from './database.mjs';
import { validateDocument } from './document-model.mjs';
import { AppError } from './security.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const PREFIX = { quotation: 'QT', receipt: 'NS' };
export function documentId(value) { if (typeof value !== 'string' || !uuid.test(value)) throw new AppError('Document not found.', 404); return value; }

// Saves the downloaded PDF with the form input. The same type and number replaces the earlier copy.
export async function saveDocument(input, pdf, pool = database()) {
  const doc = validateDocument(input);
  const row = (await pool.query(`INSERT INTO erp_web.documents(doc_type,number,doc_date,customer_name,total_cents,input,pdf) VALUES($1,$2,$3,$4,$5,$6,$7)
    ON CONFLICT(doc_type,number) DO UPDATE SET doc_date=excluded.doc_date,customer_name=excluded.customer_name,total_cents=excluded.total_cents,input=excluded.input,pdf=excluded.pdf,updated_at=now()
    RETURNING id,(xmax<>0) AS replaced`, [doc.type, doc.number, doc.date, doc.customer.name, doc.totals.total, input, Buffer.from(pdf)])).rows[0];
  return { id: row.id, replaced: row.replaced };
}
export async function listDocuments({ type = '', query = '' } = {}, pool = database()) {
  if (type && !PREFIX[type]) throw new AppError('Unknown document type.', 400);
  const q = String(query).trim().slice(0, 100);
  const rows = (await pool.query(`SELECT id,doc_type AS type,number,to_char(doc_date,'YYYY-MM-DD') AS date,customer_name AS customer,total_cents AS "totalCents",octet_length(pdf) AS size,updated_at AS "savedAt"
    FROM erp_web.documents WHERE ($1='' OR doc_type=$1) AND ($2='' OR position(lower($2) in lower(number||' '||customer_name))>0)
    ORDER BY doc_date DESC,updated_at DESC LIMIT 501`, [type, q])).rows;
  return { documents: rows.slice(0, 500).map(r => ({ ...r, totalCents: Number(r.totalCents) })), truncated: rows.length > 500 };
}
export async function documentPdf(id, pool = database()) {
  const row = (await pool.query('SELECT doc_type,number,pdf FROM erp_web.documents WHERE id=$1', [documentId(id)])).rows[0];
  if (!row) throw new AppError('Document not found.', 404);
  return { pdf: row.pdf, filename: `${row.doc_type}-${row.number.replace(/[^A-Za-z0-9_-]/g, '-')}.pdf` };
}
export async function documentInput(id, pool = database()) {
  const row = (await pool.query('SELECT input FROM erp_web.documents WHERE id=$1', [documentId(id)])).rows[0];
  if (!row) throw new AppError('Document not found.', 404);
  return row.input;
}
// Next free number for a type and date, e.g. QT20261129-003 after -001 and -002.
export function nextNumberFrom(type, date, numbers) {
  if (!PREFIX[type] || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new AppError('Invalid type or date.', 400);
  const base = `${PREFIX[type]}${date.replaceAll('-', '')}-`;
  const used = numbers.map(n => (String(n).startsWith(base) ? Number(String(n).slice(base.length)) : NaN)).filter(Number.isSafeInteger);
  return base + String(used.length ? Math.max(...used) + 1 : 1).padStart(3, '0');
}
export async function nextNumber(type, date, pool = database()) {
  const numbers = PREFIX[type] ? (await pool.query('SELECT number FROM erp_web.documents WHERE doc_type=$1 AND number LIKE $2', [type, `${PREFIX[type]}${String(date).replaceAll('-', '')}-%`])).rows.map(r => r.number) : [];
  return nextNumberFrom(type, date, numbers);
}
