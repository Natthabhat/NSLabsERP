import {requireProductUser} from '../../../../../../lib/product-auth.mjs';
import {documentPdf} from '../../../../../../lib/document-store.mjs';
import {failure} from '../../../../../../lib/http.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// The PDF exactly as it was downloaded when the document was saved.
export async function GET(request,{params}){try{await requireProductUser();const {pdf,filename}=await documentPdf((await params).id);return new Response(new Uint8Array(pdf),{headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${filename}"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}catch(e){return failure(e);}}
