import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { zipSync, strToU8 } from 'fflate';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { LayoutDashboard, Truck, Package, Factory, Warehouse, ClipboardList, Tags, Ship, Search, ShieldCheck, Users, Settings, Menu, LogOut, Bell, ChevronRight, Building2, Plus, RefreshCw, Printer, AlertTriangle, FileSpreadsheet, Download, CheckCircle2 } from 'lucide-react';
import { supabase } from './supabase';

const nav = [
  {label:'Overview',path:'/',icon:LayoutDashboard},
  {label:'Receiving',path:'/receiving',icon:Truck},
  {label:'Products & GTINs',path:'/products',icon:Package},
  {label:'Lots & Inventory',path:'/lots',icon:Warehouse},
  {label:'Production',path:'/production',icon:Factory},
  {label:'Shipping',path:'/shipping',icon:Ship},
  {label:'Labels & Scanning',path:'/labels',icon:Tags},
  {label:'Traceability',path:'/traceability',icon:Search},
  {label:'FDA Traceability Export',path:'/fda-export',icon:FileSpreadsheet},
  {label:'Food Safety',path:'/food-safety',icon:ShieldCheck},
  {label:'Recalls',path:'/recalls',icon:ClipboardList},
  {label:'Suppliers & Customers',path:'/partners',icon:Users},
  {label:'Facilities & Settings',path:'/settings',icon:Settings}
];

const configs = {
  facilities:{table:'facilities',title:'Facilities',description:'Manage plants, warehouses, and operating locations.',fields:[['name','Facility name','text',true],['location_description','Location description','text'],['address','Facility address','textarea'],['fda_registration_number','FDA registration number','text']] ,columns:['name','location_description','fda_registration_number','created_at']},
  partners:{table:'trading_partners',title:'Suppliers & Customers',description:'Maintain suppliers, customers, carriers, and their contact details.',fields:[['partner_type','Partner type','select',true,['supplier','customer','both','carrier']],['name','Business name','text',true],['fda_facility_id','FDA facility identifier','text'],['address','Business address','textarea'],['contact_name','Contact name','text'],['contact_email','Contact email','email'],['contact_phone','Contact phone','tel'],['active','Active','checkbox'],['notes','Notes','textarea']],columns:['partner_type','name','fda_facility_id','contact_name','contact_email','contact_phone','active']},
  products:{table:'products',title:'Products & GTINs',description:'Maintain product identity, SKU, commodity, FTL status, unit of measure, and assigned GTIN.',fields:[['name','Product name','text',true],['sku','SKU','text'],['gtin','GTIN (GS1-assigned)','text'],['commodity','Commodity','text'],['description','Description','textarea'],['unit_of_measure','Unit of measure','text'],['food_traceability_listed','On FDA Food Traceability List?','checkbox'],['ftl_reference','FTL reference / notes','text']],columns:['name','sku','gtin','commodity','food_traceability_listed','unit_of_measure']},
  lots:{table:'traceability_lots',title:'Lots & Inventory',description:'Register traceability lot codes, source lot codes, status, quantity, dates, supplier, and facility.',fields:[['product_id','Product','relation','products','name',true],['traceability_lot_code','Traceability lot code','text',true],['source_lot_code','Source lot code','text'],['lot_status','Lot status','select',true,['available','on_hold','quarantined','recalled','depleted']],['quantity','Quantity','number'],['unit_of_measure','Unit of measure','text'],['facility_id','Facility','relation','facilities','name'],['supplier_id','Supplier','relation','trading_partners','name'],['received_date','Received date','date'],['harvest_or_production_date','Harvest / production date','date'],['expiration_date','Expiration date','date'],['tlc_source','TLC source','text'],['tlc_source_reference','TLC source reference','text'],['fda_kde','Additional FDA KDE details (JSON)','textarea'],['notes','Notes','textarea']],columns:['traceability_lot_code','source_lot_code','lot_status','quantity','unit_of_measure','received_date','expiration_date']},
  receiving:{table:'receiving_events',title:'Receiving',description:'Record incoming shipments and supplier-side traceability information. Add lot details in Lots & Inventory and link them to the receipt.',fields:[['facility_id','Receiving facility','relation','facilities','name',true],['supplier_id','Supplier','relation','trading_partners','name',true],['received_at','Date and time received','datetime-local',true],['reference_document_number','BOL / invoice / reference','text'],['carrier_name','Carrier','text'],['receiving_location_description','Receiving location','text'],['fda_kde','Additional FDA KDE details (JSON)','textarea'],['notes','Notes','textarea']],columns:['received_at','reference_document_number','carrier_name','receiving_location_description']},
  production:{table:'transformation_events',title:'Production & Transformation',description:'Record transformation events and production batch identifiers. Link input and output lots in the genealogy view as you build event records.',fields:[['facility_id','Production facility','relation','facilities','name',true],['performed_at','Date and time performed','datetime-local',true],['process_name','Process / transformation','text',true],['production_batch_code','Production batch code','text',true],['fda_kde','Additional FDA KDE details (JSON)','textarea'],['notes','Notes','textarea']],columns:['performed_at','process_name','production_batch_code','notes']},
  shipping:{table:'shipping_events',title:'Shipping',description:'Capture outbound shipment events, customers, dates, carriers, and destination information.',fields:[['facility_id','Shipping facility','relation','facilities','name',true],['customer_id','Customer','relation','trading_partners','name',true],['shipped_at','Date and time shipped','datetime-local',true],['shipment_reference','Shipment / BOL reference','text'],['carrier_name','Carrier','text'],['ship_from_location_description','Ship-from location','text'],['ship_to_location_description','Ship-to location','text'],['fda_kde','Additional FDA KDE details (JSON)','textarea'],['notes','Notes','textarea']],columns:['shipped_at','shipment_reference','carrier_name','ship_from_location_description','ship_to_location_description']},
  'food-safety':{table:'food_safety_records',title:'Food Safety',description:'Log food safety checks, monitoring records, deviations, and corrective actions.',fields:[['facility_id','Facility','relation','facilities','name',true],['record_type','Record type','text',true],['recorded_at','Recorded at','datetime-local',true],['status','Status','select',true,['open','completed','needs_review','corrective_action']],['title','Title','text',true],['corrective_action','Corrective action','textarea'],['fda_kde','Additional FDA KDE details (JSON)','textarea']],columns:['record_type','recorded_at','status','title','corrective_action']},
  recalls:{table:'recall_cases',title:'Recall Management',description:'Open and track investigations, affected lots, and recall response status. Confirm affected lots with your food safety team.',fields:[['case_number','Recall / incident number','text',true],['status','Status','select',true,['draft','investigating','notified','closed']],['reason','Reason / hazard','textarea',true],['initiated_at','Initiated at','datetime-local',true],['investigation','Investigation notes (JSON)','textarea'],['fda_kde','Additional FDA KDE details (JSON)','textarea']],columns:['case_number','status','reason','initiated_at','created_at']}
};

function OrganizationSetup({onCreated}) {
 const [name,setName]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function create(e){e.preventDefault();setBusy(true);setError('');try{const {data,error}=await supabase.rpc('bootstrap_organization',{org_name:name.trim()});if(error)throw error;if(!data)throw new Error('No organization was returned.');await onCreated();}catch(x){setError(x.message||'Unable to create organization.');}finally{setBusy(false);}}
 return <div className="setup-wrap"><div className="setup-card"><div className="setup-icon"><Building2/></div><div className="eyebrow dark">FIRST-TIME SETUP</div><h1>Create your organization</h1><p>Create the workspace that owns your facilities, products, suppliers, lots, and traceability records.</p><form onSubmit={create}><label>Company / organization name<input required maxLength="120" value={name} onChange={e=>setName(e.target.value)}/></label><button className="primary full" disabled={busy||!name.trim()}>{busy?'Creating…':'Create organization'}</button>{error&&<div className="notice" role="alert">{error}</div>}</form></div></div>;
}

