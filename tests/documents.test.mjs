import test from 'node:test';import assert from 'node:assert/strict';
import {documentTotals,validateDocument,thaiBaht} from '../lib/document-model.mjs';
const input={type:'quotation',number:'QT20261028-001',date:'2026-10-28',customer:{name:'ลูกค้าทดสอบ',address:'กรุงเทพมหานคร'},items:[{description:'สินค้า',quantity:'2.5',price:'19.99'}],deposit:'10',payment:'bank'};
test('document totals use exact satang and round each decimal-quantity line once',()=>{const d=validateDocument(input);assert.deepEqual(d.totals,{lines:[4998],subtotal:4998,deposit:1000,total:3998});assert.equal(documentTotals([{quantity:'1.15',price:'0.10'}]).subtotal,12);});
test('document validation rejects invalid dates, missing customers, invalid money and excess deposits',()=>{for(const bad of [{...input,date:'2026-02-30'},{...input,customer:{name:'',address:''}},{...input,deposit:'9999'},{...input,items:[{description:'Test',quantity:'0',price:'1'}]},{...input,items:[{description:'Test',quantity:'1',price:'1.001'}]},{...input,number:'../bad'},{...input,type:'invoice'}])assert.throws(()=>validateDocument(bad));});
test('Thai amounts cover baht, satang and deposits correctly',()=>{assert.equal(thaiBaht(973000),'เก้าพันเจ็ดร้อยสามสิบบาทถ้วน');assert.equal(thaiBaht(100000),'หนึ่งพันบาทถ้วน');assert.equal(thaiBaht(0),'ศูนย์บาทถ้วน');assert.equal(thaiBaht(2125),'ยี่สิบเอ็ดบาทยี่สิบห้าสตางค์');});

test('documents always use the approved NS Labs signatory',()=>{assert.equal(validateDocument({...input,seller:{issuer:'Different name'}}).seller.issuer,'นายณัฏฐภัทร นิลสุวรรณ');});

test('the ID card number comes from the server setting when the form leaves it blank', () => {
  const saved = process.env.NS_LABS_ID_CARD;
  try {
    delete process.env.NS_LABS_ID_CARD;
    assert.equal(validateDocument(input).seller.idCard, '');
    process.env.NS_LABS_ID_CARD = '1234567890123';
    assert.equal(validateDocument(input).seller.idCard, '1234567890123');
    assert.equal(validateDocument({ ...input, seller: { idCard: '9-8765-43210-98-7' } }).seller.idCard, '9-8765-43210-98-7');
    assert.throws(() => validateDocument({ ...input, seller: { idCard: 'abc' } }), /ID card/);
  } finally { if (saved === undefined) delete process.env.NS_LABS_ID_CARD; else process.env.NS_LABS_ID_CARD = saved; }
});

test('receipts carry the electronic filing notice text', async () => {
  const { RECEIPT_E_FILING } = await import('../lib/document-pdf.mjs');
  assert.equal(RECEIPT_E_FILING, 'เอกสารนี้ได้จัดทำและส่งข้อมูลให้แก่กรมสรรพากรด้วยวิธีทางอิเล็กทรอนิกส์');
});

test('receipts carry the not-a-tax-invoice note', async () => {
  const { RECEIPT_NOT_TAX_INVOICE } = await import('../lib/document-pdf.mjs');
  assert.equal(RECEIPT_NOT_TAX_INVOICE, 'หมายเหตุ: ใบเสร็จฉบับนี้เป็นใบรับเงินสำหรับการซื้อขายทั่วไป ไม่ใช่ใบกำกับภาษีตามกฎหมาย VAT และไม่สามารถนำไปใช้หักภาษีได้');
});

test('Thai text wraps between words, keeping listed phrases whole', async () => {
  const { thaiWords, wrapWords } = await import('../lib/document-pdf.mjs');
  assert.deepEqual(thaiWords('ส่งข้อมูลให้แก่กรมสรรพากรด้วยวิธีทางอิเล็กทรอนิกส์').filter(w => ['กรมสรรพากร', 'อิเล็กทรอนิกส์'].includes(w)), ['กรมสรรพากร', 'อิเล็กทรอนิกส์']);
  assert.ok(thaiWords('เป็นใบรับเงินสำหรับการซื้อขาย').includes('สำหรับ'));
  // Fake measurement: one unit per character.
  const doc = { widthOfString: t => [...t].length };
  const lines = wrapWords(doc, 'ใบเสร็จฉบับนี้เป็นใบรับเงินสำหรับการซื้อขายทั่วไป', 20).split('\n');
  assert.ok(lines.length > 1);
  assert.equal(lines.join(''), 'ใบเสร็จฉบับนี้เป็นใบรับเงินสำหรับการซื้อขายทั่วไป');
  assert.ok(lines.every(l => !/^(รับ|หรับ)/.test(l)), 'no line starts in the middle of สำหรับ');
  assert.ok(lines.every(l => [...l].length <= 20));
  // A word wider than the line is split, and every piece still fits.
  assert.ok(wrapWords(doc, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 10).split('\n').every(l => l.length <= 10));
  assert.equal(wrapWords(doc, 'line one\nline two', 50), 'line one\nline two');
});

test('the signature is drawn unless the document is set to go without it', async () => {
  const { generateDocumentPdf } = await import('../lib/document-pdf.mjs');
  assert.equal(validateDocument(input).signature, true);
  assert.equal(validateDocument({ ...input, signature: false }).signature, false);
  for (const type of ['quotation', 'receipt']) {
    const signed = await generateDocumentPdf({ ...input, type }), blank = await generateDocumentPdf({ ...input, type, signature: false });
    assert.ok(blank.length < signed.length, type);
  }
});
