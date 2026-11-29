import {requireProductUser} from '../../../../../lib/product-auth.mjs';
import {documentInput} from '../../../../../lib/document-store.mjs';
import {json,failure} from '../../../../../lib/http.mjs';
export const dynamic='force-dynamic';
export async function GET(request,{params}){try{await requireProductUser();return json({input:await documentInput((await params).id)});}catch(e){return failure(e);}}