function Field({field,value,onChange,options}) {
 const [key,label,type,a,b,required]=field;
 if(type==='relation') return <label>{label}{required?' *':''}<select required={!!required} value={value||''} onChange={e=>onChange(key,e.target.value)}><option value="">Select…</option>{(options||[]).map(o=><option key={o.id} value={o.id}>{o[b]||o.name}</option>)}</select></label>;
 if(type==='select') { const opts=Array.isArray(a)?a:(Array.isArray(b)?b:[]); const req=typeof a==='boolean'?a:(typeof b==='boolean'?b:!!required); return <label>{label}{req?' *':''}<select required={req} value={value??(key==='status'?'open':key==='lot_status'?'available':'')} onChange={e=>onChange(key,e.target.value)}><option value="">Select…</option>{opts.map(v=><option key={v} value={v}>{v.replaceAll('_',' ')}</option>)}</select></label>; }
 if(type==='checkbox') return <label className="check-field"><input type="checkbox" checked={!!value} onChange={e=>onChange(key,e.target.checked)}/>{label}</label>;
 if(type==='textarea') return <label>{label}<textarea rows="3" value={value||''} onChange={e=>onChange(key,e.target.value)} placeholder={key==='investigation'?'Use valid JSON, e.g. {"notes":"Investigation started"}':key==='fda_kde'?'Enter KDE details in plain language; JSON is optional.':''}/></label>;
 return <label>{label}{required?' *':''}<input type={type} required={!!required} step={type==='number'?'any':undefined} value={value??''} onChange={e=>onChange(key,e.target.value)} /></label>;
}

function RecordManager({config,organization,session}) {
 const [rows,setRows]=useState([]),[lookups,setLookups]=useState({}),[values,setValues]=useState({}),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[lookupError,setLookupError]=useState('');
 const load=useCallback(async()=>{setLoading(true);setError('');try{const {data,error}=await supabase.from(config.table).select('*').eq('organization_id',organization.id).order('created_at',{ascending:false}).limit(100);if(error)throw error;setRows(data||[]);}catch(e){setError(e.message||'Unable to load records.');}finally{setLoading(false);}},[config.table,organization.id]);
 useEffect(()=>{load();},[load]);
 const loadLookups=useCallback(async()=>{setLookupError('');const tables=[...new Set(config.fields.filter(f=>f[2]==='relation').map(f=>f[3]))];const next={};for(const table of tables){const {data,error}=await supabase.from(table).select('id,name').eq('organization_id',organization.id).order('name');if(error)throw new Error('Could not load '+table.replaceAll('_',' ')+': '+error.message);next[table]=data||[];}setLookups(next);},[config,organization.id]);
 useEffect(()=>{let alive=true;loadLookups().catch(e=>{if(alive)setLookupError(e.message||'Unable to load related records.');});return()=>{alive=false};},[loadLookups]);
 async function save(e){e.preventDefault();if(busy)return;setBusy(true);setError('');setNotice('');try{const payload={organization_id:organization.id,...values};if(['receiving_events','shipping_events','transformation_events','food_safety_records','recall_cases'].includes(config.table))payload.created_by=session.user.id;
 if(config.table==='products'){payload.name=String(payload.name||'').trim();if(!payload.name)throw new Error('Enter a product name.');for(const k of ['sku','gtin','commodity','description','unit_of_measure','ftl_reference'])payload[k]=String(payload[k]??'').trim()||null;payload.food_traceability_listed=!!payload.food_traceability_listed;}
 if(config.table==='traceability_lots'){if(!payload.product_id)throw new Error('Select a product before saving this lot.');payload.traceability_lot_code=String(payload.traceability_lot_code||'').trim();if(!payload.traceability_lot_code)throw new Error('Enter a traceability lot code.');payload.quantity=payload.quantity===''||payload.quantity==null?null:Number(payload.quantity);if(payload.quantity!==null&&!Number.isFinite(payload.quantity))throw new Error('Enter a valid lot quantity.');}
 if(Object.prototype.hasOwnProperty.call(payload,'fda_kde')){if(payload.fda_kde===''||payload.fda_kde==null)payload.fda_kde={};else if(typeof payload.fda_kde==='string'){const raw=payload.fda_kde.trim();if(!raw)payload.fda_kde={};else{try{const parsed=JSON.parse(raw);payload.fda_kde=parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:{notes:raw};}catch{payload.fda_kde={notes:raw};}}}}
 for(const k of Object.keys(payload)){if(payload[k]==='')payload[k]=null;}
 if(payload.initiated_at)payload.initiated_at=new Date(payload.initiated_at).toISOString();
 for(const k of ['received_at','shipped_at','performed_at','recorded_at'])if(payload[k])payload[k]=new Date(payload[k]).toISOString();
 if(config.table==='recall_cases'&&payload.investigation){try{payload.investigation=JSON.parse(payload.investigation)}catch{throw new Error('Investigation notes must be valid JSON.');}}
 
 if(['facilities','trading_partners'].includes(config.table)&&typeof payload.address==='string')payload.address=payload.address.trim()?{formatted:payload.address.trim()}:{};
 const {data,error}=await supabase.from(config.table).insert(payload).select('id').single();if(error)throw error;if(!data?.id)throw new Error('The database did not confirm that the record was saved.');setValues({});setNotice('Record saved successfully.');try{await load();}catch(refreshError){setNotice('Record saved. The list could not refresh automatically; use Refresh to reload it.');}}catch(e){setError(e.message||'Unable to save record.');}finally{setBusy(false);}}
 async function remove(id){if(!window.confirm('Delete this record? Related records may prevent deletion.'))return;const {error}=await supabase.from(config.table).delete().eq('id',id).eq('organization_id',organization.id);if(error)setError(error.message);else{setNotice('Record deleted.');load();}}
 const update=(key,value)=>setValues(v=>({...v,[key]:value}));
 return <div className="module-page"><div className="eyebrow dark">OPERATIONS / DATA ENTRY</div><h1>{config.title}</h1><p>{config.description}</p>
 <div className="panel form-panel"><div className="panel-head"><div><div className="eyebrow dark">NEW RECORD</div><h3>Add {config.title.toLowerCase()}</h3></div></div><form className="record-form" onSubmit={save}><div className="field-grid">{config.fields.map(f=><Field key={f[0]} field={f} value={values[f[0]]} onChange={update} options={lookups[f[3]]}/>)}</div><button className="primary" disabled={busy}>{busy?'Saving…':<><Plus size={15}/> Save record</>}</button></form>{lookupError&&<div className="notice" role="alert">{lookupError} <button type="button" className="secondary" onClick={()=>loadLookups().catch(e=>setLookupError(e.message||'Unable to refresh related records.'))}>Refresh related lists</button></div>}{config.table==='traceability_lots'&&<div className="muted">Products available for lot assignment: {(lookups.products||[]).length}. <button type="button" className="secondary" onClick={()=>loadLookups().catch(e=>setLookupError(e.message||'Unable to refresh products.'))}>Refresh products</button></div>}{error&&<div className="notice" role="alert">{error}</div>}{notice&&<div className="success-note">{notice}</div>}</div>
 <div className="panel records-panel"><div className="panel-head"><div><div className="eyebrow dark">REGISTER</div><h3>Recent records</h3></div><button className="secondary" onClick={load}><RefreshCw size={14}/> Refresh</button></div>{loading?<p>Loading records…</p>:rows.length===0?<div className="empty-state compact"><p>No records yet. Add your first record above.</p></div>:<div className="table-wrap"><table><thead><tr>{config.columns.map(c=><th key={c}>{c.replaceAll('_',' ')}</th>)}<th></th></tr></thead><tbody>{rows.map(row=><tr key={row.id}>{config.columns.map(c=><td key={c}>{typeof row[c]==='boolean'?(row[c]?'Yes':'No'):row[c]===null||row[c]===undefined?'—':String(row[c]).length>70?String(row[c]).slice(0,67)+'…':String(row[c])}</td>)}<td><button className="delete-link" onClick={()=>remove(row.id)}>Delete</button></td></tr>)}</tbody></table></div>}</div>
 {config.table==='receiving_events'&&<EventLines kind="receiving" organization={organization}/>} {config.table==='shipping_events'&&<EventLines kind="shipping" organization={organization}/>} {config.table==='transformation_events'&&<EventLines kind="production" organization={organization}/>}
 </div>;
}


