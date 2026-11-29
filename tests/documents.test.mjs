import test from 'node:test';import assert from 'node:assert/strict';
import {documentTotals,validateDocument,thaiBaht} from '../lib/document-model.mjs';
const input={type:'quotation',number:'QT20261028-001',date:'2026-10-28',customer:{name:'ลูกค้าทดสอบ',address:'กรุงเทพมหานคร'},items:[{description:'สินค้า',quantity:'2.5',price:'19.99'}],deposit:'10',payment:'bank'};
test('document totals use exact satang and round each decimal-quantity line once',()=>{const d=validateDocument(input);assert.deepEqual(d.totals,{lines:[4998],subtotal:4998,deposit:1000,total:3998});assert.equal(documentTotals([{quantity:'1.15',price:'0.10'}]).subtotal,12);});
test('document validation rejects invalid dates, missing customers, invalid money and excess deposits',()=>{for(const bad of [{...input,date:'2026-02-30'},{...input,customer:{name:'',address:''}},{...input,deposit:'9999'},{...input,items:[{description:'Test',quantity:'0',price:'1'}]},{...input,items:[{description:'Test',quantity:'1',price:'1.001'}]},{...input,number:'../bad'},{...input,type:'invoice'}])assert.throws(()=>validateDocument(bad));});
test('Thai amounts cover baht, satang and deposits correctly',()=>{assert.equal(thaiBaht(973000),'เก้าพันเจ็ดร้อยสามสิบบาทถ้วน');assert.equal(thaiBaht(100000),'หนึ่งพันบาทถ้วน');assert.equal(thaiBaht(0),'ศูนย์บาทถ้วน');assert.equal(thaiBaht(2125),'ยี่สิบเอ็ดบาทยี่สิบห้าสตางค์');});

test('documents always use the approved NS Labs signatory',()=>{assert.equal(validateDocument({...input,seller:{issuer:'Different name'}}).seller.issuer,'นายณัฏฐภัทร นิลสุวรรณ');});

test('receipts carry the electronic filing notice text', async () => {
  const { RECEIPT_E_FILING } = await import('../lib/document-pdf.mjs');
  assert.equal(RECEIPT_E_FILING, 'เอกสารนี้ได้จัดทำและส่งข้อมูลให้แก่กรมสรรพากรด้วยวิธีทางอิเล็กทรอนิกส์');
});

test('receipts carry the not-a-tax-invoice note', async () => {
  const { RECEIPT_NOT_TAX_INVOICE } = await import('../lib/document-pdf.mjs');
  assert.equal(RECEIPT_NOT_TAX_INVOICE, 'หมายเหตุ: ใบเสร็จฉบับนี้เป็นใบรับเงินสำหรับการซื้อขายทั่วไป ไม่ใช่ใบกำกับภาษีตามกฎหมาย VAT และไม่สามารถนำไปใช้หักภาษีได้');
});
