import {requireProductUser} from '../../../../../lib/product-auth.mjs';
import {nextNumber} from '../../../../../lib/document-store.mjs';
import {json,failure} from '../../../../../lib/http.mjs';
export const dynamic='force-dynamic';
export async function GET(request){try{await requireProductUser();const p=new URL(request.url).searchParams;return json({number:await nextNumber(p.get('type')||'',p.get('date')||'')});}catch(e){return failure(e);}}
