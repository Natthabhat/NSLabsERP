'use client';
import {useEffect,useState} from 'react';
import {Download,FolderOpen,Search,History,X} from 'lucide-react';
const money=n=>new Intl.NumberFormat('en-TH',{style:'currency',currency:'THB'}).format(n/100);
const when=v=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(v));
// Saved quotations and receipts: download the original PDF again or open the document in the form.
export default function DocumentHistory({refresh,onOpen,disabled}){
 const [type,setType]=useState(''),[query,setQuery]=useState(''),[data,setData]=useState(null),[error,setError]=useState(''),[opening,setOpening]=useState('');
 useEffect(()=>{let active=true;const timer=setTimeout(()=>{fetch(`/api/tools/documents?type=${type}&q=${encodeURIComponent(query)}`,{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Could not load the history.');return d;}).then(d=>{if(active){setData(d);setError('');}}).catch(e=>active&&setError(e.message));},query?250:0);return()=>{active=false;clearTimeout(timer);};},[type,query,refresh]);
 async function open(id){setOpening(id);setError('');try{const r=await fetch(`/api/tools/documents/${id}`,{cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error||'Could not open the document.');onOpen(d.input);}catch(e){setError(e.message);}finally{setOpening('');}}
 const docs=data?.documents||[];
 return <section className="tools-panel tools-history"><div className="tools-panel-heading"><div><h2><History size={18}/>Document history</h2><p>Every quotation and receipt you download is saved here. Download the original PDF again, or open it in the form to edit or reuse.</p></div></div>
  <div className="tools-history-toolbar"><div className="tools-history-types" role="tablist" aria-label="Document type filter">{[['','All'],['quotation','Quotations'],['receipt','Receipts']].map(([v,l])=><button type="button" key={v||'all'} role="tab" aria-selected={type===v} onClick={()=>setType(v)}>{l}</button>)}</div><label className="shopee-search"><Search size={16}/><input aria-label="Search documents" placeholder="Search number or customer" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" aria-label="Clear search" onClick={()=>setQuery('')}><X size={14}/></button>}</label></div>
  {error&&<p className="tools-error" role="alert">{error}</p>}
  {!data?<p className="tools-history-empty">Loading saved documents…</p>:!docs.length?<p className="tools-history-empty">{query||type?'No saved documents match.':'No saved documents yet. Use Generate & download PDF to save one.'}</p>:
  <div className="shopee-table-scroll"><table><thead><tr><th>Date</th><th>Number</th><th>Type</th><th>Customer</th><th>Total</th><th>Saved</th><th></th></tr></thead><tbody>{docs.map(d=><tr key={d.id}><td>{d.date}</td><td><strong>{d.number}</strong></td><td>{d.type==='quotation'?'Quotation':'Receipt'}</td><td>{d.customer}</td><td className="shopee-amount">{money(d.totalCents)}</td><td><small>{when(d.savedAt)}</small></td><td className="tools-history-actions"><a className="button" href={`/api/tools/documents/${d.id}/pdf`} download><Download size={15}/>PDF</a><button type="button" className="button" disabled={disabled||!!opening} onClick={()=>open(d.id)}><FolderOpen size={15}/>{opening===d.id?'Opening…':'Open'}</button></td></tr>)}</tbody></table></div>}
  {data?.truncated&&<p className="tools-history-empty">Showing the latest 500 documents. Search to find older ones.</p>}
 </section>;
}