function EventLines({kind,organization}) {
 const [events,setEvents]=useState([]),[lots,setLots]=useState([]),[eventId,setEventId]=useState(''),[lotId,setLotId]=useState(''),[qty,setQty]=useState(''),[unit,setUnit]=useState(''),[direction,setDirection]=useState('input'),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const spec=kind==='receiving'?{event:'receiving_events',line:'receiving_lines',fk:'receiving_event_id',label:'reference_document_number'}:kind==='shipping'?{event:'shipping_events',line:'shipping_lines',fk:'shipping_event_id',label:'shipment_reference'}:{event:'transformation_events',line:direction==='input'?'transformation_inputs':'transformation_outputs',fk:'transformation_event_id',label:'production_batch_code'};
 useEffect(()=>{let live=true;async function load(){const [ev,ls]=await Promise.all([supabase.from(spec.event).select('id,'+spec.label).eq('organization_id',organization.id).order('created_at',{ascending:false}).limit(100),supabase.from('traceability_lots').select('id,traceability_lot_code').eq('organization_id',organization.id).order('traceability_lot_code')]);if(live){setEvents(ev.data||[]);setLots(ls.data||[]);}}load();return()=>{live=false};},[kind,organization.id,spec.event,spec.label]);
 async function add(e){e.preventDefault();setError('');setNotice('');const payload={organization_id:organization.id,[spec.fk]:eventId,lot_id:lotId,unit_of_measure:unit||null};if(kind==='production')payload[direction==='input'?'quantity_used':'quantity_produced']=Number(qty);else payload.quantity=Number(qty);const {error}=await supabase.from(spec.line).insert(payload);if(error)setError(error.message);else{setNotice('Lot linked to event.');setLotId('');setQty('');setUnit('');}}
 return <div className="panel form-panel"><div className="eyebrow dark">EVENT DETAILS</div><h3>{kind==='receiving'?'Link received lots':kind==='shipping'?'Link shipped lots':'Link production input / output lots'}</h3><p className="muted">Connect lot records to this event so they appear in lot genealogy.</p><form className="field-grid" onSubmit={add}>{kind==='production'&&<label>Direction<select value={direction} onChange={e=>setDirection(e.target.value)}><option value="input">Ingredient / input lot</option><option value="output">Finished / output lot</option></select></label>}<label>Event<select required value={eventId} onChange={e=>setEventId(e.target.value)}><option value="">Select event…</option>{events.map(x=><option key={x.id} value={x.id}>{x[spec.label]||x.id.slice(0,8)}</option>)}</select></label><label>Traceability lot<select required value={lotId} onChange={e=>setLotId(e.target.value)}><option value="">Select lot…</option>{lots.map(x=><option key={x.id} value={x.id}>{x.traceability_lot_code}</option>)}</select></label><label>Quantity<input required min="0" step="any" type="number" value={qty} onChange={e=>setQty(e.target.value)}/></label><label>Unit of measure<input value={unit} onChange={e=>setUnit(e.target.value)} placeholder="kg, lb, cases…"/></label><button className="primary" type="submit"><Plus size={15}/> Link lot</button></form>{error&&<div className="notice">{error}</div>}{notice&&<div className="success-note">{notice}</div>}</div>;
}


