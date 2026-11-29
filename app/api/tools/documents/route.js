import {requireProductUser} from '../../../../lib/product-auth.mjs';
import {listDocuments} from '../../../../lib/document-store.mjs';
import {json,failure} from '../../../../lib/http.mjs';
export const dynamic='force-dynamic';
export async function GET(request){try{await requireProductUser();const p=new URL(request.url).searchParams;return json(await listDocuments({type:p.get('type')||'',query:p.get('q')||''}));}catch(e){return failure(e);}}
