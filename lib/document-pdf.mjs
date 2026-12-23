import PDFDocument from 'pdfkit';
import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {validateDocument,thaiBaht} from './document-model.mjs';
export const RECEIPT_NOT_TAX_INVOICE='หมายเหตุ: ใบเสร็จฉบับนี้เป็นใบรับเงินสำหรับการซื้อขายทั่วไป ไม่ใช่ใบกำกับภาษีตามกฎหมาย VAT และไม่สามารถนำไปใช้หักภาษีได้';
export const RECEIPT_E_FILING='เอกสารนี้ได้จัดทำและส่งข้อมูลให้แก่กรมสรรพากรด้วยวิธีทางอิเล็กทรอนิกส์';
const money=cents=>(cents/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
// Thai has no spaces between words, so PDFKit would break lines inside words ("สำห|รับ"). Lines are built here
// from whole words (Intl.Segmenter), measured in the current font and size; a word wider than the whole line is
// split between grapheme clusters as a last resort, never inside a Thai character cluster.
const words=new Intl.Segmenter('th',{granularity:'word'}),graphemes=new Intl.Segmenter('th',{granularity:'grapheme'});
// Phrases the segmenter splits but that read badly across two lines.
const KEEP=['กรมสรรพากร','ใบกำกับภาษี','ใบเสร็จรับเงิน','นำไปใช้','ไม่สามารถ','อิเล็กทรอนิกส์'];
export function thaiWords(text){
 const parts=[...words.segment(text)].map(s=>s.segment),out=[];
 for(let i=0;i<parts.length;i++){
  let joined=parts[i],end=i;
  for(let j=i+1;j<parts.length&&KEEP.some(k=>k.startsWith(joined+parts[j])||k===joined);j++){if(KEEP.includes(joined))break;joined+=parts[j];if(KEEP.includes(joined))end=j;}
  if(end>i){out.push(parts.slice(i,end+1).join(''));i=end;}else out.push(parts[i]);
 }
 return out;
}
export function wrapWords(doc,value,width){
 const limit=width-0.5,fits=t=>doc.widthOfString(t)<=limit;
 return String(value).split('\n').map(paragraph=>{
  const lines=[];let line='';
  for(const segment of thaiWords(paragraph)){
   if(fits(line+segment)){line+=segment;continue;}
   if(line.trim())lines.push(line.trimEnd());
   line=segment.trimStart();
   if(!fits(line)){let part='';for(const {segment:g} of graphemes.segment(line)){if(part&&!fits(part+g)){lines.push(part);part='';}part+=g;}line=part;}
  }
  lines.push(line);return lines.join('\n');
 }).join('\n');
}
export async function generateDocumentPdf(input){
 const data=validateDocument(input),root=process.cwd();
 const signature=JSON.parse(await readFile(join(root,'assets/signatures/ns-labs.json'),'utf8'));
 const doc=new PDFDocument({size:'A4',margin:28,font:join(root,'assets/fonts/Sarabun-Regular.ttf'),info:{Title:`${data.type==='quotation'?'Quotation':'Receipt'} ${data.number}`,Author:'NS Labs',Subject:'Customer document'},autoFirstPage:false});
 doc.registerFont('Regular',join(root,'assets/fonts/Sarabun-Regular.ttf'));doc.registerFont('Bold',join(root,'assets/fonts/Sarabun-Bold.ttf'));
 const chunks=[];const output=new Promise((resolve,reject)=>{doc.on('data',c=>chunks.push(c));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);});
 const x=28,w=539,red='#963b3b',cols=[30,65,190,45,40,80,89];
 function text(value,px,py,width,size=9,bold=false,align='left'){doc.font(bold?'Bold':'Regular').fontSize(size).fillColor('#111').text(wrapWords(doc,value,width),px,py,{width,align,lineGap:1});}
 function height(value,width,size=9){doc.font('Regular').fontSize(size);return doc.heightOfString(wrapWords(doc,value,width),{width,lineGap:1});}
 function rect(px,py,width,h,fill=null){doc.lineWidth(.6).strokeColor('#444');if(fill)doc.rect(px,py,width,h).fillAndStroke(fill,'#444');else doc.rect(px,py,width,h).stroke();}
 function header(pageNumber){
  doc.addPage();doc.image(join(root,'public/logo-black.png'),x,32,{fit:[104,64]});
  const nameSize=height(data.seller.name,320,17)>24?13:17;
  text(data.seller.name,148,26,320,nameSize,true);const addressY=26+height(data.seller.name,320,nameSize)+6;
  text(data.seller.address,148,addressY,330,9);let contactY=addressY+height(data.seller.address,330,9)+7;
  // The owner's ID card number, under the address.
  if(data.seller.idCard){text(`เลขบัตรประชาชน ${data.seller.idCard}`,148,contactY-3,330,9);contactY+=13;}
  text(`โทร: ${data.seller.phone}   Email: ${data.seller.email}`,148,contactY,380,8);
  const titleY=Math.max(130,contactY+(data.type==='receipt'?32:20));
  rect(475,25,92,20);text(data.copy?'สำเนา / COPY':'ต้นฉบับ / ORIGINAL',477,29,88,8,false,'center');
  if(data.type==='receipt')text('ใบเสร็จรับเงิน ไม่ใช่ใบกำกับภาษี',148,contactY+15,360,8);
  doc.lineWidth(1.5).strokeColor(red).roundedRect(180,titleY,235,43,6).stroke();
  text(data.type==='quotation'?'ใบเสนอราคา':'ใบเสร็จรับเงิน',184,titleY+3,227,16,true,'center');text(data.type==='quotation'?'QUOTATION':'RECEIPT',184,titleY+24,227,10,true,'center');
  // Receipt notes sit in the top-right column under the ORIGINAL box: the not-a-tax-invoice note in a box,
  // then the electronic filing notice. The customer and number block moves down if they run long.
  let notesBottom=0;
  if(data.type==='receipt'){
   const nx=430,nw=137,boxH=height(RECEIPT_NOT_TAX_INVOICE,nw-12,7.5)+10;
   rect(nx,52,nw,boxH);text(RECEIPT_NOT_TAX_INVOICE,nx+6,57,nw-12,7.5);
   const ey=52+boxH+5;text(RECEIPT_E_FILING,nx,ey,nw,7);notesBottom=ey+height(RECEIPT_E_FILING,nw,7);
  }
  const customerY=Math.max(titleY+58,notesBottom+8);
  text('นามลูกค้า / Customer',x,customerY,115,9);text(data.customer.name,145,customerY-2,260,10,true);
  const nameHeight=Math.max(16,height(data.customer.name,260,10));let y=customerY+nameHeight+3;
  if(pageNumber===1){text('ที่อยู่ / Address',x,y,110,9);text(data.customer.address,145,y,250,9);y+=Math.max(28,height(data.customer.address,250))+8;}
  text(`เลขที่ / No.  ${data.number}`,420,customerY,147,10,true);
  const [year,month,day]=data.date.split('-');text(`วันที่ / Date  ${day}/${month}/${Number(year)+543}`,420,customerY+20,147,9);
  text(`โทร / Tel.  ${data.customer.phone||'-'}`,420,customerY+41,147,8);
  if(pageNumber===1){text(`เลขผู้เสียภาษี / Tax ID: ${data.customer.taxId||'-'}`,x,y,350,9);y+=20;
  text(data.customer.headOffice?'[X] สำนักงานใหญ่ / Head office':`สาขาที่ / Branch: ${data.customer.branch||'-'}`,x,y,400,9);y+=23;}else y=Math.max(y,customerY+58);
  text(`หน้า / Page ${pageNumber}`,477,y-15,90,7,false,'right');
  const labels=['ลำดับ','รหัสสินค้า\nSKU','รายละเอียด\nDescription','จำนวน\nQty','หน่วย\nUnit','ราคา/หน่วย\nUnit price','จำนวนเงิน\nAmount'];let px=x;
  labels.forEach((label,i)=>{rect(px,y,cols[i],36,red);doc.fillColor('#fff').font('Bold').fontSize(7.5).text(label,px+3,y+4,{width:cols[i]-6,align:'center',lineGap:0});px+=cols[i];});return y+36;
 }
 function row(item,index,y,h){const values=[index+1,item.sku||'-',item.description,Number(item.quantity).toFixed(2),item.unit,money(Number(item.price)*100),money(data.totals.lines[index])];let px=x;
  values.forEach((v,i)=>{rect(px,y,cols[i],h);text(v,px+4,y+4,cols[i]-8,8.5,false,i===2?'left':i>=3&&i!==4?'right':'center');px+=cols[i];});
 }
 function footer(y){
  const totalsX=365,totalsW=202;const values=[['รวมเงิน / TOTAL AMOUNT',data.totals.subtotal],['หักเงินมัดจำ / DEPOSIT',data.totals.deposit],['หลังหักมัดจำ / AFTER DEPOSIT',data.totals.total],['ยอดเงินสุทธิ / GRAND TOTAL',data.totals.total]];
  values.forEach(([label,amount],i)=>{rect(totalsX,y+i*29,totalsW,29,i===3?'#f5eeee':null);text(label,totalsX+5,y+i*29+8,118,8,i===3);text(money(amount),totalsX+122,y+i*29+8,75,9,i===3,'right');});
  rect(x,y,328,40,'#f6f6f6');text(`ตัวอักษร: (${thaiBaht(data.totals.total)})`,x+10,y+10,308,9);
  text('การชำระเงิน / Conditions of Payments',x+7,y+56,320,10,true);
  text(`${data.payment==='cash'?'[X]':'[ ]'} เงินสด / Cash`,x+17,y+76,310,9);
  text(`${data.payment==='bank'?'[X]':'[ ]'} ธนาคาร / Bank: ${data.seller.bank}`,x+17,y+92,310,9);
  const bankH=Math.max(16,height(data.seller.bank,240));
  text(`${data.payment==='other'?'[X]':'[ ]'} อื่น ๆ / Other: ${data.paymentOther}`,x+17,y+94+bankH,310,9);
  if(data.notes)text(`หมายเหตุ / Notes: ${data.notes}`,x+7,y+115+bankH,320,8);
  const labels=data.type==='quotation'?['ผู้สั่งซื้อสินค้า / Customer','ผู้อนุมัติ / Approved by','ผู้ออก / Issued by']:['ผู้รับสินค้า / Received by','ผู้ส่งสินค้า / Delivered by','ผู้รับเงิน / Received payment'];
  const sy=735,boxW=(w-12)/3;labels.forEach((label,i)=>{
   const bx=x+i*(boxW+6),signed=i===2||(data.type==='receipt'&&i===1);
   rect(bx,sy,boxW,77);text(label,bx+5,sy+7,boxW-10,8,true);
   // Without a signature the printed name, date and line stay, so the document can be signed by hand.
   if(signed&&data.signature){
    const scale=23/signature.height,sx=bx+(boxW-signature.width*scale)/2;
    doc.save();for(const [px,py,length,opacity] of signature.runs)doc.fillColor('#173b75').fillOpacity(opacity).rect(sx+px*scale,sy+15+py*scale,length*scale,scale).fill();doc.restore();
   }
   doc.lineWidth(.4).strokeColor('#999').moveTo(bx+14,sy+38).lineTo(bx+boxW-14,sy+38).stroke();
   text(signed?`( ${data.seller.issuer} )`:'(........................................)',bx+7,sy+42,boxW-14,8,false,'center');
   const [year,month,day]=data.date.split('-');text(signed?`วันที่ / Date ${day}/${month}/${Number(year)+543}`:'วันที่ / Date ....... / ....... / ..........',bx+7,sy+62,boxW-14,7);
  });
 }
 let page=1,y=header(page);data.items.forEach((item,index)=>{const h=Math.max(20,height(item.description,cols[2]-8,8.5)+8,height(item.sku,cols[1]-8,8.5)+8,height(item.unit,cols[4]-8,8.5)+8);
  if(y+h>520){text('ต่อหน้าถัดไป / Continued on next page',x,555,w,9,false,'right');y=header(++page);if(y+h>520)throw Object.assign(new Error('Business details or an item description is too long for this template. Shorten the text and try again.'),{status:400});}
  row(item,index,y,h);y+=h;
 });
 if(y>520){y=header(++page);}if(y<520){let px=x;cols.forEach(c=>{rect(px,y,c,520-y);px+=c;});}
 footer(530);doc.end();return output;
}