function TraceabilitySetup({organization,onSaved}) {
 const [facility,setFacility]=useState({name:'',location_description:'',address:'',fda_registration_number:''});
 const [partner,setPartner]=useState({partner_type:'supplier',name:'',fda_facility_id:'',address:'',contact_name:'',contact_email:'',contact_phone:''});
 const [product,setProduct]=useState({name:'',sku:'',gtin:'',commodity:'',description:'',unit_of_measure:'',food_traceability_listed:false,ftl_reference:''});
 const [lot,setLot]=useState({product_id:'',traceability_lot_code:'',source_lot_code:'',lot_status:'available',quantity:'',unit_of_measure:'',facility_id:'',supplier_id:'',received_date:'',harvest_or_production_date:'',expiration_date:'',tlc_source:'',tlc_source_reference:'',notes:''});
 const [facilities,setFacilities]=useState([]),[partners,setPartners]=useState([]),[products,setProducts]=useState([]);
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const load=useCallback(async()=>{const [f,p,d]=await Promise.all([supabase.from('facilities').select('id,name').eq('organization_id',organization.id).order('name'),supabase.from('trading_partners').select('id,name,partner_type').eq('organization_id',organization.id).order('name'),supabase.from('products').select('id,name').eq('organization_id',organization.id).order('name')]);const failed=[f,p,d].find(x=>x.error);if(failed)throw failed.error;setFacilities(f.data||[]);setPartners(p.data||[]);setProducts(d.data||[]);},[organization.id]);
 useEffect(()=>{load().catch(e=>setError('Could not load setup lists: '+(e.message||'Unknown database error')));},[load]);
 async function save(kind,table,values,setValues,extra={}){if(busy)return;setBusy(kind);setError('');setNotice('');try{if(!organization?.id)throw new Error('Your organization is not loaded. Refresh the page and try again.');const clean={...values};if(kind==='product'){clean.name=String(clean.name||'').trim();if(!clean.name)throw new Error('Enter a product name before saving.');for(const key of ['sku','gtin','commodity','description','unit_of_measure','ftl_reference'])clean[key]=String(clean[key]||'').trim()||null;clean.food_traceability_listed=!!clean.food_traceability_listed;}const payload={organization_id:organization.id,...clean,...extra};if(kind==='facility'||kind==='partner')payload.address=String(values.address||'').trim()?{formatted:String(values.address).trim()}:{};if(kind==='lot'){payload.quantity=values.quantity===''?null:Number(values.quantity);payload.fda_kde={};}const {data,error}=await supabase.from(table).insert(payload).select('id').single();if(error)throw error;if(!data?.id)throw new Error('The database did not confirm that the record was saved.');setValues(kind==='facility'?{name:'',location_description:'',address:'',fda_registration_number:''}:kind==='partner'?{partner_type:'supplier',name:'',fda_facility_id:'',address:'',contact_name:'',contact_email:'',contact_phone:''}:kind==='product'?{name:'',sku:'',gtin:'',commodity:'',description:'',unit_of_measure:'',food_traceability_listed:false,ftl_reference:''}:{product_id:'',traceability_lot_code:'',source_lot_code:'',lot_status:'available',quantity:'',unit_of_measure:'',facility_id:'',supplier_id:'',received_date:'',harvest_or_production_date:'',expiration_date:'',tlc_source:'',tlc_source_reference:'',notes:''});setNotice(kind==='product'?'Product saved and added to the product list.':'Saved successfully.');try{await load();}catch(refreshError){setNotice('Record saved. The lists could not refresh automatically; reload the page to update them.');}onSaved?.();}catch(e){setError(e.message||'Unable to save this record.');}finally{setBusy('');}}
 const field=(label,key,value,setter,type='text',required=false,options=null)=> <label>{label}{required?' *':''}{options?<select required={required} value={value||''} onChange={e=>setter(v=>({...v,[key]:e.target.value}))}><option value="">Select…</option>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:type==='textarea'?<textarea rows="2" value={value||''} onChange={e=>setter(v=>({...v,[key]:e.target.value}))}/>:<input required={required} type={type} step={type==='number'?'any':undefined} value={value??''} onChange={e=>setter(v=>({...v,[key]:type==='checkbox'?e.target.checked:e.target.value}))}/>}</label>;
 return <section className="panel form-panel setup-operation"><div className="eyebrow dark">FIRST STEPS / DATA ENTRY</div><h2>Set up your traceability operation</h2><p>Add the basic records in order. Each form saves directly to your RyanTrace organization.</p>
  <div className="setup-entry-grid">
   <form className="setup-entry-form" onSubmit={e=>{e.preventDefault();save('facility','facilities',facility,setFacility,{address:String(facility.address||'').trim()});}}><h3>1. Facility</h3><div className="field-grid">{field('Facility name','name',facility.name,setFacility,'text',true)}{field('Facility address','address',facility.address,setFacility,'textarea',true)}{field('Location description','location_description',facility.location_description,setFacility)}{field('FDA registration number','fda_registration_number',facility.fda_registration_number,setFacility)}</div><button type="submit" className="primary" disabled={!!busy}>{busy==='facility'?'Saving…':'Save facility'}</button></form>
   <form onSubmit={e=>{e.preventDefault();save('partner','trading_partners',partner,setPartner,{address:String(partner.address||'').trim(),active:true});}}><h3>2. Supplier / customer</h3><div className="field-grid">{field('Partner type','partner_type',partner.partner_type,setPartner,'text',true,[{value:'supplier',label:'Supplier'},{value:'customer',label:'Customer'},{value:'both',label:'Both'},{value:'carrier',label:'Carrier'}])}{field('Business name','name',partner.name,setPartner,'text',true)}{field('Business address','address',partner.address,setPartner,'textarea',true)}{field('FDA facility identifier','fda_facility_id',partner.fda_facility_id,setPartner)}{field('Contact name','contact_name',partner.contact_name,setPartner)}{field('Contact email','contact_email',partner.contact_email,setPartner,'email')}{field('Contact phone','contact_phone',partner.contact_phone,setPartner,'tel')}</div><button type="submit" className="primary" disabled={!!busy}>{busy==='partner'?'Saving…':'Save supplier / customer'}</button></form>
   <form onSubmit={e=>{e.preventDefault();save('product','products',product,setProduct,{food_traceability_listed:!!product.food_traceability_listed});}}><h3>3. Product</h3><div className="field-grid">{field('Product name','name',product.name,setProduct,'text',true)}{field('SKU','sku',product.sku,setProduct)}{field('GTIN','gtin',product.gtin,setProduct)}{field('Commodity','commodity',product.commodity,setProduct)}{field('Description','description',product.description,setProduct,'textarea')}{field('Unit of measure','unit_of_measure',product.unit_of_measure,setProduct)}<label className="check-field"><input type="checkbox" checked={product.food_traceability_listed} onChange={e=>setProduct(v=>({...v,food_traceability_listed:e.target.checked}))}/> On FDA Food Traceability List?</label>{field('FTL reference / notes','ftl_reference',product.ftl_reference,setProduct)}</div><button type="submit" className="primary" disabled={!!busy}>{busy==='product'?'Saving…':'Save product'}</button></form>
   <form onSubmit={e=>{e.preventDefault();save('lot','traceability_lots',lot,setLot);}}><h3>4. Traceability lot</h3><div className="field-grid">{field('Product','product_id',lot.product_id,setLot,'text',true,products.map(x=>({value:x.id,label:x.name})))}{!products.length&&<p className="muted setup-empty-products">No products are saved yet. Complete the Product form above and select Save product. The product will then appear in this list.</p>}{products.length>0&&<p className="muted setup-product-count">{products.length} product{products.length===1?'':'s'} available to assign to this lot.</p>}{field('Traceability lot code','traceability_lot_code',lot.traceability_lot_code,setLot,'text',true)}{field('Source lot code','source_lot_code',lot.source_lot_code,setLot)}{field('Lot status','lot_status',lot.lot_status,setLot,'text',true,['available','on_hold','quarantined','recalled','depleted'].map(x=>({value:x,label:x.replaceAll('_',' ')})))}{field('Quantity','quantity',lot.quantity,setLot,'number')}{field('Unit of measure','unit_of_measure',lot.unit_of_measure,setLot)}{field('Facility','facility_id',lot.facility_id,setLot,'text',false,facilities.map(x=>({value:x.id,label:x.name})))}{field('Supplier','supplier_id',lot.supplier_id,setLot,'text',false,partners.map(x=>({value:x.id,label:x.name})))}{field('Received date','received_date',lot.received_date,setLot,'date')}{field('Production date','harvest_or_production_date',lot.harvest_or_production_date,setLot,'date')}{field('Expiration date','expiration_date',lot.expiration_date,setLot,'date')}{field('TLC source','tlc_source',lot.tlc_source,setLot)}{field('TLC source reference','tlc_source_reference',lot.tlc_source_reference,setLot)}{field('Notes','notes',lot.notes,setLot,'textarea')}</div><button type="submit" className="primary" disabled={!!busy||!products.length}>{busy==='lot'?'Saving…':'Save traceability lot'}</button>{!products.length&&<p className="muted">Lot entry will be enabled as soon as you save your first product above.</p>}</form>
  </div>{error&&<div className="notice" role="alert">{error}</div>}{notice&&<div className="success-note">{notice}</div>}
 </section>;
}

function Overview({organization,session}) {
 const [stats,setStats]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;async function run(){const specs=[['products','Active products'],['traceability_lots','Lots'],['receiving_events','Receiving events'],['shipping_events','Shipments'],['trading_partners','Trading partners'],['facilities','Facilities'],['transformation_events','Transformations'],['recall_cases','Recall cases']];const out={};for(const [table,label] of specs){const {count,error}=await supabase.from(table).select('*',{count:'exact',head:true}).eq('organization_id',organization.id);if(error){if(active)setError(error.message);return;}out[label]=count||0;}if(active)setStats(out);}run();return()=>{active=false};},[organization.id]);
 return <><div className="welcome"><div><div className="eyebrow dark">OPERATIONS OVERVIEW</div><h1>Good day.</h1><p>{organization.name} · Your food traceability workspace</p></div><div className="date-chip">{organization.role?.toUpperCase()} ACCESS</div></div>
 {error&&<div className="notice">{error}</div>}<div className="stat-grid">{[['Active products','Active products','Product catalog'],['Open lots','Lots','Inventory records'],['Receiving events','Receiving events','Incoming materials'],['Shipments','Shipments','Outbound records']].map(([label,key,sub])=><div className="stat-card" key={key}><span>{label}</span><strong>{stats?stats[key]:'—'}</strong><small>{sub}</small></div>)}</div>
 <div className="content-grid"><section className="panel"><div className="panel-head"><div><div className="eyebrow dark">WORKSPACE SNAPSHOT</div><h3>Traceability operations</h3></div></div>{[['Facilities','Facilities'],['Trading partners','Trading partners'],['Production transformations','Transformations'],['Recall cases','Recall cases']].map(([label,key])=><div className="check-row" key={key}><span>{label}</span><b>{stats?stats[key]:'—'}</b></div>)}</section><section className="panel compliance"><div className="compliance-icon"><ShieldCheck/></div><div className="eyebrow">FSMA 204 WORKSPACE</div><h3>Build your traceability records</h3><p>Capture applicable Critical Tracking Events and Key Data Elements for your operation. Verify Food Traceability List applicability, required KDEs, record retention, and FDA export readiness with your compliance lead.</p><div className="status-line"><span className="dot"/> Operational setup in progress</div></section></div>
 <TraceabilitySetup organization={organization} onSaved={()=>{}}/>\n <div className="bottom-note">Signed in as {session.user.email} · Counts reflect records visible to your organization membership.</div></>;
}

