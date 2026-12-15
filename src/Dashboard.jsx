import React, { useEffect, useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { LayoutDashboard, Truck, Package, Factory, Warehouse, ClipboardList, Tags, Ship, Search, ShieldCheck, Users, Settings, Menu, LogOut, Bell, ChevronRight, Building2 } from 'lucide-react';
import { supabase } from './supabase';

const nav = [
  { label:'Overview', path:'/', icon:LayoutDashboard },
  { label:'Receiving', path:'/receiving', icon:Truck },
  { label:'Products & GTINs', path:'/products', icon:Package },
  { label:'Lots & Inventory', path:'/lots', icon:Warehouse },
  { label:'Production', path:'/production', icon:Factory },
  { label:'Shipping', path:'/shipping', icon:Ship },
  { label:'Labels & Scanning', path:'/labels', icon:Tags },
  { label:'Traceability', path:'/traceability', icon:Search },
  { label:'Food Safety', path:'/food-safety', icon:ShieldCheck },
  { label:'Recalls', path:'/recalls', icon:ClipboardList },
  { label:'Suppliers & Customers', path:'/partners', icon:Users },
  { label:'Facilities & Settings', path:'/settings', icon:Settings }
];
const descriptions = {
  Receiving:'Record incoming materials, supplier lots, quantities, dates, and required Key Data Elements.',
  'Products & GTINs':'Maintain product identity, SKU, commodity, Food Traceability List status, and GS1 GTIN.',
  'Lots & Inventory':'Track traceability lot codes, source lots, status, quantity, expiration, and location.',
  Production:'Record transformation events, ingredient lots, finished lots, and production relationships.',
  Shipping:'Capture customer shipments, quantities, dates, carrier details, and traceability lot references.',
  'Labels & Scanning':'Prepare product and lot QR / Code 128 labels, GS1 barcode workflows, and scan-based lookup.',
  Traceability:'Search lot genealogy and assemble traceability records for a product, lot, or shipment.',
  'Food Safety':'Manage food safety documentation, checks, corrective actions, and supporting records.',
  Recalls:'Organize hold, investigation, affected-lot review, and recall response documentation.',
  'Suppliers & Customers':'Maintain trading partners, contacts, and supplier/customer relationships.',
  'Facilities & Settings':'Configure facilities, users, roles, and organization settings.'
};
function OrganizationSetup({ onCreated }) {
  const [name,setName] = useState(''), [busy,setBusy] = useState(false), [error,setError] = useState('');
  async function create(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const { data, error } = await supabase.rpc('bootstrap_organization', { org_name: name.trim() });
      if (error) throw error;
      if (!data) throw new Error('The database did not return an organization ID.');
      await onCreated();
    } catch (err) { setError(err.message || 'Unable to create organization.'); }
    finally { setBusy(false); }
  }
  return <div className="setup-wrap"><div className="setup-card"><div className="setup-icon"><Building2 size={24}/></div><div className="eyebrow dark">FIRST-TIME SETUP</div><h1>Create your organization</h1><p>Set up the company workspace that will own your facilities, products, suppliers, lots, and traceability records. Your account will become its administrator.</p><form onSubmit={create}><label>Company / organization name<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Example: Acme Food Processing"/></label><button className="primary full" disabled={busy || !name.trim()}>{busy?'Creating workspace…':'Create organization'}</button>{error && <div className="notice" role="alert">{error}</div>}</form><div className="fineprint">Organization creation is performed by the authenticated database function. Other users cannot claim this workspace through this form.</div></div></div>;
}
function Overview({email,organization}) {
  return <><div className="welcome"><div><div className="eyebrow dark">OPERATIONS OVERVIEW</div><h1>Good day.</h1><p>{organization?.name || 'Your traceability workspace'} is ready for setup.</p></div><div className="date-chip">{organization?.role?.toUpperCase() || 'WORKSPACE'}</div></div>
    <div className="stat-grid">{[['Active products','—','Product catalog'],['Open lots','—','Inventory records'],['Receiving today','—','Incoming materials'],['Shipments today','—','Outbound records']].map(([t,v,s])=><div className="stat-card" key={t}><span>{t}</span><strong>{v}</strong><small>{s}</small></div>)}</div>
    <div className="content-grid"><section className="panel"><div className="panel-head"><div><div className="eyebrow dark">GET STARTED</div><h3>Set up your traceability operation</h3></div></div>{['Add facilities and operating locations','Create products and enter assigned GTINs','Register suppliers and customers','Record your first receiving event','Generate product and lot labels'].map((x,i)=><div className="check-row" key={x}><span className="step">{i+1}</span><span>{x}</span><ChevronRight size={16}/></div>)}</section><section className="panel compliance"><div className="compliance-icon"><ShieldCheck/></div><div className="eyebrow">COMPLIANCE WORKSPACE</div><h3>FSMA 204 traceability</h3><p>Capture and connect the Critical Tracking Events and Key Data Elements your operation needs. Compliance depends on complete, accurate records and validated workflows.</p><div className="status-line"><span className="dot"/> Setup required</div></section></div>
    <div className="bottom-note">Signed in as {email || 'authorized user'} · Organization: {organization?.name || '—'} · Data widgets populate as records are added.</div></>;
}
function ModulePage({title}) {
  return <div className="module-page"><div className="eyebrow dark">RyanTrace MODULE</div><h1>{title}</h1><p>{descriptions[title] || 'Manage your RyanTrace workspace.'}</p><div className="panel empty-state"><div className="empty-icon"><ClipboardList size={24}/></div><h3>{title} workspace</h3><p>This module is scaffolded. Its database-backed forms, validations, audit trail, and reports are the next implementation stage.</p><span className="pill">Foundation build</span></div></div>;
}
export default function Dashboard({session}) {
  const [mobileOpen,setMobileOpen] = useState(false), [organization,setOrganization] = useState(null), [loadingOrg,setLoadingOrg] = useState(true), [orgError,setOrgError] = useState('');
  const current = nav.find(n=>n.path===window.location.pathname);
  async function loadOrganization() {
    setLoadingOrg(true); setOrgError('');
    try {
      const { data, error } = await supabase.from('organization_memberships').select('organization_id, role, organizations(id,name)').eq('user_id', session.user.id);
      if (error) throw error;
      const membership = (data || []).find(row => row.organizations);
      setOrganization(membership ? { ...membership.organizations, role: membership.role } : null);
    } catch (err) { setOrgError(err.message || 'Unable to load organization membership.'); }
    finally { setLoadingOrg(false); }
  }
  useEffect(()=>{ loadOrganization(); },[session.user.id]);
  async function signOut(){ await supabase.auth.signOut(); }
  if (loadingOrg) return <div className="loading"><div className="spinner"/><span>Loading organization…</span></div>;
  if (orgError) return <div className="setup-wrap"><div className="setup-card"><div className="eyebrow dark">ORGANIZATION ACCESS</div><h1>Unable to load workspace</h1><p>{orgError}</p><button className="primary full" onClick={loadOrganization}>Try again</button></div></div>;
  if (!organization) return <OrganizationSetup onCreated={loadOrganization}/>;
  return <div className="app-shell"><aside className={`sidebar ${mobileOpen?'open':''}`}><div className="side-brand"><div className="brand-mark small"><span>RT</span></div><div><b>RyanTrace</b><small>FOOD TRACEABILITY</small></div></div><div className="org-label">WORKSPACE</div><div className="org-switch"><span className="org-avatar">O</span><span>{organization.name}<small>{organization.role} access</small></span><ChevronRight size={15}/></div><nav>{nav.map(item=>{const Icon=item.icon;return <NavLink end={item.path==='/'} to={item.path} key={item.path} onClick={()=>setMobileOpen(false)}><Icon size={17}/><span>{item.label}</span></NavLink>})}</nav><div className="sidebar-bottom"><div className="secure-tag"><ShieldCheck size={15}/> Secure session</div><button onClick={signOut} className="signout"><LogOut size={16}/> Sign out</button></div></aside>
    <main className="main-area"><header className="topbar"><button className="mobile-menu" onClick={()=>setMobileOpen(!mobileOpen)}><Menu/></button><div className="crumb">RyanTrace <span>/</span> {current?.label || 'Workspace'}</div><div className="top-actions"><span className="user-email">{session.user.email}</span><button className="icon-button" aria-label="Notifications"><Bell size={18}/></button><div className="user-avatar">{(session.user.email||'U')[0].toUpperCase()}</div></div></header><div className="page-content"><Routes><Route path="/" element={<Overview email={session.user.email} organization={organization}/>}/>{nav.filter(n=>n.path!=='/').map(n=><Route key={n.path} path={n.path.slice(1)} element={<ModulePage title={n.label}/>}/>)}</Routes></div></main></div>;
}