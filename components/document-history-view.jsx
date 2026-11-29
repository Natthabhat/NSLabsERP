"use client";
import {History} from 'lucide-react';
import DocumentHistory from './document-history';
// The History tab: saved quotations and receipts. "Open" loads a document into the Tools form.
export default function DocumentHistoryView({connected,onSignIn,onOpen}){
 return <section className="tools-view"><div className="page-heading"><div><div className="eyebrow"><span/>NS LABS / DOCUMENTS</div><h1>History<span className="heading-dot">.</span></h1></div></div>
 {connected?<DocumentHistory onOpen={onOpen}/>:<div className="tools-signin"><History size={30}/><h2>Saved documents</h2><p>Sign in to see your saved quotations and receipts.</p><button className="button primary" onClick={onSignIn}>Sign in</button></div>}</section>;
}