function Traceability({organization}) {
 const [code,setCode]=useState(''),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function search(e){e.preventDefault();setBusy(true);setError('');setResult(null);try{const {data:lots,error}=await supabase.from('traceability_lots').select('*,products(name,sku),facilities(name),trading_partners(name)').eq('organization_id',organization.id).ilike('traceability_lot_code',code.trim()).limit(10);if(error)throw error;if(!lots?.length)throw new Error('No matching lot code was found.');const ids=lots.map(x=>x.id);const [receipts,shipments,inputs,outputs]=await Promise.all([supabase.from('receiving_lines').select('*,receiving_events(received_at,reference_document_number)').in('lot_id',ids),supabase.from('shipping_lines').select('*,shipping_events(shipped_at,shipment_reference)').in('lot_id',ids),supabase.from('transformation_inputs').select('*,transformation_events(performed_at,process_name,production_batch_code)').in('lot_id',ids),supabase.from('transformation_outputs').select('*,transformation_events(performed_at,process_name,production_batch_code)').in('lot_id',ids)]);for(const q of [receipts,shipments,inputs,outputs])if(q.error)throw q.error;setResult({lots,receipts:receipts.data||[],shipments:shipments.data||[],inputs:inputs.data||[],outputs:outputs.data||[]});}catch(e){setError(e.message||'Traceability lookup failed.');}finally{setBusy(false);}}
 return <div className="module-page"><div className="eyebrow dark">LOT GENEALOGY</div><h1>Traceability lookup</h1><p>Search a traceability lot code and review linked receiving, transformation, and shipping records.</p><form className="search-form" onSubmit={search}><input required value={code} onChange={e=>setCode(e.target.value)} placeholder="Enter exact lot code"/><button className="primary" disabled={busy}>{busy?'Searching…':'Trace lot'}</button></form>{error&&<div className="notice">{error}</div>}{result&&<div className="panel genealogy"><h3>Matching lots</h3>{result.lots.map(l=><div className="lot-result" key={l.id}><b>{l.traceability_lot_code}</b><span>{l.products?.name||'Product'} · {l.lot_status} · {l.quantity??'—'} {l.unit_of_measure||''}</span><small>Source lot: {l.source_lot_code||'—'} · Supplier: {l.trading_partners?.name||'—'} · Facility: {l.facilities?.name||'—'}</small></div>)}{[['Receiving records',result.receipts],['Transformation inputs',result.inputs],['Transformation outputs',result.outputs],['Shipping records',result.shipments]].map(([title,items])=><section className="genealogy-section" key={title}><h3>{title} ({items.length})</h3>{items.length?items.map(x=><p key={x.id}>{x.receiving_events?.received_at||x.shipping_events?.shipped_at||x.transformation_events?.performed_at||'Event'} · {x.receiving_events?.reference_document_number||x.shipping_events?.shipment_reference||x.transformation_events?.process_name||'Linked event'} · Quantity {x.quantity??x.quantity_used??x.quantity_produced??'—'}</p>):<p className="muted">No linked records.</p>}</section>)}</div>}</div>;
}

function Labels({organization}) {
 const [lots,setLots]=useState([]),[selected,setSelected]=useState('');
 useEffect(()=>{supabase.from('traceability_lots').select('id,traceability_lot_code,products(name)').eq('organization_id',organization.id).order('created_at',{ascending:false}).then(({data})=>setLots(data||[]));},[organization.id]);
 const lot=lots.find(x=>x.id===selected);
 return <div className="module-page"><div className="eyebrow dark">LABEL WORKSPACE</div><h1>Labels & Scanning</h1><p>Select a lot to prepare a basic print label. Barcode symbology and GS1 encoding must be verified with a compliant encoder and scanner before production use.</p><div className="panel form-panel"><label>Traceability lot<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select a lot…</option>{lots.map(x=><option value={x.id} key={x.id}>{x.traceability_lot_code} — {x.products?.name||'Product'}</option>)}</select></label>{lot&&<div className="print-label"><small>RYANTRACE · LOT IDENTIFICATION</small><h2>{lot.traceability_lot_code}</h2><p>{lot.products?.name||'Product'}</p><button className="primary no-print" onClick={()=>window.print()}><Printer size={15}/> Print label</button></div>}</div></div>;
}



const FDA_SHEETS = {
 receiving: ['Event Date','Traceability Lot Code','TLC Source','Product Description','GTIN','Quantity','Unit of Measure','Supplier Name','Supplier FDA Facility Identifier','Supplier Address','Receiving Location Description','Receiving Facility Name','Receiving Facility Address','Reference Document Type','Reference Document Number','Carrier','Source Lot Code','Scanned Code','KDE Details (JSON)'],
 shipping: ['Event Date','Traceability Lot Code','Product Description','GTIN','Quantity','Unit of Measure','Ship-From Location Description','Ship-From Facility Name','Ship-From Address','Ship-To Location Description','Recipient Name','Recipient FDA Facility Identifier','Recipient Address','Reference Document Type','Reference Document Number','Carrier','Scanned Code','KDE Details (JSON)'],
 transformationInput: ['Event Date','Transformation Description','Production Batch Code','Facility Name','Facility Address','Input Traceability Lot Code','Input Product Description','Input Quantity Used','Input Unit of Measure','Reference Document Type','Reference Document Number','KDE Details (JSON)'],
 transformationOutput: ['Event Date','Transformation Description','Production Batch Code','Facility Name','Facility Address','Output Traceability Lot Code','Output Product Description','Output Quantity Produced','Output Unit of Measure','Output TLC Source','Reference Document Type','Reference Document Number','KDE Details (JSON)'],
 lots: ['Traceability Lot Code','Source Lot Code','Product Description','GTIN','Commodity','Food Traceability List Flag','Quantity on Record','Unit of Measure','TLC Source','TLC Source Reference','Facility','Supplier','Harvest / Production Date','Received Date','Expiration Date','Lot Status','KDE Details (JSON)']
};
const addr = value => {
 if (!value) return '';
 if (typeof value === 'string') return value;
 if (typeof value !== 'object') return String(value);
 return [value.address1||value.street||value.line1,value.address2||value.line2,value.city,value.state||value.province,value.postal_code||value.zip,value.country].filter(Boolean).join(', ');
};
const kdeValue = (obj,...keys) => {
 const source=obj&&typeof obj==='object'?obj:{};
 for(const key of keys){if(source[key]!==undefined&&source[key]!==null&&source[key]!=='')return source[key];}
 const match=Object.keys(source).find(k=>keys.some(key=>k.toLowerCase()===key.toLowerCase()));
 return match?source[match]:'';
};
const jsonText = value => value&&Object.keys(value).length?JSON.stringify(value):'';
async function fetchOrgRows(table,orgId,dateColumn,from,to){
 const rows=[];let start=0;
 while(true){
  let query=supabase.from(table).select('*').eq('organization_id',orgId).order(dateColumn||'created_at',{ascending:true});
  if(dateColumn&&from)query=query.gte(dateColumn,from);
  if(dateColumn&&to)query=query.lte(dateColumn,to);
  const {data,error}=await query.range(start,start+999);
  if(error)throw error;
  rows.push(...(data||[]));
  if(!data||data.length<1000)break;
  start+=1000;
 }
 return rows;
}
async function fetchLines(table,fk,ids,orgId){
 const result=[];
 for(let i=0;i<ids.length;i+=100){
  let start=0,done=false;
  while(!done){
   const {data,error}=await supabase.from(table).select('*').eq('organization_id',orgId).in(fk,ids.slice(i,i+100)).range(start,start+999);
   if(error)throw error;
   result.push(...(data||[]));done=!data||data.length<1000;start+=1000;
  }
 }
 return result;
}
function FdaExport({organization}) {
 const [from,setFrom]=useState(''),[to,setTo]=useState(''),[lotStart,setLotStart]=useState(''),[lotEnd,setLotEnd]=useState(''),[lotFilter,setLotFilter]=useState(''),[include,setInclude]=useState({receiving:true,shipping:true,transformation:true,lots:true}),[busy,setBusy]=useState(false),[preview,setPreview]=useState(null),[error,setError]=useState('');
 const selectedCount=Object.values(include).filter(Boolean).length;
 async function build(e){
  e.preventDefault();setBusy(true);setError('');setPreview(null);
  try{
   const start=from?new Date(from+'T00:00:00').toISOString():null;
   const end=to?new Date(to+'T23:59:59.999').toISOString():null;
   if(start&&end&&start>end)throw new Error('The start date must be before the end date.');
   if(lotStart&&lotEnd&&lotStart.localeCompare(lotEnd)>0)throw new Error('The starting lot code must sort before the ending lot code.');
   const needR=include.receiving,needS=include.shipping,needT=include.transformation,needL=include.lots;
   const [receipts,ships,transforms,lots,products,partners,facilities]=await Promise.all([
    needR?fetchOrgRows('receiving_events',organization.id,'received_at',start,end):[],
    needS?fetchOrgRows('shipping_events',organization.id,'shipped_at',start,end):[],
    needT?fetchOrgRows('transformation_events',organization.id,'performed_at',start,end):[],
    needL||needR||needS||needT?fetchOrgRows('traceability_lots',organization.id):[],
    needL||needR||needS||needT?fetchOrgRows('products',organization.id):[],
    needR||needS||needL?fetchOrgRows('trading_partners',organization.id):[],
    needR||needS||needT||needL?fetchOrgRows('facilities',organization.id):[]
   ]);
   const [rLines,sLines,tInputs,tOutputs]=await Promise.all([
    needR&&receipts.length?fetchLines('receiving_lines','receiving_event_id',receipts.map(x=>x.id),organization.id):[],
    needS&&ships.length?fetchLines('shipping_lines','shipping_event_id',ships.map(x=>x.id),organization.id):[],
    needT&&transforms.length?fetchLines('transformation_inputs','transformation_event_id',transforms.map(x=>x.id),organization.id):[],
    needT&&transforms.length?fetchLines('transformation_outputs','transformation_event_id',transforms.map(x=>x.id),organization.id):[]
   ]);
   const lotMap=new Map(lots.map(x=>[x.id,x])),productMap=new Map(products.map(x=>[x.id,x])),partnerMap=new Map(partners.map(x=>[x.id,x])),facilityMap=new Map(facilities.map(x=>[x.id,x]));
   const matches=lot=>{const code=String(lot?.traceability_lot_code||'');if(lotStart&&code.localeCompare(lotStart)<0)return false;if(lotEnd&&code.localeCompare(lotEnd)>0)return false;if(lotFilter&&!code.toLowerCase().includes(lotFilter.trim().toLowerCase()))return false;return true;};
   const receivingRows=[],shippingRows=[],transformationInputRows=[],transformationOutputRows=[],lotRows=[],gaps=[];
   const addGap=(cte,event,lot,missing)=>{if(missing.length)gaps.push([cte,event?.id||'',lot?.traceability_lot_code||'',missing.join('; ')]);};
   if(needR)for(const event of receipts){
    const lines=rLines.filter(x=>x.receiving_event_id===event.id),selected=lines.filter(x=>matches(lotMap.get(x.lot_id)));
    if(lotFilter&&!selected.length)continue;
    for(const line of (selected.length?selected:[null])){
     const lot=line?lotMap.get(line.lot_id):null,product=lot?productMap.get(lot.product_id):null,supplier=partnerMap.get(event.supplier_id),facility=facilityMap.get(event.facility_id),kde={...(event.fda_kde||{}),...(line?.fda_kde||{}),...(lot?.fda_kde||{})};
     const row={'Event Date':event.received_at,'Traceability Lot Code':lot?.traceability_lot_code||'','TLC Source':lot?.tlc_source||'','Product Description':product?.description||product?.name||'','GTIN':product?.gtin||'','Quantity':line?.quantity??'','Unit of Measure':line?.unit_of_measure||lot?.unit_of_measure||'','Supplier Name':supplier?.name||'','Supplier FDA Facility Identifier':supplier?.fda_facility_id||'','Supplier Address':addr(supplier?.address),'Receiving Location Description':event.receiving_location_description||kdeValue(kde,'receiving_location_description','location_description'),'Receiving Facility Name':facility?.name||'','Receiving Facility Address':addr(facility?.address),'Reference Document Type':kdeValue(kde,'reference_document_type'),'Reference Document Number':event.reference_document_number||kdeValue(kde,'reference_document_number'),'Carrier':event.carrier_name||'','Source Lot Code':lot?.source_lot_code||'','Scanned Code':line?.scanned_code_value||'','KDE Details (JSON)':jsonText(kde)};
     receivingRows.push(row);addGap('Receiving',event,lot,['Traceability lot code','Product description','Quantity','Unit of measure','Supplier name','Supplier address','Receiving location description','Reference document type'].filter((k,i)=>[row['Traceability Lot Code'],row['Product Description'],row.Quantity,row['Unit of Measure'],row['Supplier Name'],row['Supplier Address'],row['Receiving Location Description'],row['Reference Document Type']][i]===''));
    }
   }
   if(needS)for(const event of ships){
    const lines=sLines.filter(x=>x.shipping_event_id===event.id),selected=lines.filter(x=>matches(lotMap.get(x.lot_id)));
    if(lotFilter&&!selected.length)continue;
    for(const line of(selected.length?selected:[null])){
     const lot=line?lotMap.get(line.lot_id):null,product=lot?productMap.get(lot.product_id):null,customer=partnerMap.get(event.customer_id),facility=facilityMap.get(event.facility_id),kde={...(event.fda_kde||{}),...(line?.fda_kde||{}),...(lot?.fda_kde||{})};
     const row={'Event Date':event.shipped_at,'Traceability Lot Code':lot?.traceability_lot_code||'','Product Description':product?.description||product?.name||'','GTIN':product?.gtin||'','Quantity':line?.quantity??'','Unit of Measure':line?.unit_of_measure||lot?.unit_of_measure||'','Ship-From Location Description':event.ship_from_location_description||'','Ship-From Facility Name':facility?.name||'','Ship-From Address':addr(facility?.address),'Ship-To Location Description':event.ship_to_location_description||'','Recipient Name':customer?.name||'','Recipient FDA Facility Identifier':customer?.fda_facility_id||'','Recipient Address':addr(customer?.address),'Reference Document Type':kdeValue(kde,'reference_document_type'),'Reference Document Number':event.shipment_reference||kdeValue(kde,'reference_document_number'),'Carrier':event.carrier_name||'','Scanned Code':line?.scanned_code_value||'','KDE Details (JSON)':jsonText(kde)};
     shippingRows.push(row);addGap('Shipping',event,lot,['Traceability lot code','Product description','Quantity','Unit of measure','Ship-from location description','Ship-to location description','Recipient name','Recipient address','Reference document type'].filter((k,i)=>[row['Traceability Lot Code'],row['Product Description'],row.Quantity,row['Unit of Measure'],row['Ship-From Location Description'],row['Ship-To Location Description'],row['Recipient Name'],row['Recipient Address'],row['Reference Document Type']][i]===''));
    }
   }
   if(needT)for(const event of transforms){
    const ins=tInputs.filter(x=>x.transformation_event_id===event.id&&matches(lotMap.get(x.lot_id))),outs=tOutputs.filter(x=>x.transformation_event_id===event.id&&matches(lotMap.get(x.lot_id)));
    if(lotFilter&&!ins.length&&!outs.length)continue;
    const facility=facilityMap.get(event.facility_id),eventKde=event.fda_kde||{};
    const inputRows=ins.length?ins:[null],outputRows=outs.length?outs:[null];
    for(const input of inputRows){
     const inLot=input?lotMap.get(input.lot_id):null,inProduct=inLot?productMap.get(inLot.product_id):null,kde={...eventKde,...(input?.fda_kde||{}),...(inLot?.fda_kde||{})};
     const row={'Event Date':event.performed_at,'Transformation Description':event.process_name||'','Production Batch Code':event.production_batch_code||'','Facility Name':facility?.name||'','Facility Address':addr(facility?.address),'Input Traceability Lot Code':inLot?.traceability_lot_code||'','Input Product Description':inProduct?.description||inProduct?.name||'','Input Quantity Used':input?.quantity_used??'','Input Unit of Measure':input?.unit_of_measure||inLot?.unit_of_measure||'','Reference Document Type':kdeValue(kde,'reference_document_type'),'Reference Document Number':kdeValue(kde,'reference_document_number'),'KDE Details (JSON)':jsonText(kde)};
     transformationInputRows.push(row);
     if(input)addGap('Transformation input',event,inLot,['Transformation description','Facility address','Input traceability lot code','Input quantity'].filter((k,i)=>[row['Transformation Description'],row['Facility Address'],row['Input Traceability Lot Code'],row['Input Quantity Used']][i]===''));
    }
    for(const output of outputRows){
     const outLot=output?lotMap.get(output.lot_id):null,outProduct=outLot?productMap.get(outLot.product_id):null,kde={...eventKde,...(output?.fda_kde||{}),...(outLot?.fda_kde||{})};
     const row={'Event Date':event.performed_at,'Transformation Description':event.process_name||'','Production Batch Code':event.production_batch_code||'','Facility Name':facility?.name||'','Facility Address':addr(facility?.address),'Output Traceability Lot Code':outLot?.traceability_lot_code||'','Output Product Description':outProduct?.description||outProduct?.name||'','Output Quantity Produced':output?.quantity_produced??'','Output Unit of Measure':output?.unit_of_measure||outLot?.unit_of_measure||'','Output TLC Source':outLot?.tlc_source||'','Reference Document Type':kdeValue(kde,'reference_document_type'),'Reference Document Number':kdeValue(kde,'reference_document_number'),'KDE Details (JSON)':jsonText(kde)};
     transformationOutputRows.push(row);
     if(output)addGap('Transformation output',event,outLot,['Transformation description','Facility address','Output traceability lot code','Output quantity'].filter((k,i)=>[row['Transformation Description'],row['Facility Address'],row['Output Traceability Lot Code'],row['Output Quantity Produced']][i]===''));
    }
   }
   if(needL)for(const lot of lots.filter(matches)){
    const product=productMap.get(lot.product_id),facility=facilityMap.get(lot.facility_id),supplier=partnerMap.get(lot.supplier_id);
    lotRows.push({'Traceability Lot Code':lot.traceability_lot_code,'Source Lot Code':lot.source_lot_code||'','Product Description':product?.description||product?.name||'','GTIN':product?.gtin||'','Commodity':product?.commodity||'','Food Traceability List Flag':product?.food_traceability_listed?'Yes':'No','Quantity on Record':lot.quantity??'','Unit of Measure':lot.unit_of_measure||'','TLC Source':lot.tlc_source||'','TLC Source Reference':lot.tlc_source_reference||'','Facility':facility?.name||'','Supplier':supplier?.name||'','Harvest / Production Date':lot.harvest_or_production_date||'','Received Date':lot.received_date||'','Expiration Date':lot.expiration_date||'','Lot Status':lot.lot_status,'KDE Details (JSON)':jsonText(lot.fda_kde)});
   }
   const counts={receiving:receivingRows.length,shipping:shippingRows.length,transformation:transformationInputRows.length+transformationOutputRows.length,lots:lotRows.length,gaps:gaps.length};
   setPreview({receivingRows,shippingRows,transformationInputRows,transformationOutputRows,lotRows,gaps,counts,generatedAt:new Date().toISOString(),filters:{from:from||'All dates',to:to||'All dates',lot:(lotStart||'Start')+' to '+(lotEnd||'End')+(lotFilter?' · contains '+lotFilter:'')}});
  }catch(e){setError(e.message||'Unable to prepare the FDA export.');}
  finally{setBusy(false);}
 }
 async function download(){
  if(!preview)return;setBusy(true);setError('');
  try{
   const sheetDefs=[];
   const addSheet=(name,headers,rows)=>sheetDefs.push({name,headers,rows:rows.map(row=>headers.map(h=>row[h]===null||row[h]===undefined?'':row[h]))});
   if(include.receiving)addSheet('Receiving',FDA_SHEETS.receiving,preview.receivingRows);
   if(include.shipping)addSheet('Shipping',FDA_SHEETS.shipping,preview.shippingRows);
   if(include.transformation){addSheet('Transformation Inputs',FDA_SHEETS.transformationInput,preview.transformationInputRows);addSheet('Transformation Outputs',FDA_SHEETS.transformationOutput,preview.transformationOutputRows);}
   if(include.lots)addSheet('Traceability Lots',FDA_SHEETS.lots,preview.lotRows);
   addSheet('Data Gaps',['CTE','Event ID','Traceability Lot Code','Fields to review'],preview.gaps.map(x=>({'CTE':x[0],'Event ID':x[1],'Traceability Lot Code':x[2],'Fields to review':x[3]})));
   addSheet('Read Me',['Field','Value'],[
    {Field:'RyanTrace FDA Traceability Export',Value:''},{Field:'Organization',Value:organization.name},{Field:'Generated',Value:preview.generatedAt},
    {Field:'Date range',Value:preview.filters.from+' through '+preview.filters.to},{Field:'Lot-code filter',Value:preview.filters.lot},
    {Field:'Purpose',Value:'Electronic sortable working export of records currently stored in RyanTrace.'},
    {Field:'Important',Value:'Review the FDA request and confirm applicable CTEs, KDEs, exemptions, and scope before submission. This workbook does not certify compliance.'},
    {Field:'KDE mapping',Value:'Structured overrides stored in event, line, or lot fda_kde JSON fields are also included in KDE Details (JSON).'},
    {Field:'Data gaps',Value:'Use the Data Gaps tab to identify incomplete records. The list is a review aid, not a legal determination of required KDEs.'},
    {Field:'Regulation',Value:'21 CFR Part 1 Subpart S; see FDA Food Traceability Rule resources.'}
   ]);
   const esc=value=>String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
   const colName=n=>{let s='';while(n){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26);}return s;};
   const files={};
   const sheetXml=(sheet)=>{
    const allRows=[sheet.headers,...sheet.rows],lastCol=colName(sheet.headers.length),lastRow=allRows.length;
    const cols=sheet.headers.map((h,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.min(42,Math.max(14,String(h).length+3))+'" customWidth="1"/>').join('');
    const rows=allRows.map((row,ri)=>'<row r="'+(ri+1)+'">'+row.map((v,ci)=>{
      const ref=colName(ci+1)+(ri+1),style=ri===0?' s="1"':'';
      if(typeof v==='number'&&Number.isFinite(v))return '<c r="'+ref+'"'+style+'><v>'+v+'</v></c>';
      if(typeof v==='boolean')return '<c r="'+ref+'" t="b"'+style+'><v>'+(v?'1':'0')+'</v></c>';
      return '<c r="'+ref+'" t="inlineStr"'+style+'><is><t xml:space="preserve">'+esc(v)+'</t></is></c>';
    }).join('')+'</row>').join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
     '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'+
     '<dimension ref="A1:'+lastCol+lastRow+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+
     '<sheetFormatPr defaultRowHeight="18"/><cols>'+cols+'</cols><sheetData>'+rows+'</sheetData><autoFilter ref="A1:'+lastCol+lastRow+'"/></worksheet>';
   };
   sheetDefs.forEach((sheet,i)=>{files['xl/worksheets/sheet'+(i+1)+'.xml']=strToU8(sheetXml(sheet));});
   const sheetNodes=sheetDefs.map((s,i)=>'<sheet name="'+esc(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('');
   const rels=sheetDefs.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+
    '<Relationship Id="rId'+(sheetDefs.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';
   files['[Content_Types].xml']=strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheetDefs.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>');
   files['_rels/.rels']=strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
   files['xl/workbook.xml']=strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheetNodes+'</sheets></workbook>');
   files['xl/_rels/workbook.xml.rels']=strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rels+'</Relationships>');
   files['xl/styles.xml']=strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><name val="Calibri"/><sz val="11"/></font><font><name val="Calibri"/><sz val="11"/><b/><color rgb="FFFFFFFF"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF244C36"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
   const buffer=zipSync(files,{level:6});const blob=new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='RyanTrace-FSMA204-'+new Date().toISOString().slice(0,10)+'.xlsx';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
  }catch(e){setError(e.message||'Unable to create the Excel workbook.');}
  finally{setBusy(false);}
 }
 const toggle=(key)=>setInclude(v=>({...v,[key]:!v[key]}));
 return <div className="module-page"><div className="eyebrow dark">FSMA 204 / FDA RECORDS REQUEST</div><h1>FDA traceability export</h1><p>Prepare an electronic sortable Excel workbook from the receiving, shipping, transformation, and lot records in this organization.</p>
  <div className="panel form-panel"><div className="panel-head"><div><div className="eyebrow dark">EXPORT SCOPE</div><h3>Choose records to include</h3></div><span className="date-chip">Excel workbook (.xlsx)</span></div>
   <form onSubmit={build}><div className="export-filters"><label>Start date<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>End date<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><label>Starting lot code<input value={lotStart} onChange={e=>setLotStart(e.target.value)} placeholder="Inclusive start"/></label><label>Ending lot code<input value={lotEnd} onChange={e=>setLotEnd(e.target.value)} placeholder="Inclusive end"/></label><label>Lot code contains<input value={lotFilter} onChange={e=>setLotFilter(e.target.value)} placeholder="Optional text filter"/></label></div>
    <div className="export-checks">{[['receiving','Receiving CTE'],['shipping','Shipping CTE'],['transformation','Transformation CTE'],['lots','Traceability lot register']].map(([key,label])=><label key={key}><input type="checkbox" checked={include[key]} onChange={()=>toggle(key)}/>{label}</label>)}</div>
    <div className="export-actions"><button className="primary" type="submit" disabled={busy||selectedCount===0}>{busy?'Preparing…':<><Search size={15}/> Preview records</>}</button>{preview&&<button className="secondary" type="button" onClick={download} disabled={busy}><Download size={15}/> Download Excel workbook</button>}</div>
   </form>{error&&<div className="notice" role="alert">{error}</div>}
  </div>
  {preview&&<><div className="export-summary"><div className="export-summary-head"><div><div className="eyebrow dark">EXPORT PREVIEW</div><h3>Records ready for review</h3></div><span className="success-note"><CheckCircle2 size={14}/> Preview prepared</span></div><div className="export-counts">{[['Receiving',preview.counts.receiving],['Shipping',preview.counts.shipping],['Transformation',preview.counts.transformation],['Lots',preview.counts.lots],['Data gaps',preview.counts.gaps]].map(([k,v])=><div key={k}><b>{v}</b><small>{k}</small></div>)}</div><p className="muted">Filters: {preview.filters.from} through {preview.filters.to} · Lot code: {preview.filters.lot}</p>{preview.gaps.length>0?<div className="notice"><AlertTriangle size={15}/> {preview.gaps.length} record(s) have fields to review. Check the Data Gaps tab before sending records to FDA.</div>:<div className="success-note">No missing fields were detected by the basic RyanTrace review checks.</div>}<button className="primary export-download" onClick={download} disabled={busy}><Download size={15}/> Download sortable Excel workbook</button></div></>}
  <div className="panel export-guidance"><h3>What the export contains</h3><ul><li>Separate sortable tabs for selected CTE records and traceability lots.</li><li>A Data Gaps tab listing blank fields in the current records.</li><li>A Read Me tab describing the export scope, record mapping, and review limitations.</li><li>Existing structured KDE values are preserved in a JSON details column.</li></ul><p>FDA requests may be limited to specified foods, date ranges, or traceability lot codes. Export only the requested scope and include any additional records or explanations FDA asks for.</p><a href="https://www.fda.gov/food/food-safety-modernization-act-fsma/fsma-final-rule-requirements-additional-traceability-records-certain-foods" target="_blank" rel="noreferrer">FDA Food Traceability Rule and spreadsheet resources</a></div>
 </div>;
}

function ModulePage({path,organization,session}) {
 if(path==='/traceability')return <Traceability organization={organization}/>;
 if(path==='/fda-export')return <FdaExport organization={organization}/>;
 if(path==='/labels')return <Labels organization={organization}/>;
 const key=path==='/'?'':path.slice(1);
 const config=configs[key];
 if(config)return <RecordManager config={config} organization={organization} session={session}/>;
 return <div className="module-page"><h1>Module unavailable</h1><p>This module is not configured.</p></div>;
}

export default function Dashboard({session}) {
 const [mobileOpen,setMobileOpen]=useState(false),[organization,setOrganization]=useState(null),[loadingOrg,setLoadingOrg]=useState(true),[orgError,setOrgError]=useState('');
 const location=useLocation();const current=nav.find(n=>n.path===location.pathname);
 const loadOrganization=useCallback(async()=>{setLoadingOrg(true);setOrgError('');try{const {data,error}=await supabase.from('organization_memberships').select('organization_id,role,organizations(id,name)').eq('user_id',session.user.id);if(error)throw error;const membership=(data||[]).find(r=>r.organizations);setOrganization(membership?{...membership.organizations,role:membership.role}:null);}catch(e){setOrgError(e.message||'Unable to load organization membership.');}finally{setLoadingOrg(false);}},[session.user.id]);
 useEffect(()=>{loadOrganization();},[loadOrganization]);
 async function signOut(){await supabase.auth.signOut();}
 if(loadingOrg)return <div className="loading"><div className="spinner"/><span>Loading organization…</span></div>;
 if(orgError)return <div className="setup-wrap"><div className="setup-card"><h1>Unable to load workspace</h1><p>{orgError}</p><button className="primary full" onClick={loadOrganization}>Try again</button></div></div>;
 if(!organization)return <OrganizationSetup onCreated={loadOrganization}/>;
 return <div className="app-shell"><aside className={'sidebar '+(mobileOpen?'open':'')}><div className="side-brand"><div className="brand-mark small"><span>RT</span></div><div><b>RyanTrace</b><small>FOOD TRACEABILITY</small></div></div><div className="org-label">WORKSPACE</div><div className="org-switch"><span className="org-avatar">O</span><span>{organization.name}<small>{organization.role} access</small></span><ChevronRight size={15}/></div><nav>{nav.map(item=>{const Icon=item.icon;return <NavLink end={item.path==='/'} to={item.path} key={item.path} onClick={()=>setMobileOpen(false)}><Icon size={17}/><span>{item.label}</span></NavLink>})}</nav><div className="sidebar-bottom"><div className="secure-tag"><ShieldCheck size={15}/> Secure session</div><button onClick={signOut} className="signout"><LogOut size={16}/> Sign out</button></div></aside><main className="main-area"><header className="topbar"><button className="mobile-menu" onClick={()=>setMobileOpen(!mobileOpen)}><Menu/></button><div className="crumb">RyanTrace <span>/</span> {current?.label||'Workspace'}</div><div className="top-actions"><span className="user-email">{session.user.email}</span><span className="user-avatar">{(session.user.email||'U')[0].toUpperCase()}</span></div></header><div className="page-content"><Routes><Route path="/" element={<Overview organization={organization} session={session}/>}/>{nav.filter(n=>n.path!=='/').map(n=><Route key={n.path} path={n.path.slice(1)} element={<ModulePage path={n.path} organization={organization} session={session}/>}/>)}</Routes></div></main></div>;
}
