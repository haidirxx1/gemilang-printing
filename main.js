import { createClient } from '@supabase/supabase-js';
import './style.css';

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
const configured = Boolean(url && anon && !url.includes('YOUR_PROJECT'));
const supabase = configured ? createClient(url, anon) : null;

const materials = ['FL280','FL380','FL440','FL510 (Jerman)','Backlite','Vinyl','Vinyl Transparan','Albatros','Duratrans','PVC','Photo Paper','Oneway','Petfilm'];
const $ = (s) => document.querySelector(s);
const fmt = (n) => Number(n || 0).toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2});
const today = () => {
 const d=new Date();
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};

let session=null, profile=null, page='dashboard', reports=[], pendingReports=[], rowCounter=0, selectedReportIndex=0;
let pendingAction=null;
let reportBeingEdited=null;
let selectedDashboardMonth=null, selectedDashboardYear=null;
function shell(content){
 $('#app').innerHTML=content;
}

function brandLogo(){
 return `<svg class="gp-brand-svg" viewBox="0 0 220 150" role="img" aria-label="Logo Gemilang Printing" xmlns="http://www.w3.org/2000/svg">
  <path d="M110 5 L211 104 L9 104 Z" fill="#f4c900" stroke="#17191f" stroke-width="8" stroke-linejoin="round"/>
  <text x="110" y="96" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-size="94" font-weight="900" fill="#cf202b" stroke="#fff" stroke-width="5" paint-order="stroke">GM</text>
  <text x="110" y="137" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-size="27" font-weight="900" stroke="#fff" stroke-width="3" paint-order="stroke">
   <tspan fill="#17191f">P</tspan><tspan fill="#d92b32">R</tspan><tspan fill="#f0c400">I</tspan><tspan fill="#159bd1">N</tspan><tspan fill="#159d68">T</tspan><tspan fill="#db278b">I</tspan><tspan fill="#159bd1">N</tspan><tspan fill="#9b5ca8">G</tspan>
  </text>
 </svg>`;
}

function loginView(message=''){
 shell(`<main class="login-wrap"><section class="login-card"><div class="logo gp-logo-box">${brandLogo()}</div><p class="eyebrow">PRODUCTION MANAGEMENT SYSTEM</p><h1>GEMILANG PRINTING</h1><p class="muted">Login diperlukan untuk mengelola dan menyimpan produksi.</p>${message?`<div class="alert">${esc(message)}</div>`:''}<form id="login-form"><label>Email</label><input id="email" type="email" autocomplete="username" placeholder="nama@email.com" required/><label>Password</label><input id="password" type="password" autocomplete="current-password" placeholder="Masukkan password" required/><button class="primary full" type="submit">Masuk</button></form><button type="button" id="back-dashboard" class="ghost full" style="margin-top:12px">← Kembali ke Dashboard</button><small>Gunakan akun yang telah dibuat oleh pemilik sistem.</small></section></main>`);

 $('#login-form').addEventListener('submit', async e=>{
  e.preventDefault();
  const b=e.submitter;
  b.disabled=true;
  b.textContent='Memeriksa...';

  const {error}=await supabase.auth.signInWithPassword({
   email:$('#email').value.trim(),
   password:$('#password').value
  });

  if(error){
   loginView(error.message==='Invalid login credentials'?'Email atau password salah.':error.message);
  }else{
   await boot();
  }
 });

 $('#back-dashboard').onclick=()=>{
  pendingAction=null;
  reportBeingEdited=null;
  page='dashboard';
  appView();
 };
}

function setupView(){
 shell(`<main class="login-wrap"><section class="login-card"><div class="logo">GP</div><h1>Konfigurasi Cloud</h1><p>Hubungkan aplikasi ke proyek database Supabase terlebih dahulu.</p><ol><li>Buat proyek Supabase.</li><li>Salin Project URL dan anon/public key.</li><li>Isi file <code>.env</code> sesuai contoh.</li><li>Jalankan SQL dari folder <code>supabase</code>.</li></ol><p class="alert">Belum ada koneksi cloud. Aplikasi tidak akan menyimpan data produksi sampai konfigurasi selesai.</p></section></main>`);
}

/* MENU UTAMA + SIDEBAR HP */
function appView(){
 const userLabel=session
  ?`${esc(profile?.full_name||session.user.email)}<br/>${esc(profile?.role||'user')}`
  :'Akses publik<br/>Lihat laporan';

 shell(`<div class="layout" id="app-layout">
 <div class="sidebar-backdrop" id="sidebar-backdrop"></div>

 <aside class="side" id="app-sidebar">
  <div class="brand">
   <div class="logo smalllogo gp-logo-box">${brandLogo()}</div>
   <div>
    <b>GEMILANG PRINTING</b>
    <small>PRODUCTION SYSTEM</small>
   </div>
  </div>

  <nav>
   ${[['dashboard','▦','Dashboard'],...(canCreateProduction()?[['input','＋','Input Produksi']]:!session?[['login','↪','Login Petugas']]:[]),...(isActiveOperator()?[['review','✓','Laporan Belum Disetujui']]:[]),['archive','▤','Arsip Laporan']].map(([p,i,t])=>`<button data-page="${p}" class="${page===p?'active':''}" style="display:flex;align-items:center;gap:8px">${i} ${t}${p==='review'?'<span id="pending-count" style="margin-left:auto;min-width:20px;height:20px;padding:0 6px;border-radius:20px;background:#e8f5f1;color:#16776f;font-size:11px;font-weight:800;display:inline-flex;align-items:center;justify-content:center">0</span>':''}</button>`).join('')}
  </nav>

  <div class="sidebottom">
   <small>${userLabel}</small>
   ${session?'<button id="logout" class="ghost">Keluar</button>':''}
  </div>
 </aside>

 <main class="main">
  <header>
   <button type="button" id="menu-toggle" class="menu-toggle" aria-label="Buka menu">☰</button>
   <b>${page==='dashboard'?'Dashboard':page==='input'?'Input Produksi':page==='review'?'Laporan Belum Disetujui':'Arsip Laporan'}</b>
   <span class="pill">${session?'LOGIN AKTIF':'AKSES PUBLIK'}</span>
  </header>
  <section class="content" id="view"></section>
 </main>
 </div>`);

 const layout=$('#app-layout');
 const toggle=$('#menu-toggle');
 const backdrop=$('#sidebar-backdrop');

 toggle.onclick=()=>layout.classList.toggle('menu-open');
 backdrop.onclick=()=>layout.classList.remove('menu-open');

 const logout=$('#logout');
 if(logout)logout.onclick=async()=>{
  await supabase.auth.signOut();
  session=null;
  profile=null;
  reportBeingEdited=null;
  pendingAction=null;
  page='dashboard';
  appView();
 };

 document.querySelectorAll('[data-page]').forEach(b=>{
  b.onclick=()=>{
   page=b.dataset.page;
   layout.classList.remove('menu-open');

   if(page==='login'){ loginView(); return; }
   if(page==='input'&&!canCreateProduction()){
    if(!session)loginView();
    else { page='dashboard'; alert('Akun ini tidak memiliki izin input produksi.'); appView(); }
    return;
   }
   appView();
  };
 });

 loadPage();
}

async function loadProfile(){
 if(!session)return;
 const {data,error}=await supabase.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
 if(error)throw error;
 profile=data;
}

function isActiveOperator(){ return Boolean(session&&profile?.active===true&&['owner','employee'].includes(profile?.role)); }
function isOwner(){ return Boolean(session&&profile?.active===true&&profile?.role==='owner'); }
function canCreateProduction(){ return isActiveOperator(); }
function archiveActions(reportId,label='Edit',status='approved'){
 return isOwner()
  ? `${status==='pending'?`<button type="button" class="primary" data-report-approve="${esc(reportId)}">✓ Setujui</button>`:''}<button type="button" class="gp-edit-btn" data-report-edit="${esc(reportId)}">✎ ${label}</button><button type="button" class="gp-delete-btn" data-report-delete="${esc(reportId)}">▤ Hapus</button>`
  : '<span class="muted">Akses lihat saja</span>';
}

async function loadPage(){
 const v=$('#view');

 if(page==='input'&&!session){
  loginView();
  return;
 }

 v.innerHTML='<p class="muted">Memuat data cloud...</p>';

 if(page==='input'){
  renderInput();
  return;
 }
 if(page==='review'&&!isActiveOperator()){
  page='dashboard';
  appView();
  return;
 }

 const {data,error}=await supabase.from('production_reports')
  .select('id,report_no,report_date,created_at,approval_status,created_by,approved_at,production_items(id,category,material,product_type,width_cm,length_cm,qty,area_m2,material_source,notes)')
  .order('report_date',{ascending:false})
  .order('created_at',{ascending:false});

 if(error){
  v.innerHTML=`<div class="alert">Gagal mengambil data: ${esc(error.message)}</div>`;
  return;
 }

 const allReports=data||[];
 pendingReports=allReports.filter(r=>r.approval_status==='pending'&&(isOwner()||r.created_by===session?.user?.id));
 reports=allReports.filter(r=>r.approval_status==='approved');
 const pendingBadge=$('#pending-count');
 if(pendingBadge){pendingBadge.textContent=String(pendingReports.length);pendingBadge.style.display=pendingReports.length?'inline-flex':'none';}

 if(page==='review'){
  renderReview();
  return;
 }
 if(page==='archive'){
  renderArchive();
  return;
 }

 renderDashboard();
}

function roundArea(value){
 return Math.round((Number(value||0)+Number.EPSILON)*100)/100;
}

function aggregate(){
 let a={out:0,inn:0,dtf:0,shirts:0};
 reports.forEach(r=>(r.production_items||[]).forEach(x=>{
  let n=roundArea(Number(x.area_m2)||((Number(x.width_cm)*Number(x.length_cm)*Number(x.qty))/10000)||0);
  if(x.category==='Outdoor')a.out+=n;
  else if(x.category==='Indoor')a.inn+=n;
  else if(x.category==='DTF')a.dtf+=n;
  else if(x.category==='DTF + KAOS')a.shirts+=Number(x.qty)||0;
 }));
 return a;
}

function reportArea(item){
 return roundArea(Number(item.area_m2)||((Number(item.width_cm)*Number(item.length_cm)*Number(item.qty))/10000)||0);
}

function reportDtfRollMeters(item){
 return reportArea(item)/0.6;
}

function dateText(value){
 if(!value)return '-';
 const d=new Date(value+'T00:00:00');
 return Number.isNaN(d.getTime())?value:d.toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'});
}

/* DASHBOARD - TAMPILAN DIPERTAHANKAN */
function renderDashboard(){
 selectedReportIndex=Math.min(Math.max(0,selectedReportIndex),Math.max(0,reports.length-1));
 const latest=reports[selectedReportIndex]||null;
 const latestItems=latest?.production_items||[];
 const now=new Date();
 const months=[];

 for(let i=11;i>=0;i--){
  const d=new Date(now.getFullYear(),now.getMonth()-i,1);
  months.push({
   year:d.getFullYear(),
   month:d.getMonth(),
   label:d.toLocaleDateString('id-ID',{month:'short'}),
   out:0,inn:0,dtf:0,count:0
  });
 }

 reports.forEach(report=>{
  const d=new Date((report.report_date||'')+'T00:00:00');
  if(Number.isNaN(d.getTime()))return;
  const slot=months.find(m=>m.year===d.getFullYear()&&m.month===d.getMonth());
  if(!slot)return;
  slot.count++;
  (report.production_items||[]).forEach(item=>{
   if(item.category==='Outdoor')slot.out+=reportArea(item);
   else if(item.category==='Indoor')slot.inn+=reportArea(item);
   else if(item.category==='DTF')slot.dtf+=reportDtfRollMeters(item);
  });
 });

 const maxOut=Math.max(1,...months.map(m=>m.out));
 const maxIn=Math.max(1,...months.map(m=>m.inn));
 const maxDtf=Math.max(1,...months.map(m=>m.dtf));

 const chart=months.map(m=>{
  const hOut=m.out?Math.max(3,m.out/maxOut*145):0;
  const hIn=m.inn?Math.max(3,m.inn/maxIn*145):0;
  const hDtf=m.dtf?Math.max(3,m.dtf/maxDtf*145):0;
  return `<div class="gp-month-col" title="${m.label} ${m.year} · Outdoor ${fmt(m.out)} m² · Indoor ${fmt(m.inn)} m² · DTF 60 × ${fmt(m.dtf)} m"><div class="gp-bars"><i style="height:${hOut}px;background:#159879"></i><i style="height:${hIn}px;background:#5793d5"></i><i style="height:${hDtf}px;background:#a47bd1"></i></div><small>${m.label}</small></div>`;
 }).join('');

 const current=months[months.length-1];
 const latestDtfRoll=latestItems.filter(x=>x.category==='DTF').reduce((s,x)=>s+reportDtfRollMeters(x),0);
 const latestShirtPcs=latestItems.filter(x=>x.category==='DTF + KAOS').reduce((s,x)=>s+(Number(x.qty)||0),0);
 const currentDtfRoll=current.dtf;

 const categoryTag=(cat)=>`<span class="gp-cat-tag ${cat==='Outdoor'?'outdoor':cat==='Indoor'?'indoor':'dtf'}">${esc(cat||'-')}</span>`;
const monthNames=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
 if(selectedDashboardMonth===null)selectedDashboardMonth=now.getMonth();
if(selectedDashboardYear===null)selectedDashboardYear=now.getFullYear();
 const years=[...new Set([now.getFullYear(),...reports.map(r=>new Date((r.report_date||'')+'T00:00:00').getFullYear()).filter(Number.isFinite)])].sort((a,b)=>b-a);
 const selectedReports=reports.filter(r=>{
const d=new Date((r.report_date||'')+'T00:00:00');
return !isNaN(d.getTime())&&d.getFullYear()===selectedDashboardYear&&d.getMonth()===selectedDashboardMonth;
});
 const selectedItems=selectedReports.flatMap(r=>r.production_items||[]);
const selectedOut=selectedItems.filter(x=>x.category==='Outdoor').reduce((s,x)=>s+reportArea(x),0);
const selectedIn=selectedItems.filter(x=>x.category==='Indoor').reduce((s,x)=>s+reportArea(x),0);
const selectedDtf=selectedItems.filter(x=>x.category==='DTF').reduce((s,x)=>s+reportDtfRollMeters(x),0);
const selectedShirts=selectedItems.filter(x=>x.category==='DTF + KAOS').reduce((s,x)=>s+(Number(x.qty)||0),0);
 const selectedCustomerArea=selectedItems.filter(x=>x.material_source==='Bahan Customer'&&x.category!=='DTF + KAOS').reduce((s,x)=>s+reportArea(x),0);
 const selectedMaterials=(()=>{
const map=new Map();
selectedItems.filter(x=>!['dtf','dtf + kaos'].includes(String(x.category||'').trim().toLowerCase())).forEach(x=>{
const key=(x.category||'-')+'|'+(x.material||'-')+'|'+(x.material_source||'Bahan Toko');
const v=map.get(key)||{category:x.category,material:x.material,source:x.material_source||'Bahan Toko',qty:0,amount:0,notes:[]};
v.qty+=Number(x.qty)||0;
v.amount+=x.category==='DTF'?reportDtfRollMeters(x):reportArea(x);
if(x.notes&&!v.notes.includes(x.notes))v.notes.push(x.notes);
map.set(key,v);
});
return [...map.values()];
})();
 const detail=latestItems.length?`<div class="table-scroll"><table><thead><tr><th>No</th><th>Kategori</th><th>Bahan</th><th>Ukuran (cm)</th><th>Qty</th><th>Pemakaian</th><th>Sumber / Keterangan</th></tr></thead><tbody>${latestItems.map((x,i)=>`<tr><td class="gp-row-no">${i+1}</td><td>${categoryTag(x.category)}</td><td><b>${esc(x.product_type&&x.product_type!=='Cetak Biasa'?x.product_type+' · ':'')}${esc(x.material||'-')}</b></td><td>${x.category==='DTF + KAOS'?'-':`${fmt(x.width_cm)} × ${fmt(x.length_cm)}`}</td><td>${Number(x.qty)||0}${x.category==='DTF + KAOS'?' pcs':''}</td><td class="gp-usage">${x.category==='DTF + KAOS'?`${Number(x.qty)||0} PCS`:x.category==='DTF'?`60 × ${fmt(reportDtfRollMeters(x))} m`:`${fmt(reportArea(x))} m²`}</td><td>${esc(x.material_source||'Bahan Toko')}${x.notes?' · '+esc(x.notes):''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">Belum ada rincian pekerjaan pada laporan ini.</p>';

 const materialTotals=(()=>{
  const map=new Map();
  latestItems.filter(x=>x.category!=='DTF + KAOS').forEach(x=>{
   const key=(x.category||'-')+'|'+(x.material||'-')+'|'+(x.material_source||'Bahan Toko');
   const cur=map.get(key)||{category:x.category,material:x.material,source:x.material_source||'Bahan Toko',qty:0,amount:0};
   cur.qty+=Number(x.qty)||0;
   cur.amount+=x.category==='DTF'?reportDtfRollMeters(x):reportArea(x);
   map.set(key,cur);
  });
  return [...map.values()];
 })();

 const materialSummary=materialTotals.length?`<div class="gp-material-summary">${materialTotals.map(x=>`<div class="gp-material-row"><div>${categoryTag(x.category)}<b>${esc(x.material||'-')}</b><small>${x.qty} lembar · ${esc(x.source)}</small></div><strong>${x.category==='DTF'?`60 × ${fmt(x.amount)} m`:`${fmt(x.amount)} m²`}</strong></div>`).join('')}</div>`:'';

 $('#view').innerHTML=`<style>
 #view .gp-dashboard{max-width:1200px;margin:0 auto;display:grid;gap:18px}
 #view .gp-dash-head{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}
 #view .gp-dash-head h1{margin:4px 0;font-size:clamp(25px,3vw,34px)}
 #view .gp-dash-head p{margin:0;color:#718078;font-size:14px}
 #view .gp-latest{border:1px solid #e2e9e6;border-radius:18px;padding:22px;background:#fff;box-shadow:0 8px 24px rgba(23,55,42,.045)}
 #view .gp-latest-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
 #view .gp-report-nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 #view .gp-report-nav button{min-height:36px;padding:0 12px;border:1px solid #dce7e1;border-radius:9px;background:#f8fbf9;color:#315347;font-size:12px;font-weight:700}
 #view .gp-report-nav button:disabled{opacity:.38;cursor:not-allowed}
 #view .gp-report-nav span{font-size:12px;color:#718078;font-weight:700;white-space:nowrap}
 #view .gp-latest-top h2{margin:0 0 5px;font-size:20px}
 #view .gp-sub{color:#718078;font-size:13px}
 #view .gp-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:20px 0 22px}
 #view .gp-metric{min-width:0;padding:14px 15px;border:1px solid #e7eee9;border-radius:13px;background:linear-gradient(180deg,#fbfdfc,#f6faf7)}
 #view .gp-metric small{display:block;color:#718078;font-size:10px;font-weight:750;letter-spacing:.55px;margin-bottom:7px}
 #view .gp-metric b{font-size:19px;line-height:1.25;color:#173d32;display:block;overflow-wrap:anywhere}
 #view .gp-latest .table-scroll{overflow:auto;border:1px solid #e6ede9;border-radius:12px}
 #view .gp-latest table{width:100%;min-width:650px;border-collapse:collapse;font-size:13px}
 #view .gp-latest thead th{background:#edf4f0;color:#38564a;text-align:left;font-size:10px;letter-spacing:.5px;text-transform:uppercase;padding:13px 14px;white-space:nowrap}
 #view .gp-latest tbody td{padding:13px 14px;border-top:1px solid #edf1ee;color:#40534a;white-space:nowrap}
 #view .gp-latest tbody tr:nth-child(even){background:#fafcfb}
 #view .gp-latest tbody tr:hover{background:#f0f7f3}
 #view .gp-row-no{color:#829189;font-variant-numeric:tabular-nums}
 #view .gp-cat-tag{display:inline-flex;align-items:center;padding:5px 9px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:.25px}
 #view .gp-cat-tag.outdoor{background:#e5f5ef;color:#08775e}
 #view .gp-cat-tag.indoor{background:#eaf2fc;color:#356ca8}
 #view .gp-cat-tag.dtf{background:#f2eafa;color:#8053a8}
 #view .gp-usage{font-weight:750;color:#203f34;font-variant-numeric:tabular-nums}
 #view .gp-report-actions{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0 20px}
 #view .gp-report-actions button{min-height:38px;padding:0 13px;border-radius:9px;font-size:12px;font-weight:750}
 #view .gp-material-title{margin:20px 0 10px;font-size:14px;color:#29483c}
 #view .gp-material-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
 #view .gp-material-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;border:1px solid #e8efeb;border-radius:11px;background:#fbfdfc}
 #view .gp-material-row>div{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
 #view .gp-material-row b{font-size:12px;color:#344b40}
 #view .gp-material-row small{font-size:11px;color:#829189}
 #view .gp-material-row strong{font-size:12px;color:#173d32;text-align:right;white-space:nowrap}
 #view .gp-chart{border:1px solid #e2e9e6;border-radius:16px;padding:18px;background:#fff}
 #view .gp-chart h2{margin:0 0 5px;font-size:19px}
 #view .gp-chart-area{display:flex;align-items:flex-end;gap:clamp(5px,1.5vw,15px);height:190px;padding:12px 2px 0;border-bottom:1px solid #dce5e1;overflow-x:auto}
 #view .gp-month-col{min-width:35px;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:7px}
 #view .gp-bars{height:100%;width:100%;display:flex;align-items:flex-end;justify-content:center;gap:3px}
 #view .gp-bars i{display:block;width:7px;max-height:145px;border-radius:4px 4px 0 0}
 #view .gp-month-col small{font-size:11px;color:#718078}
 #view .gp-legend{display:flex;gap:16px;flex-wrap:wrap;margin-top:13px;font-size:12px;color:#52625b}
 #view .gp-dot{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:5px}
 #view .gp-section-title{margin:0 0 12px;font-size:17px;color:#203b32}
 @media(max-width:800px){#view .gp-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @media(max-width:480px){#view .gp-latest,#view .gp-chart{padding:14px}#view .gp-metrics{gap:9px}#view .gp-metric{padding:12px}#view .gp-metric b{font-size:17px}#view .gp-chart-area{gap:5px}#view .gp-material-summary{grid-template-columns:1fr}#view .gp-material-row{align-items:flex-start;flex-direction:column}#view .gp-material-row strong{text-align:left}}
 @page{size:A4 portrait;margin:8mm}
 #view .gp-print-brand{display:none}
 #view .gp-print-logo{display:block!important;width:82px;height:56px;flex:0 0 56px;margin:0 0 5px;overflow:visible}
 #view .gp-print-logo .gp-brand-svg{display:block!important;width:100%!important;height:100%!important;max-width:none!important;overflow:visible}

 @media print{
  html,body{background:#fff!important;margin:0!important;padding:0!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  /* Isolasi laporan: sembunyikan elemen lain dan lepaskan kotak layout induk */
  body *:not(:has(.gp-print-report)):not(.gp-print-report):not(.gp-print-report *){display:none!important}
  body *:has(.gp-print-report){display:contents!important}
  #view .gp-print-report{display:block!important;position:static!important;left:auto!important;top:auto!important;width:100%!important;max-width:none!important;height:auto!important;max-height:none!important;overflow:visible!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:#fff!important}
  #view .gp-print-report *{visibility:visible!important}
  #view .gp-print-brand{display:flex!important;flex-direction:column;gap:3px;padding-bottom:12px;margin-bottom:14px;border-bottom:2px solid #1d6b52;color:#183c30}
  #view .gp-print-logo{display:block!important;width:82px!important;height:56px!important;flex:none!important;margin:0 0 5px!important;overflow:visible!important}
  #view .gp-print-logo .gp-brand-svg{display:block!important;width:100%!important;height:100%!important;max-width:none!important;overflow:visible!important}

  #view .gp-print-brand strong{font-size:19px;letter-spacing:1px}
  #view .gp-print-brand span{font-size:10px;letter-spacing:1.4px;font-weight:700;color:#63766c}
  #view .gp-report-actions{display:none!important}
  #view .gp-latest-top{margin-bottom:12px}
  #view .gp-latest-top h2{font-size:17px!important}
  #view .gp-sub{font-size:10px!important}
  #view .gp-metrics{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:7px!important;margin:12px 0 18px!important}
  #view .gp-metric{padding:9px!important;border:1px solid #dfe8e3!important;border-radius:7px!important;background:#f8fbf9!important}
  #view .gp-metric small{font-size:9px!important;margin-bottom:5px!important;letter-spacing:.25px!important}
  #view .gp-metric b{font-size:15px!important;line-height:1.25!important}
  #view .gp-section-title{font-size:13px!important;margin:0 0 8px!important}
  #view .gp-latest .table-scroll{overflow:visible!important;border:1px solid #dfe7e2!important;border-radius:7px!important}
  #view .gp-latest table{width:100%!important;min-width:0!important;table-layout:fixed!important;border-collapse:collapse!important;font-size:10px!important}
  #view .gp-latest th,#view .gp-latest td{padding:9px 7px!important;white-space:normal!important;overflow-wrap:anywhere!important;font-size:10px!important}
  #view .gp-latest th:nth-child(1),#view .gp-latest td:nth-child(1){width:5%}
  #view .gp-latest th:nth-child(2),#view .gp-latest td:nth-child(2){width:16%}
  #view .gp-latest th:nth-child(3),#view .gp-latest td:nth-child(3){width:23%}
  #view .gp-latest th:nth-child(4),#view .gp-latest td:nth-child(4){width:24%}
  #view .gp-latest th:nth-child(5),#view .gp-latest td:nth-child(5){width:8%}
  #view .gp-latest th:nth-child(6),#view .gp-latest td:nth-child(6){width:24%}
  #view .gp-cat-tag{font-size:8px!important;padding:3px 5px!important}
  #view .gp-material-title{font-size:13px!important;margin:16px 0 8px!important}
  #view .gp-material-summary{display:grid!important;grid-template-columns:1fr!important;gap:5px!important}
  #view .gp-material-row{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;padding:7px 9px!important;border:1px solid #e5ece8!important;border-radius:6px!important;background:#fff!important;break-inside:avoid!important}
  #view .gp-material-row>div{gap:7px!important}
  #view .gp-material-row b,#view .gp-material-row strong{font-size:10px!important}
  #view .gp-material-row small{font-size:9px!important}
  #view .gp-material-row strong{white-space:nowrap!important}
  #view .gp-latest .table-scroll{height:auto!important;max-height:none!important;overflow:visible!important;display:block!important;break-inside:auto!important;page-break-inside:auto!important}
  #view .gp-latest table{height:auto!important;max-height:none!important;display:table!important;table-layout:fixed!important;break-inside:auto!important;page-break-inside:auto!important}
  #view .gp-latest thead{display:table-header-group!important}
  #view .gp-latest tbody{display:table-row-group!important}
  #view .gp-latest tr{height:auto!important;min-height:0!important;break-inside:avoid!important;page-break-inside:avoid!important}
  #view .gp-latest th,#view .gp-latest td{height:auto!important;min-height:0!important;line-height:1.3!important;vertical-align:middle!important}
  #view .gp-latest thead th{padding:8px 6px!important}
  #view .gp-latest tbody td{padding:8px 6px!important}
  #view .gp-material-summary{break-inside:auto!important;page-break-inside:auto!important}
  #view .gp-material-row{break-inside:avoid!important;page-break-inside:avoid!important}

  /* RESET TOTAL TABEL MOBILE KHUSUS CETAK A4 */
  #view .gp-print-report .table-scroll{display:block!important;width:100%!important;max-width:100%!important;height:auto!important;max-height:none!important;overflow:visible!important;border:1px solid #dfe7e2!important;break-inside:auto!important}
  #view .gp-print-report table{display:table!important;width:100%!important;min-width:0!important;max-width:100%!important;height:auto!important;table-layout:fixed!important;border-collapse:collapse!important;border-spacing:0!important;white-space:normal!important;font-size:10px!important}
  #view .gp-print-report thead{display:table-header-group!important;height:auto!important}
  #view .gp-print-report tbody{display:table-row-group!important;height:auto!important;gap:0!important}
  #view .gp-print-report tr{display:table-row!important;height:auto!important;min-height:0!important;max-height:none!important;padding:0!important;margin:0!important;border:0!important;box-shadow:none!important;break-inside:avoid!important;page-break-inside:avoid!important}
  #view .gp-print-report th,#view .gp-print-report td{display:table-cell!important;height:auto!important;min-height:0!important;max-height:none!important;padding:5px 4px!important;margin:0!important;line-height:1.15!important;font-size:8px!important;white-space:normal!important;overflow-wrap:anywhere!important;word-break:normal!important;vertical-align:middle!important}
  #view .gp-print-report th:nth-child(1),#view .gp-print-report td:nth-child(1){width:4%!important}
  #view .gp-print-report th:nth-child(2),#view .gp-print-report td:nth-child(2){width:13%!important}
  #view .gp-print-report th:nth-child(3),#view .gp-print-report td:nth-child(3){width:15%!important}
  #view .gp-print-report th:nth-child(4),#view .gp-print-report td:nth-child(4){width:20%!important}
  #view .gp-print-report th:nth-child(5),#view .gp-print-report td:nth-child(5){width:7%!important}
  #view .gp-print-report th:nth-child(6),#view .gp-print-report td:nth-child(6){width:15%!important}
  #view .gp-print-report th:nth-child(7),#view .gp-print-report td:nth-child(7){width:26%!important}
  /* CETAK A4: PROFESIONAL, JELAS, DAN RINGKAS */
  #view .gp-print-report{
   zoom:1!important;transform:none!important;width:100%!important;max-width:100%!important;
   height:auto!important;max-height:none!important;overflow:visible!important;
   box-sizing:border-box!important;break-inside:avoid!important;page-break-inside:avoid!important;
  }
  #view .gp-print-brand{padding-bottom:8px!important;margin-bottom:9px!important;gap:2px!important}
  #view .gp-print-brand strong{font-size:20px!important;letter-spacing:.8px!important}
  #view .gp-print-brand span{font-size:9px!important}
  #view .gp-latest-top{margin-bottom:8px!important}
  #view .gp-latest-top h2{font-size:18px!important;margin:0 0 3px!important}
  #view .gp-latest-top .eyebrow{font-size:9px!important;margin-bottom:3px!important}
  #view .gp-sub{font-size:9px!important}
  #view .gp-report-nav{display:none!important}
  #view .gp-metrics{gap:6px!important;margin:9px 0 12px!important}
  #view .gp-metric{padding:8px!important;border-radius:6px!important}
  #view .gp-metric small{font-size:8px!important;margin-bottom:3px!important}
  #view .gp-metric b{font-size:12px!important;line-height:1.15!important}
  #view .gp-section-title,#view .gp-material-title{font-size:12px!important;margin:9px 0 6px!important}
  #view .gp-print-report .table-scroll{border-radius:6px!important}
  #view .gp-print-report table{font-size:9px!important}
  #view .gp-print-report th,#view .gp-print-report td{font-size:9px!important;padding:6px 5px!important;line-height:1.2!important}
  #view .gp-print-report .gp-cat-tag{font-size:8px!important;padding:2px 4px!important}
  #view .gp-material-summary{gap:4px!important}
  #view .gp-material-row{padding:5px 7px!important;border-radius:5px!important}
  #view .gp-material-row>div{gap:5px!important}
  #view .gp-material-row b,#view .gp-material-row strong{font-size:9px!important}
  #view .gp-material-row small{font-size:8px!important}
  #view .gp-print-report *{box-sizing:border-box!important}
  #view .gp-print-report thead th{background:#edf4f0!important}
  /* HIERARKI INFORMASI: utamakan nomor laporan, hasil produksi, lalu detail */
  #view .gp-print-brand{padding:0 0 13px!important;margin:0 0 16px!important;border-bottom:3px solid #c92332!important;gap:4px!important}
  #view .gp-print-brand strong{font-size:25px!important;line-height:1.15!important;letter-spacing:1px!important;color:#20232b!important}
  #view .gp-print-brand span{font-size:11px!important;letter-spacing:1.5px!important;color:#666b75!important}
  #view .gp-latest-top{margin:0 0 15px!important}
  #view .gp-latest-top .eyebrow{font-size:10px!important;letter-spacing:1.2px!important;color:#b3202d!important;font-weight:800!important}
  #view .gp-latest-top h2{font-size:25px!important;line-height:1.2!important;margin:3px 0 5px!important;color:#20232b!important}
  #view .gp-sub{font-size:11px!important;color:#626773!important}
  #view .gp-metrics{gap:9px!important;margin:15px 0 22px!important}
  #view .gp-metric{min-height:76px!important;padding:12px 11px!important;border:1px solid #d9dce2!important;border-top:4px solid #c92332!important;border-radius:9px!important;background:#f8f9fb!important}
  #view .gp-metric:nth-child(2){border-top-color:#e4b51a!important}
  #view .gp-metric:nth-child(3){border-top-color:#3487bf!important}
  #view .gp-metric:nth-child(4){border-top-color:#39966e!important}
  #view .gp-metric small{font-size:10px!important;line-height:1.25!important;letter-spacing:.45px!important;color:#555b66!important;font-weight:700!important}
  #view .gp-metric b{display:block!important;font-size:19px!important;line-height:1.3!important;color:#20232b!important;margin-top:5px!important}
  #view .gp-section-title,#view .gp-material-title{font-size:16px!important;line-height:1.25!important;margin:18px 0 10px!important;color:#20232b!important;font-weight:800!important}
  #view .gp-print-report .table-scroll{border:1px solid #cfd3da!important;border-radius:8px!important}
  #view .gp-print-report table{font-size:11px!important}
  #view .gp-print-report th{font-size:10px!important;line-height:1.25!important;padding:11px 7px!important;color:#343944!important;font-weight:800!important;background:#eceff3!important}
  #view .gp-print-report td{font-size:11px!important;line-height:1.4!important;padding:12px 7px!important;color:#292d36!important}
  #view .gp-print-report tbody tr:nth-child(even){background:#f7f8fa!important}
  #view .gp-print-report .gp-cat-tag{font-size:10px!important;padding:4px 6px!important;font-weight:800!important}
  #view .gp-material-summary{gap:7px!important}
  #view .gp-material-row{padding:11px 12px!important;border:1px solid #d9dce2!important;border-left:4px solid #c92332!important;border-radius:8px!important;background:#fafbfc!important}
  #view .gp-material-row b,#view .gp-material-row strong{font-size:12px!important;color:#20232b!important}
  #view .gp-material-row small{font-size:10px!important;color:#5f6570!important}
  #view .gp-material-row strong{font-size:13px!important;color:#a91d2a!important}

  /* Fokus visual: tanggal dan tiga angka produksi utama */
  #view .gp-report-date{display:flex!important;flex-direction:column!important;gap:3px!important;margin:8px 0 3px!important;padding:11px 14px!important;border-left:5px solid #c92332!important;border-radius:7px!important;background:#fff2f2!important}
  #view .gp-report-date small{font-size:10px!important;letter-spacing:1.1px!important;font-weight:800!important;color:#9d1c29!important}
  #view .gp-report-date strong{font-size:23px!important;line-height:1.2!important;color:#20232b!important}
  #view .gp-item-count{display:block!important;margin-top:5px!important;font-size:10px!important}
  #view .gp-production-focus{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:10px!important}
  #view .gp-production-focus .gp-metric{min-height:105px!important;padding:15px 12px!important;justify-content:center!important}
  #view .gp-production-focus .gp-metric small{font-size:11px!important;letter-spacing:.7px!important}
  #view .gp-production-focus .gp-metric b{font-size:25px!important;line-height:1.2!important;white-space:normal!important}
  #view .gp-production-focus .gp-metric b span{font-size:13px!important;font-weight:700!important}
  #view .gp-production-focus .gp-outdoor{border-top-color:#c92332!important;background:#fff7f7!important}
  #view .gp-production-focus .gp-indoor{border-top-color:#3487bf!important;background:#f4f9ff!important}
  #view .gp-production-focus .gp-dtf{border-top-color:#39966e!important;background:#f3faf6!important}
  #view .gp-production-focus .gp-shirts{border-top-color:#e4b51a!important;background:#fffbef!important}
  @media(max-width:600px){#view .gp-production-focus{grid-template-columns:1fr!important}}
  @media print{
    #view .gp-report-date{margin:8px 0 14px!important;padding:14px 17px!important;border-left-width:6px!important}
    #view .gp-report-date small{font-size:12px!important}
    #view .gp-report-date strong{font-size:30px!important}
    #view .gp-latest-top h2{font-size:17px!important;color:#656b75!important}
    #view .gp-item-count{font-size:11px!important}
    #view .gp-production-focus{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:10px!important;margin:15px 0 24px!important}
    #view .gp-production-focus .gp-metric{min-height:112px!important;padding:15px 11px!important}
    #view .gp-production-focus .gp-metric small{font-size:11px!important;line-height:1.3!important}
    #view .gp-production-focus .gp-metric b{font-size:23px!important;line-height:1.25!important;margin-top:9px!important}
    #view .gp-production-focus .gp-metric b span{font-size:13px!important}
  }
  /* FINAL READABILITY PASS: gunakan ruang A4 untuk teks dan rincian */
  @page{size:A4 portrait;margin:12mm}
  #view .gp-print-report{font-family:Arial,sans-serif!important;font-size:13px!important;line-height:1.45!important;break-inside:auto!important;page-break-inside:auto!important}
  #view .gp-print-brand{padding:0 0 15px!important;margin:0 0 20px!important;border-bottom:3px solid #c92332!important;gap:5px!important}
  #view .gp-print-brand strong{font-size:27px!important;line-height:1.2!important;letter-spacing:1px!important;color:#20232b!important}
  #view .gp-print-brand span{font-size:12px!important;letter-spacing:1.5px!important;color:#555b66!important}
  #view .gp-latest-top{margin:0 0 18px!important}
  #view .gp-latest-top .eyebrow{font-size:12px!important;letter-spacing:1.3px!important;margin-bottom:5px!important}
  #view .gp-latest-top h2{font-size:29px!important;line-height:1.25!important;margin:4px 0 7px!important}
  #view .gp-sub{font-size:13px!important;line-height:1.4!important}
  #view .gp-metrics{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px!important;margin:18px 0 25px!important}
  #view .gp-metric{min-height:92px!important;padding:15px!important;border-radius:10px!important;border-top-width:5px!important}
  #view .gp-metric small{font-size:12px!important;line-height:1.35!important;letter-spacing:.4px!important}
  #view .gp-metric b{font-size:23px!important;line-height:1.3!important;margin-top:8px!important}
  #view .gp-section-title,#view .gp-material-title{font-size:18px!important;line-height:1.3!important;margin:22px 0 12px!important}
  #view .gp-print-report .table-scroll{border-radius:9px!important}
  #view .gp-print-report table{font-size:12px!important}
  #view .gp-print-report th{font-size:11px!important;line-height:1.35!important;padding:13px 8px!important}
  #view .gp-print-report td{font-size:12px!important;line-height:1.5!important;padding:15px 8px!important}
  #view .gp-print-report .gp-cat-tag{font-size:11px!important;padding:5px 7px!important}
  #view .gp-material-summary{gap:9px!important}
  #view .gp-material-row{min-height:45px!important;padding:13px 14px!important;border-radius:9px!important}
  #view .gp-material-row b,#view .gp-material-row strong{font-size:13px!important}
  #view .gp-material-row small{font-size:11px!important}
  #view .gp-material-row strong{font-size:15px!important}
  #view .gp-print-report .table-scroll{break-inside:auto!important;page-break-inside:auto!important}
  #view .gp-print-report tr{break-inside:avoid!important;page-break-inside:avoid!important}
  #view .gp-print-report .gp-material-row{break-inside:avoid!important;page-break-inside:avoid!important}
 }

  /* DESAIN LAPORAN RINGKAS EKSEKUTIF — konsisten pada layar HP dan cetak A4 */
  @media print{
    #view .gp-print-report{padding:0!important;color:#202631!important;font-family:Arial,sans-serif!important}
    #view .gp-print-brand{margin:0 0 13px!important;padding:0 0 10px!important;border-bottom:2px solid #b8202f!important}
    #view .gp-print-brand strong{font-size:21px!important;letter-spacing:.6px!important}
    #view .gp-print-brand span{font-size:9px!important;letter-spacing:1.2px!important}
    #view .gp-latest-top{display:block!important;margin:0 0 13px!important}
    #view .gp-latest-top .eyebrow{display:none!important}
    #view .gp-latest-top h2{font-size:11px!important;font-weight:700!important;color:#6b7280!important;margin:0 0 6px!important}
    #view .gp-report-date{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;width:100%!important;box-sizing:border-box!important;margin:0 0 5px!important;padding:13px 16px!important;border:1px solid #e7c6ca!important;border-left:6px solid #b8202f!important;background:#fff5f5!important}
    #view .gp-report-date small{font-size:10px!important;letter-spacing:1px!important}
    #view .gp-report-date strong{font-size:25px!important;font-weight:800!important}
    #view .gp-item-count{font-size:9px!important;color:#68717d!important}
    #view .gp-production-focus{display:flex!important;flex-wrap:nowrap!important;gap:8px!important;width:100%!important;margin:12px 0 19px!important}
    #view .gp-production-focus .gp-metric{display:flex!important;flex:1 1 0!important;flex-direction:column!important;justify-content:center!important;min-width:0!important;width:33.333%!important;min-height:94px!important;box-sizing:border-box!important;padding:12px 9px!important;border:1px solid #dfe3e8!important;border-top:5px solid #b8202f!important;border-radius:7px!important}
    #view .gp-production-focus .gp-outdoor{background:#fff6f6!important;border-top-color:#b8202f!important}
    #view .gp-production-focus .gp-indoor{background:#f3f8ff!important;border-top-color:#2879b8!important}
    #view .gp-production-focus .gp-dtf{background:#f1f8f4!important;border-top-color:#27845e!important}
    #view .gp-production-focus .gp-shirts{background:#fff9e9!important;border-top-color:#c18a16!important}
    #view .gp-production-focus .gp-metric small{font-size:9px!important;line-height:1.25!important;letter-spacing:.4px!important;font-weight:800!important;margin:0 0 9px!important}
    #view .gp-production-focus .gp-metric b{font-size:19px!important;line-height:1.2!important;font-weight:800!important;overflow-wrap:anywhere!important}
    #view .gp-production-focus .gp-metric b span{font-size:10px!important}
    #view .gp-section-title,#view .gp-material-title{font-size:13px!important;font-weight:800!important;margin:15px 0 8px!important;padding-bottom:5px!important;border-bottom:1px solid #dfe3e8!important}
    #view .gp-print-report .table-scroll{border:1px solid #cfd5dc!important;border-radius:6px!important;overflow:visible!important}
    #view .gp-print-report table{width:100%!important;min-width:0!important;table-layout:auto!important;border-collapse:collapse!important}
    #view .gp-print-report th{font-size:9px!important;font-weight:800!important;line-height:1.25!important;padding:9px 6px!important;background:#edf0f3!important;color:#394150!important}
    #view .gp-print-report td{font-size:10px!important;line-height:1.35!important;padding:10px 6px!important;color:#242a33!important}
    #view .gp-print-report tbody tr:nth-child(even){background:#f6f7f9!important}
    #view .gp-material-summary{display:flex!important;flex-direction:column!important;gap:6px!important}
    #view .gp-material-row{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;padding:9px 11px!important;border:1px solid #dce1e6!important;border-left:4px solid #b8202f!important;border-radius:6px!important;background:#fafbfc!important}
    #view .gp-material-row b{font-size:10px!important}
    #view .gp-material-row small{font-size:9px!important}
    #view .gp-material-row strong{font-size:12px!important}
    #view .gp-report-actions,#view .gp-report-nav{display:none!important}
  }
  @media screen and (max-width:600px){
    #view .gp-production-focus{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important}
    #view .gp-production-focus .gp-dtf{grid-column:1/-1!important}
  }
 </style>

 <div class="gp-dashboard">
  <div class="gp-dash-head">
   <div class="gp-dash-title-wrap">
    <div class="gp-dashboard-brand">
     <div class="gp-dashboard-logo">${brandLogo()}</div>
     <div><strong>GEMILANG PRINTING</strong><small>SISTEM MANAJEMEN PRODUKSI</small></div>
    </div>
    <p class="eyebrow">RINGKASAN OPERASIONAL</p>
    <h1>Dashboard Produksi</h1>
    <p>Pantau laporan terakhir dan perkembangan produksi bulanan.</p>
   </div>
   <button class="primary" id="add">＋ Input pekerjaan</button>
  </div>

  <section class="gp-latest" style="padding:16px">
   <label for="dashboard-report-search" style="display:block;font-size:12px;font-weight:800;color:#52635a;margin-bottom:8px">PENCARIAN CEPAT LAPORAN</label>
   <input id="dashboard-report-search" type="search" autocomplete="off" placeholder="Cari nomor laporan, tanggal, bahan, ukuran, kategori, atau keterangan..." style="width:100%;box-sizing:border-box;padding:13px 14px;border:1px solid #dce6e0;border-radius:10px;font:inherit">
   <div id="dashboard-report-results" style="display:none;margin-top:10px;max-height:320px;overflow:auto"></div>
  </section>

  <section class="gp-latest gp-print-report">
   <div class="gp-print-brand">
    <div class="gp-print-logo">${brandLogo()}</div>
    <strong>GEMILANG PRINTING</strong>
    <span>LAPORAN PRODUKSI HARIAN</span>
   </div>

   <div class="gp-latest-top">
    <div>
     <p class="eyebrow" style="margin:0 0 5px">LAPORAN PRODUKSI HARIAN</p>
     <h2>${latest?'No. '+esc(latest.report_no):'Belum ada laporan'}</h2>
     ${latest?`<div class="gp-report-date"><small>TANGGAL PRODUKSI</small><strong>${dateText(latest.report_date)}</strong></div>`:'<span class="gp-sub">Laporan yang tersimpan akan muncul di sini.</span>'}
     <span class="gp-sub gp-item-count">${latest?latestItems.length+' item pekerjaan':''}</span>
    </div>
    ${latest?`<div class="gp-report-nav"><button type="button" class="ghost" id="report-newer" ${selectedReportIndex===0?'disabled':''}>← Lebih baru</button><span>${selectedReportIndex+1} / ${reports.length}</span><button type="button" class="ghost" id="report-older" ${selectedReportIndex>=reports.length-1?'disabled':''}>Lebih lama →</button></div>`:''}
   </div>

   ${latest?`
   <div class="gp-metrics gp-production-focus">
    <div class="gp-metric gp-outdoor"><small>OUTDOOR</small><b>${fmt(latestItems.filter(x=>x.category==='Outdoor').reduce((s,x)=>s+reportArea(x),0))} <span>m²</span></b></div>
    <div class="gp-metric gp-indoor"><small>INDOOR</small><b>${fmt(latestItems.filter(x=>x.category==='Indoor').reduce((s,x)=>s+reportArea(x),0))} <span>m²</span></b></div>
    <div class="gp-metric gp-dtf"><small>DTF ROLL · LEBAR 60 CM</small><b>60 cm × ${fmt(latestDtfRoll)} <span>m</span></b></div>
    ${latestShirtPcs>0?`<div class="gp-metric gp-shirts"><small>DTF + KAOS</small><b>${latestShirtPcs} <span>PCS</span></b></div>`:''}
   </div>

   <div class="gp-report-actions">
    <button type="button" class="primary" id="print-latest">Cetak / Simpan PDF</button>
    <button type="button" class="ghost" id="copy-latest">Salin ringkasan</button>
   </div>

   <h3 class="gp-section-title">Rincian pekerjaan dan bahan</h3>
   ${detail}
   <h3 class="gp-material-title">Rekap pemakaian per bahan</h3>
   ${materialSummary}
   `:'<p class="empty">Belum ada laporan produksi tersimpan.</p>'}
  </section>
<section class="gp-latest">
  <h2 class="gp-section-title">Pemakaian Bahan per Bulan</h2>
  <div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0">
    <select id="dashboard-month">
      ${monthNames.map((m,i)=>`<option value="${i}" ${i===selectedDashboardMonth?'selected':''}>${m}</option>`).join('')}
    </select>
    <select id="dashboard-year">
      ${years.map(y=>`<option value="${y}" ${y===selectedDashboardYear?'selected':''}>${y}</option>`).join('')}
    </select>
  </div>
  <p><b>${monthNames[selectedDashboardMonth]} ${selectedDashboardYear}</b></p>
  <div class="gp-metrics">
    <div class="gp-metric"><small>JUMLAH LAPORAN</small><b>${selectedReports.length}</b></div>
    <div class="gp-metric"><small>OUTDOOR</small><b>${fmt(selectedOut)} m²</b></div>
    <div class="gp-metric"><small>INDOOR</small><b>${fmt(selectedIn)} m²</b></div>
    <div class="gp-metric"><small>PANJANG ROLL DTF</small><b><span class="gp-dtf-prefix">60 × </span>${fmt(selectedDtf)} m</b></div>
    ${selectedShirts>0?`<div class="gp-metric"><small>DTF + KAOS (PCS)</small><b>${selectedShirts} PCS</b></div>`:''}
    ${selectedCustomerArea>0?`<div class="gp-metric"><small>BAHAN CUSTOMER</small><b>${fmt(selectedCustomerArea)} m²</b></div>`:''}
  </div>
  <h3>Rincian Pemakaian Bahan</h3>
  
${selectedMaterials.length ? `<div class="gp-metrics">${selectedMaterials.map(x=>`<div class="gp-metric"><small>${x.category}</small><b>${x.material}</b><small>${x.qty} lembar · ${esc(x.source)} · ${fmt(x.amount)} ${x.category==='DTF'?'m':'m²'}${x.notes.length?' · '+esc(x.notes.join(', ')):''}</small></div>`).join('')}</div>` : '<p class="empty">Belum ada pemakaian bahan bulan ini.</p>'}

</section>
  <section class="gp-chart">
   <h2>Grafik produksi bulanan</h2>
   <p class="gp-sub">Outdoor &amp; Indoor dalam m² · DTF dalam panjang roll 60 cm · 12 bulan terakhir. Tinggi batang dibaca per kategori.</p>
   <div class="gp-chart-area">${chart}</div>
   <div class="gp-legend">
    <span><i class="gp-dot" style="background:#159879"></i>Outdoor (m²)</span>
    <span><i class="gp-dot" style="background:#5793d5"></i>Indoor (m²)</span>
    <span><i class="gp-dot" style="background:#a47bd1"></i>DTF (60 cm × meter)</span>
   </div>
  </section>

  
 </div>`;
$('#view').onchange=(e)=>{
  if(e.target.id==='dashboard-month'){
    selectedDashboardMonth=Number(e.target.value);
    renderDashboard();
  }
  if(e.target.id==='dashboard-year'){
    selectedDashboardYear=Number(e.target.value);
    renderDashboard();
  }
};
 $('#add').onclick=()=>{
  page='input';
  if(!session){
   loginView();
   return;
  }
  appView();
 };

 const dashSearch=$('#dashboard-report-search');
 const dashResults=$('#dashboard-report-results');
 const getSearchText=(r)=>[r.report_no,r.report_date,dateText(r.report_date)].join(' ').toLocaleLowerCase('id-ID');
 dashSearch.oninput=()=>{
  const q=dashSearch.value.trim().toLocaleLowerCase('id-ID');
  if(!q){dashResults.style.display='none';dashResults.innerHTML='';return;}
  const matches=reports.map((r,index)=>({r,index})).filter(item=>getSearchText(item.r).includes(q)).slice(0,30);
  dashResults.style.display='block';
  dashResults.innerHTML=matches.length?matches.map(({r,index})=>`<button type="button" data-dashboard-report="${index}" style="display:block;width:100%;text-align:left;padding:11px 12px;border:0;border-bottom:1px solid #edf1ee;background:#fff;cursor:pointer;color:#29483d"><b>#${esc(r.report_no)}</b> · ${dateText(r.report_date)}<small style="display:block;color:#718078;margin-top:3px">${(r.production_items||[]).length} pekerjaan · ${[...new Set((r.production_items||[]).map(x=>x.material).filter(Boolean))].join(', ')}</small></button>`).join(''):'<p class="empty" style="padding:12px">Tidak ada laporan yang cocok.</p>';
 };
 dashResults.onclick=(e)=>{
  const btn=e.target.closest('[data-dashboard-report]');
  if(!btn)return;
  selectedReportIndex=Number(btn.dataset.dashboardReport);
  renderDashboard();
 };
 const newerBtn=$('#report-newer');
 if(newerBtn)newerBtn.onclick=()=>{
  if(selectedReportIndex>0){
   selectedReportIndex--;
   renderDashboard();
  }
 };

 const olderBtn=$('#report-older');
 if(olderBtn)olderBtn.onclick=()=>{
  if(selectedReportIndex<reports.length-1){
   selectedReportIndex++;
   renderDashboard();
  }
 };

 const printBtn=$('#print-latest');
 if(printBtn)printBtn.onclick=()=>{
  const out=latestItems.filter(x=>x.category==='Outdoor').reduce((s,x)=>s+reportArea(x),0);
  const inn=latestItems.filter(x=>x.category==='Indoor').reduce((s,x)=>s+reportArea(x),0);
  const dtf=latestDtfRoll;
  const reportWindow=window.open('','_blank');
  if(!reportWindow){alert('Izinkan pop-up untuk mencetak laporan.');return;}
  const logo=brandLogo();
  const logoSrc='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(logo);
  const shirtBlock=latestShirtPcs>0?`<div class="shirt-total"><span>DTF + KAOS</span><b>${latestShirtPcs} PCS</b></div>`:'';
  const printHTML=`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Laporan GEMILANG PRINTING #${esc(latest?.report_no||'')}</title><style>
   @page{size:A4 portrait;margin:12mm}
   *{box-sizing:border-box}
   html{width:100%;min-width:0}body{width:100%;min-width:0;margin:0;color:#172536;font-family:Arial,Helvetica,sans-serif;font-size:11px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
   .print-actions{display:flex;justify-content:flex-end;margin:0 0 16px}
   .print-actions button{background:#173653;color:#fff;border:0;border-radius:5px;padding:11px 17px;font-size:13px;font-weight:700}
   .sheet{width:100%;max-width:900px;margin:0 auto;background:#fff}
   .brand{display:flex;align-items:center;gap:15px;padding:0 0 14px;border-bottom:5px solid #173653;position:relative}
   .brand:after{content:"";position:absolute;bottom:-8px;left:0;right:0;height:3px;background:#9c2635}
   .brand-logo{display:block;width:92px;height:68px;object-fit:contain;flex:0 0 92px}
   .brandname{font-family:Georgia,serif;font-size:25px;font-weight:800;letter-spacing:.3px;color:#173653}
   .brandtag{font-size:12px;color:#26384a;margin-top:3px}
   .doc-title{text-align:center;margin:28px 0 19px}
   .doc-title h1{font-size:22px;margin:0 0 5px;color:#111827;letter-spacing:.3px}
   .doc-title p{font-size:11px;letter-spacing:1px;margin:0;color:#5b6571}
   .meta{display:grid;grid-template-columns:1fr 1fr;gap:8px 20px;border:1px solid #aeb9c4;border-radius:7px;padding:13px 16px;margin-bottom:18px}
   .meta-line{display:grid;grid-template-columns:125px 1fr;gap:8px;font-size:11px;line-height:1.5}
   .meta-line b{color:#1e293b}
   .summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 22px}
   .metric{border:1px solid #b9c4ce;border-radius:7px;background:#f2f5f8;text-align:center;padding:13px 7px;min-height:83px}
   .metric .label{font-size:10px;font-weight:700;color:#344256;margin-bottom:8px}
   .metric .value{font-size:23px;line-height:1.1;font-weight:800;color:#173653}
   .metric .unit{font-size:12px}
   .metric.out .value{color:#982638}.metric.in .value{color:#173653}.metric.dtf .value{color:#176747}
   .section{font-size:14px;font-weight:800;color:#111827;margin:20px 0 9px}
   table{width:100%;border-collapse:collapse;table-layout:fixed}
   thead{display:table-header-group}
   tr{break-inside:avoid;page-break-inside:avoid}
   th{background:#173653;color:white;text-align:center;font-size:9px;font-weight:700;padding:9px 5px;border:1px solid #9eabb8}
   td{font-size:10px;text-align:center;padding:9px 5px;line-height:1.35;border:1px solid #b9c3cc;vertical-align:middle;overflow-wrap:anywhere}
   tbody tr:nth-child(even){background:#f1f3f5}
   .detail-table th:nth-child(1){width:6%}.detail-table th:nth-child(2){width:14%}.detail-table th:nth-child(3){width:13%}.detail-table th:nth-child(4){width:18%}.detail-table th:nth-child(5){width:7%}.detail-table th:nth-child(6){width:15%}.detail-table th:nth-child(7){width:27%}
   .tag{font-weight:700;color:#982638}
   .recap-table th:nth-child(1){width:16%}.recap-table th:nth-child(2){width:18%}.recap-table th:nth-child(3){width:21%}.recap-table th:nth-child(4){width:22%}.recap-table th:nth-child(5){width:23%}
   .grand td{background:#e8eef3;font-weight:800}
   .grand td:first-child{text-align:right}
   .shirt-total{display:flex;justify-content:space-between;align-items:center;padding:10px 13px;margin:10px 0;border:1px solid #d6c78f;background:#fffaf0;border-radius:5px;font-size:11px}
   .shirt-total b{font-size:14px}
   .note{border:1px solid #c5cdd5;background:#f5f6f7;border-radius:7px;padding:12px 14px;margin-top:20px}
   .note b{display:block;margin-bottom:5px;font-size:11px}
   .signatures{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin:27px 0 16px;text-align:center}
   .sign-title{font-weight:700;font-size:10px;min-height:17px}
   .sign-space{height:49px}
   .sign-line{border-top:1px solid #7e8994;width:82%;margin:0 auto 6px}
   .sign-role{font-size:9px;color:#4b5563}
   .footer{border-top:1px solid #aeb9c4;padding-top:8px;margin-top:17px;text-align:center;color:#65717e;font-size:9px}
   @media screen{
    body{background:#e9edf1;padding:18px}
    .sheet{max-width:900px;padding:34px 38px;background:white;box-shadow:0 4px 22px #15253622}
   }
   @media screen and (max-width:650px){
    body{padding:0;background:#fff;font-size:10px}
    .sheet{padding:16px 12px;box-shadow:none}
    .brand{gap:9px}.brand-logo{width:65px;height:52px;flex-basis:65px}.brandname{font-size:18px}.brandtag{font-size:9px}
    .doc-title{margin:23px 0 15px}.doc-title h1{font-size:18px}
    .meta{grid-template-columns:1fr;gap:5px;padding:10px}
    .meta-line{grid-template-columns:112px 1fr;font-size:10px}
    .summary{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
    .metric{min-height:76px;padding:10px 5px}.metric .label{font-size:9px}.metric .value{font-size:20px}
    .section{font-size:12px}
    th{font-size:8px;padding:7px 3px}td{font-size:9px;padding:7px 3px}
    .signatures{gap:7px}.sign-title,.sign-role{font-size:8px}
   }
   @media screen and (max-width:650px){
    html,body{width:100vw!important;max-width:100vw!important;min-width:0!important;margin:0!important;padding:0!important;overflow-x:hidden!important}
    .sheet{display:block!important;width:100vw!important;max-width:100vw!important;min-width:0!important;margin:0!important;padding:16px 12px!important;box-shadow:none!important}
    .print-actions{width:100%;padding:8px 12px;margin:0!important}
   }

   @media print{
    body{background:#fff;padding:0}
    .sheet{max-width:none;padding:0;box-shadow:none}
    .print-actions{display:none!important}
    .summary{grid-template-columns:repeat(4,minmax(0,1fr))}
   }
  </style></head><body>
   <div class="print-actions"><button onclick="window.print()">Cetak / Simpan PDF</button></div>
   <main class="sheet">
    <header class="brand"><img class="brand-logo" src="${logoSrc}" alt="Logo Gemilang Printing"><div><div class="brandname">GEMILANG PRINTING</div><div class="brandtag">LAPORAN PRODUKSI HARIAN</div></div></header>
    <div class="doc-title"><h1>LAPORAN PRODUKSI HARIAN</h1><p>DOKUMEN INTERNAL PERUSAHAAN</p></div>
    <section class="meta">
     <div class="meta-line"><b>No. Laporan:</b><span>#${esc(latest.report_no)}</span></div>
     <div class="meta-line"><b>Tanggal Produksi:</b><span>${dateText(latest.report_date)}</span></div>
     <div class="meta-line"><b>Jumlah Pekerjaan:</b><span>${latestItems.length} item</span></div>
     <div class="meta-line"><b>Status Dokumen:</b><span>Laporan Produksi</span></div>
    </section>
    <section class="summary">
     <div class="metric"><div class="label">JUMLAH PEKERJAAN</div><div class="value">${latestItems.length} <span class="unit">Item</span></div></div>
     <div class="metric out"><div class="label">TOTAL OUTDOOR</div><div class="value">${fmt(out)} <span class="unit">m²</span></div></div>
     <div class="metric in"><div class="label">TOTAL INDOOR</div><div class="value">${fmt(inn)} <span class="unit">m²</span></div></div>
     <div class="metric dtf"><div class="label">PANJANG ROLL DTF</div><div class="value">${fmt(dtf)} <span class="unit">m</span></div><div style="font-size:9px;margin-top:3px">Lebar roll 60 cm</div></div>
    </section>
    <h2 class="section">A. RINCIAN PEKERJAAN &amp; PEMAKAIAN BAHAN</h2>
    <div>${detail.replace('<table>','<table class="detail-table">')}</div>
    ${shirtBlock}
    <h2 class="section">B. REKAPITULASI PEMAKAIAN BAHAN</h2>
    <table class="recap-table"><thead><tr><th>KATEGORI</th><th>JENIS BAHAN</th><th>TOTAL LEMBAR / QTY</th><th>SUMBER BAHAN</th><th>TOTAL PEMAKAIAN</th></tr></thead><tbody>
     ${materialTotals.map(x=>`<tr><td>${esc(x.category)}</td><td><b>${esc(x.material||'-')}</b></td><td>${x.qty} Lembar</td><td>${esc(x.source)}</td><td><b>${x.category==='DTF'?`60 × ${fmt(x.amount)} m`:`${fmt(x.amount)} m²`}</b></td></tr>`).join('')||'<tr><td colspan="5">Tidak ada pemakaian bahan.</td></tr>'}
     <tr class="grand"><td colspan="4">TOTAL PEMAKAIAN AREA (OUTDOOR + INDOOR)</td><td>${fmt(out+inn)} m²</td></tr>
     <tr class="grand"><td colspan="4">TOTAL PANJANG ROLL DTF</td><td>60 × ${fmt(dtf)} m</td></tr>
    </tbody></table>
    <section class="note"><b>CATATAN PRODUKSI</b>${latestItems.some(x=>x.notes)?esc([...new Set(latestItems.map(x=>x.notes).filter(Boolean))].join(' | ')):'Tidak ada catatan tambahan.'}</section>
    <section class="signatures">
     <div><div class="sign-title">Dibuat Oleh,</div><div class="sign-space"></div><div class="sign-line"></div><div class="sign-role">( Operator Produksi )</div></div>
     <div><div class="sign-title">Diperiksa Oleh,</div><div class="sign-space"></div><div class="sign-line"></div><div class="sign-role">( Kepala Produksi )</div></div>
     <div><div class="sign-title">Disetujui Oleh,</div><div class="sign-space"></div><div class="sign-line"></div><div class="sign-role">( Pimpinan / Manager )</div></div>
    </section>
    <footer class="footer">Dokumen Internal Perusahaan · GEMILANG PRINTING · Laporan #${esc(latest.report_no)}</footer>
   </main>
  </body></html>`; 
  reportWindow.document.open();reportWindow.document.write(printHTML);reportWindow.document.close();
 };

 const copyBtn=$('#copy-latest');
 if(copyBtn)copyBtn.onclick=async()=>{
  const lines=[
   `GEMILANG PRINTING`,
   `LAPORAN #${latest?.report_no||'-'}`,
   dateText(latest?.report_date),
   `Jumlah pekerjaan: ${latestItems.length}`,
   `Outdoor: ${fmt(latestItems.filter(x=>x.category==='Outdoor').reduce((s,x)=>s+reportArea(x),0))} m²`,
   `Indoor: ${fmt(latestItems.filter(x=>x.category==='Indoor').reduce((s,x)=>s+reportArea(x),0))} m²`,
   `DTF: 60 × ${fmt(latestDtfRoll)} m`,
   ...(latestShirtPcs>0?[`DTF + KAOS: ${latestShirtPcs} PCS`]:[]),
   ...(latestItems.some(x=>x.material_source==='Bahan Customer'&&x.category!=='DTF + KAOS')?[`BAHAN CUSTOMER: ${fmt(latestItems.filter(x=>x.material_source==='Bahan Customer'&&x.category!=='DTF + KAOS').reduce((sum,x)=>sum+reportArea(x),0))} m²`]:[]),
   '',
   'RINCIAN PEKERJAAN',
   ...latestItems.map((x,i)=>`${i+1}. ${x.category} | ${x.product_type&&x.product_type!=='Cetak Biasa'?x.product_type+' · ':''}${x.material||'Kaos'} | ${x.category==='DTF + KAOS'?'':`${fmt(x.width_cm)} × ${fmt(x.length_cm)} cm | `}${x.qty} ${x.category==='DTF + KAOS'?'pcs':'lbr'} | ${x.category==='DTF + KAOS'?`${x.qty} PCS`:x.category==='DTF'?`60 × ${fmt(reportDtfRollMeters(x))} m`:`${fmt(reportArea(x))} m²`} | ${x.material_source||'Bahan Toko'}${x.notes?' | '+x.notes:''}`)
  ];

  try{
   await navigator.clipboard.writeText(lines.join('\n'));
   copyBtn.textContent='Tersalin';
   setTimeout(()=>copyBtn.textContent='Salin ringkasan',1800);
  }catch(e){
   copyBtn.textContent='Gagal menyalin';
  }
 };
}

/* ARSIP + TOMBOL EDIT DAN HAPUS */

/* ARSIP LAPORAN - RESPONSIVE HP DAN KOMPUTER */

function tableReports(rows){
 if(!rows.length)return '<p class="empty">Belum ada laporan produksi.</p>';

 const dtfLength=(items)=>items.filter(x=>x.category==='DTF').reduce((s,x)=>s+reportDtfRollMeters(x),0);
 const shirtPcs=(items)=>items.filter(x=>x.category==='DTF + KAOS').reduce((s,x)=>s+(Number(x.qty)||0),0);

 const totals=rows.reduce((a,r)=>{
  const items=r.production_items||[];
  items.forEach(x=>{
   if(x.category==='Outdoor')a.out+=reportArea(x);
   if(x.category==='Indoor')a.inn+=reportArea(x);
   if(x.category==='DTF')a.dtf+=reportDtfRollMeters(x);
  });
  a.jobs+=items.length;
  a.shirts+=shirtPcs(items);
  return a;
 },{out:0,inn:0,dtf:0,jobs:0,shirts:0});

 const detailHTML=(items)=>items.length?`
  <div class="gp-archive-details">
   ${items.map((x,i)=>`
    <div class="gp-archive-detail-row">
     <b>${i+1}.</b>
     <span class="gp-detail-category ${x.category==='Outdoor'?'out':x.category==='Indoor'?'in':'dtf'}">${esc(x.category)}</span>
     <span class="gp-detail-material">${esc(x.product_type&&x.product_type!=='Cetak Biasa'?x.product_type+' · ':'')}${esc(x.material||'-')}</span>
     <span>${x.category==='DTF + KAOS'?'-':`${fmt(x.width_cm)} × ${fmt(x.length_cm)} cm`}</span>
     <span>${Number(x.qty)||0} ${x.category==='DTF + KAOS'?'pcs':'lbr'}</span>
     <span>${esc(x.material_source||'Bahan Toko')}${x.notes?' · '+esc(x.notes):''}</span>
     <strong>${x.category==='DTF + KAOS'?`${Number(x.qty)||0} PCS`:x.category==='DTF'
      ?`60 × ${fmt(reportDtfRollMeters(x))} m`
      :`${fmt(reportArea(x))} m²`}</strong>
    </div>
   `).join('')}
  </div>`:'<p class="empty">Tidak ada rincian pekerjaan.</p>';

 const metrics=(items)=>`
  <div class="gp-archive-metrics">
   <div class="out">
    <small>OUTDOOR</small>
    <b>${fmt(items.filter(x=>x.category==='Outdoor').reduce((s,x)=>s+reportArea(x),0))} m²</b>
   </div>
   <div class="inn">
    <small>INDOOR</small>
    <b>${fmt(items.filter(x=>x.category==='Indoor').reduce((s,x)=>s+reportArea(x),0))} m²</b>
   </div>
   <div class="dtf">
    <small>DTF ROLL 60 CM</small>
    <b>60 × ${fmt(dtfLength(items))} m</b>
   </div>
  </div>`;

 const desktop=`
  <div class="gp-archive-desktop">
   <div class="gp-archive-table-wrap">
    <table class="gp-archive-table">
     <thead>
      <tr>
       <th>No. Laporan</th>
       <th>Tanggal</th>
       <th>Jumlah</th>
       <th>Outdoor</th>
       <th>Indoor</th>
       <th>DTF</th>
       <th>Rincian</th>
       <th>Aksi</th>
      </tr>
     </thead>
     <tbody>
      ${rows.map(r=>{
       const items=r.production_items||[];
       return `<tr>
        <td><b>#${esc(r.report_no)}</b></td>
        <td>${dateText(r.report_date)}</td>
        <td>${items.length} pekerjaan</td>
        <td><b>${fmt(items.filter(x=>x.category==='Outdoor').reduce((s,x)=>s+reportArea(x),0))} m²</b></td>
        <td><b>${fmt(items.filter(x=>x.category==='Indoor').reduce((s,x)=>s+reportArea(x),0))} m²</b></td>
        <td><b>60 × ${fmt(dtfLength(items))} m</b></td>
        <td>
         <details class="gp-archive-details-toggle">
          <summary>⌄ Lihat Rincian</summary>
          ${detailHTML(items)}
         </details>
        </td>
        <td>
         <div class="gp-archive-actions">${archiveActions(r.id,'Edit',r.approval_status)}</div>
        </td>
       </tr>`;
      }).join('')}
     </tbody>
    </table>
   </div>
  </div>`;

 const mobile=`
  <div class="gp-archive-mobile">
   ${rows.map(r=>{
    const items=r.production_items||[];
    return `<article class="gp-archive-card">
     <div class="gp-card-head">
      <b>#${esc(r.report_no)}</b>
      <span>▣ ${dateText(r.report_date)}</span>
     </div>

     ${metrics(items)}

     <div class="gp-card-count">${items.length} pekerjaan</div>

     <details class="gp-card-details">
      <summary>⌄ Lihat Rincian Pekerjaan</summary>
      ${detailHTML(items)}
     </details>

     <div class="gp-archive-actions">${archiveActions(r.id,"Edit Laporan",r.approval_status)}</div>
    </article>`;
   }).join('')}
  </div>`;

 return `
  <style>
   #view .gp-archive{max-width:1250px;margin:0 auto}
   #view .gp-archive-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:18px}
   #view .gp-archive-heading h1{margin:4px 0;font-size:clamp(25px,3vw,33px)}
   #view .gp-archive-heading p{margin:0;color:#718078;font-size:13px}

   #view .gp-archive-summary{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:18px}
   #view .gp-archive-summary>div{padding:16px;border-radius:14px;border:1px solid #e5ece8;background:#fff;min-width:0}
   #view .gp-archive-summary small{display:block;font-size:11px;font-weight:750;color:#718078;margin-bottom:7px}
   #view .gp-archive-summary b{display:block;font-size:19px;color:#173d32;overflow-wrap:anywhere}
   #view .gp-archive-summary .out{background:#e5f6f0}
   #view .gp-archive-summary .inn{background:#eaf2fc}
   #view .gp-archive-summary .dtf{background:#f2eafa}
   #view .gp-archive-summary .jobs{background:#eef1f8}

   #view .gp-archive-desktop{background:#fff;border:1px solid #e3ebe6;border-radius:14px;overflow:hidden}
   #view .gp-archive-table-wrap{width:100%;overflow-x:auto}
   #view .gp-archive-table{width:100%;border-collapse:collapse;font-size:12px}
   #view .gp-archive-table th{background:#087b65;color:#fff;padding:13px 10px;text-align:left;white-space:nowrap}
   #view .gp-archive-table td{padding:13px 10px;border-bottom:1px solid #e9efeb;color:#34483f;vertical-align:middle}
   #view .gp-archive-table tbody tr:nth-child(even){background:#f8fbf9}
   #view .gp-archive-table tbody tr:last-child td{border-bottom:0}
   #view .gp-archive-table td b{color:#203e33}

   #view .gp-archive-details-toggle summary,#view .gp-card-details summary{cursor:pointer;list-style:none;text-align:center;padding:9px 12px;border-radius:9px;background:#e0f5ee;color:#08775e;font-weight:750;font-size:12px;white-space:nowrap}
   #view .gp-archive-details-toggle summary::-webkit-details-marker,#view .gp-card-details summary::-webkit-details-marker{display:none}
   #view .gp-archive-details{margin-top:10px;padding:8px;background:#f7faf8;border:1px solid #e6eee9;border-radius:10px}
   #view .gp-archive-detail-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap;padding:10px 5px;border-bottom:1px solid #e5ece8;font-size:11px;color:#40534a}
   #view .gp-archive-detail-row:last-child{border-bottom:0}
   #view .gp-archive-detail-row strong{margin-left:auto;color:#174b3b}
   #view .gp-detail-category{padding:4px 7px;border-radius:20px;font-size:10px;font-weight:800}
   #view .gp-detail-category.out{background:#e5f5ef;color:#08775e}
   #view .gp-detail-category.in{background:#eaf2fc;color:#356ca8}
   #view .gp-detail-category.dtf{background:#f2eafa;color:#8053a8}
   #view .gp-detail-material{font-weight:750}

   #view .gp-archive-actions{display:flex;gap:7px;align-items:center}
   #view .gp-archive-actions button{border:0;border-radius:8px;padding:9px 12px;color:#fff;font-size:12px;font-weight:750;cursor:pointer;white-space:nowrap}
   #view .gp-edit-btn{background:#079b76}
   #view .gp-delete-btn{background:#e33b3b}
   #view .gp-archive-mobile{display:none}

   @media(max-width:850px){
    #view .gp-archive-desktop{display:none}
    #view .gp-archive-mobile{display:grid;gap:13px}
    #view .gp-archive-summary{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
    #view .gp-archive-summary>div{padding:13px}
    #view .gp-archive-summary b{font-size:17px}
    #view .gp-archive-card{background:#fff;border:1px solid #e3ebe6;border-radius:16px;padding:14px;box-shadow:0 4px 14px rgba(20,55,42,.045)}
    #view .gp-card-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:13px;flex-wrap:wrap}
    #view .gp-card-head>b{background:#078d75;color:#fff;padding:7px 12px;border-radius:20px;font-size:13px}
    #view .gp-card-head span{font-size:11px;color:#53645c}
    #view .gp-archive-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
    #view .gp-archive-metrics>div{padding:11px 8px;border-radius:11px;min-width:0}
    #view .gp-archive-metrics .out{background:#e0f5ee}
    #view .gp-archive-metrics .inn{background:#e7f0fc}
    #view .gp-archive-metrics .dtf{background:#f1e8fa}
    #view .gp-archive-metrics small{display:block;font-size:9px;font-weight:800;margin-bottom:7px;color:#52645c}
    #view .gp-archive-metrics b{font-size:13px;display:block;overflow-wrap:anywhere;color:#173d32}
    #view .gp-card-count{font-size:11px;color:#718078;margin:11px 0}
    #view .gp-card-details{margin-bottom:13px}
    #view .gp-card-details summary{padding:12px}
    #view .gp-card-details[open] summary{margin-bottom:10px}
    #view .gp-archive-card .gp-archive-actions{display:grid;grid-template-columns:1fr 1fr}
    #view .gp-archive-card .gp-archive-actions button{padding:12px 5px;font-size:13px}
   }

   @media(max-width:380px){
    #view .gp-archive-metrics{grid-template-columns:1fr}
    #view .gp-archive-metrics>div{display:flex;justify-content:space-between;align-items:center;gap:5px}
    #view .gp-archive-metrics small{margin:0}
   }
  </style>

  <div class="gp-archive">
   <div class="gp-archive-summary">
    <div class="out"><small>TOTAL OUTDOOR</small><b>${fmt(totals.out)} m²</b></div>
    <div class="inn"><small>TOTAL INDOOR</small><b>${fmt(totals.inn)} m²</b></div>
    <div class="dtf"><small>TOTAL DTF · ROLL 60 CM</small><b>60 × ${fmt(totals.dtf)} m</b></div>
    ${totals.shirts>0?`<div class="jobs"><small>DTF + KAOS (PCS)</small><b>${totals.shirts} PCS</b></div>`:''}
    <div class="jobs"><small>JUMLAH PEKERJAAN</small><b>${totals.jobs}</b></div>
   </div>
   ${desktop}
   ${mobile}
  </div>`;
}

function renderArchive(){
 $('#view').innerHTML=`
  <div class="gp-archive-heading">
   <div>
    <p class="eyebrow">RIWAYAT TERSIMPAN</p>
    <h1>Arsip Laporan</h1>
    <p class="muted">Ringkasan dan rincian seluruh laporan produksi.</p>
   </div>
  </div>
  <div class="gp-archive-search" style="margin:0 0 14px;padding:14px;background:#fff;border:1px solid #e5ece8;border-radius:14px">
   <label for="archive-search" style="display:block;font-size:12px;font-weight:750;color:#52635a;margin-bottom:7px">PENCARIAN CEPAT</label>
   <input id="archive-search" type="search" autocomplete="off" placeholder="Cari nomor laporan, tanggal, bahan, kategori, ukuran, keterangan..." style="width:100%;box-sizing:border-box;padding:13px 14px;border:1px solid #dce6e0;border-radius:10px;font:inherit">
   <small id="archive-search-count" style="display:block;margin-top:8px;color:#718078">${reports.length} laporan tersimpan</small>
  </div>
  <div id="archive-results">${tableReports(reports)}</div>
 `;

 const search=$('#archive-search');
 const results=$('#archive-results');
 const count=$('#archive-search-count');
 const bindActions=()=>{
  document.querySelectorAll('[data-report-edit]').forEach(b=>{
   b.onclick=()=>handleReportAction('edit',b.dataset.reportEdit);
  });
  document.querySelectorAll('[data-report-delete]').forEach(b=>{
   b.onclick=()=>handleReportAction('delete',b.dataset.reportDelete);
  });
  document.querySelectorAll('[data-report-approve]').forEach(b=>{
   b.onclick=()=>approveReport(b.dataset.reportApprove);
  });
 };
 const searchableText=(r)=>{
  const fields=[r.report_no,r.report_date,dateText(r.report_date)];
  (r.production_items||[]).forEach(x=>{
   fields.push(x.category,x.material,x.width_cm,x.length_cm,x.qty,x.material_source,x.notes);
  });
  return fields.join(' ').toLocaleLowerCase('id-ID');
 };
 search.oninput=()=>{
  const q=search.value.trim().toLocaleLowerCase('id-ID');
  const matches=q?reports.filter(r=>searchableText(r).includes(q)):reports;
  count.textContent=q?`Ditemukan ${matches.length} dari ${reports.length} laporan`:`${reports.length} laporan tersimpan`;
  results.innerHTML=matches.length?tableReports(matches):'<div class="empty" style="padding:24px;text-align:center">Tidak ada laporan yang cocok dengan pencarian.</div>';
  bindActions();
 };
 bindActions();
}

function renderReview(){
 const rows=pendingReports;
 $('#view').innerHTML=`
  <div class="gp-archive-heading">
   <div>
    <p class="eyebrow">${isOwner()?'KHUSUS PEMILIK':'LAPORAN SAYA'}</p>
    <h1>Laporan Belum Disetujui</h1>
    <p class="muted">${isOwner()?'Periksa dan koreksi kiriman petugas. Hanya laporan yang disetujui masuk ke Dashboard dan Arsip resmi.':'Berikut laporan yang kamu kirim dan masih menunggu pemeriksaan pemilik. Kamu dapat melihat rincian, tetapi tidak dapat mengedit atau menyetujui.'}</p>
   </div>
   <span class="pill">${rows.length} MENUNGGU</span>
  </div>
  <div id="review-results">${tableReports(rows)}</div>
  ${rows.length&&isOwner()?'<p class="muted" style="margin-top:14px">Periksa rincian dan lakukan koreksi melalui tombol Edit Laporan sebelum menekan Setujui.</p>':''}
 `;
 document.querySelectorAll('[data-report-edit]').forEach(b=>b.onclick=()=>handleReportAction('edit',b.dataset.reportEdit));
 document.querySelectorAll('[data-report-delete]').forEach(b=>b.onclick=()=>handleReportAction('delete',b.dataset.reportDelete));
 document.querySelectorAll('[data-report-approve]').forEach(b=>b.onclick=()=>approveReport(b.dataset.reportApprove));
}

async function approveReport(id){
 if(!isOwner()){alert('Hanya pemilik yang dapat menyetujui laporan.');return;}
 const report=pendingReports.find(r=>r.id===id);
 if(!report)return;
 if(!confirm(`Setujui laporan #${report.report_no}? Laporan akan masuk Dashboard dan Arsip resmi.`))return;
 const {error}=await supabase.from('production_reports').update({approval_status:'approved',approved_by:session.user.id,approved_at:new Date().toISOString()}).eq('id',id);
 if(error){alert('Gagal menyetujui laporan: '+error.message);return;}
 alert(`Laporan #${report.report_no} berhasil disetujui dan masuk laporan resmi.`);
 page='review';
 appView();
}

/* PROSES EDIT DAN HAPUS */
async function handleReportAction(action,id){
 if(!session){ pendingAction={action,id}; loginView('Login pemilik diperlukan untuk mengelola laporan.'); return; }
 if(!isOwner()){ alert('Hanya pemilik yang boleh mengedit atau menghapus laporan.'); return; }
 if(action==='edit'){
  const {data,error}=await supabase.from('production_reports')
   .select('id,report_no,report_date,production_items(id,category,material,product_type,width_cm,length_cm,qty,area_m2,material_source,notes)')
   .eq('id',id)
   .single();

  if(error){
   alert('Gagal membuka laporan: '+error.message);
   return;
  }

  reportBeingEdited=data;
  page='input';
  appView();
  return;
 }

 if(action==='delete'){
  if(!confirm('Yakin ingin menghapus laporan ini beserta seluruh rincian pekerjaannya?'))return;

  try{
   const child=await supabase.from('production_items').delete().eq('report_id',id);
   if(child.error)throw child.error;

   const parent=await supabase.from('production_reports').delete().eq('id',id);
   if(parent.error)throw parent.error;

   alert('Laporan berhasil dihapus.');
   page='archive';
   appView();
  }catch(error){
   alert('Gagal menghapus laporan: '+error.message);
  }
 }
}

function rowTemplate(id){
 return `<div class="job-row panel" data-row="${id}" style="margin-top:14px"><div class="row-heading" style="display:flex;justify-content:space-between;align-items:center;gap:12px"><b class="row-title">Pekerjaan ${id}</b><button type="button" class="ghost remove-row" data-remove="${id}">Hapus</button></div><div class="grid"><label>Kategori<select data-field="category"><option>Outdoor</option><option>Indoor</option><option>DTF</option></select></label><label>Bahan<select data-field="material">${materials.map(m=>`<option>${m}</option>`).join('')}</select></label><label>Lebar (cm)<input data-field="width" type="number" step="0.1" min="0.1" placeholder="Contoh: 100" required></label><label>Panjang (cm)<input data-field="length" type="number" step="0.1" min="0.1" placeholder="Contoh: 150" required></label><label>Qty<input data-field="qty" type="number" min="1" step="1" value="1" required></label><label>Total luas (m²)<input data-field="area" value="0,00" readonly></label></div></div>`;
}

/* INPUT PRODUKSI */
function renderInput(reportToEdit=reportBeingEdited){
 reportBeingEdited=null;

 if(!session){ page='input'; loginView(); return; }
 if(!canCreateProduction()){ $('#view').innerHTML='<div class="alert">Akun ini tidak memiliki izin input produksi. Hubungi pemilik sistem.</div>'; return; }
 if(reportToEdit&&!isOwner()){ $('#view').innerHTML='<div class="alert">Hanya pemilik yang boleh mengedit laporan tersimpan.</div>'; return; }
 let jobs=(reportToEdit?.production_items||[]).map(x=>({
  category:x.category,
  material:x.material,
  width_cm:x.width_cm==null?null:Number(x.width_cm),
  length_cm:x.length_cm==null?null:Number(x.length_cm),
  qty:Number(x.qty),
  material_source:x.material_source||'Bahan Toko',
  notes:x.notes||'',
  product_type:x.product_type||'Cetak Biasa'
 }));
 let editing=-1, category='Outdoor';

 const materialsFor=(cat)=>cat==='Outdoor'
  ?['FL280','FL380','FL440','FL510 (Jerman)','Backlite','Vinyl','Vinyl Transparan','Albatros','Oneway']
  :cat==='Indoor'
   ?['Vinyl','Vinyl Transparan','Duratrans','Backlite','Albatros','PVC','Photo Paper','Oneway']
   :cat==='DTF'?['Petfilm']:['Kaos'];

 $('#view').innerHTML=`<style>
 #production-input{width:100%;max-width:1040px;margin:0 auto;padding-bottom:24px;color:#172b27}
 #production-input .gp-heading{margin:0 0 22px}
 #production-input .gp-heading h1{font-size:clamp(25px,3vw,34px);line-height:1.15;margin:5px 0 8px;letter-spacing:-.6px}
 #production-input .gp-muted{color:#718078;font-size:14px;margin:0;line-height:1.5}
 #production-input .gp-panel{background:#fff;border:1px solid #e5ece8;border-radius:16px;padding:20px;box-shadow:0 5px 18px rgba(20,55,42,.045);margin-top:16px}
 #production-input .gp-panel h2{font-size:17px;margin:0 0 16px;color:#203b32}
 #production-input .gp-meta{display:grid;grid-template-columns:1fr 1fr;gap:16px}
 #production-input label{display:flex;flex-direction:column;gap:7px;font-size:13px;font-weight:650;color:#52645c;min-width:0}
 #production-input input,#production-input select{box-sizing:border-box;width:100%;height:44px;border:1px solid #d9e3de;border-radius:10px;background:#fff;padding:0 12px;font:inherit;font-size:15px;color:#20332b;outline:none}
 #production-input input:focus,#production-input select:focus{border-color:#159b80;box-shadow:0 0 0 3px rgba(21,155,128,.12)}
 #production-input .gp-categories{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 18px}
 #production-input .gp-category{height:48px;border-radius:11px;font-weight:750;letter-spacing:.2px}
 #production-input .gp-category.active{background:#078d75;color:#fff;border:1px solid #078d75;box-shadow:0 4px 10px rgba(7,141,117,.16)}
 #production-input .gp-category:not(.active){background:#f5f8f6;color:#53645c;border:1px solid #e1e9e4}
 #production-input .gp-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 16px}
 #production-input .gp-addrow{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-top:18px;padding-top:16px;border-top:1px solid #edf1ee}
 #production-input .gp-area small,#production-input .gp-area span{display:block;color:#718078;font-size:12px}
 #production-input .gp-area strong{font-size:25px;letter-spacing:-.4px;color:#173d32}
 #production-input .gp-add{min-height:46px;padding:0 22px;border-radius:11px;font-weight:750}
 #production-input .gp-cart-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
 #production-input .gp-cart-list{margin-top:14px;overflow-x:auto;border:1px solid #e5ece8;border-radius:12px}
 #production-input .gp-cart-table{width:100%;border-collapse:collapse;min-width:760px;font-size:13px;table-layout:auto}
 #production-input .gp-cart-table th{background:#eaf2ee;color:#315347;text-align:left;font-size:11px;letter-spacing:.35px;text-transform:uppercase;padding:13px 12px;white-space:nowrap}
 #production-input .gp-cart-table td{padding:14px 12px;border-top:1px solid #e8efeb;color:#34483f;white-space:nowrap;vertical-align:middle}
 #production-input .gp-cart-table tbody tr:hover{background:#f9fbfa}
 #production-input .gp-cart-table .gp-num{text-align:center;width:48px}
 #production-input .gp-cart-table .gp-qty,#production-input .gp-cart-table .gp-area-cell{text-align:right}
 #production-input .gp-cart-table .gp-actions{white-space:nowrap;text-align:right}
 #production-input .gp-cart-table .gp-actions button{padding:6px 9px;margin-left:4px}
 #production-input .gp-empty-cart{padding:25px;text-align:center;color:#718078;font-size:13px}
 #production-input .gp-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:16px;padding:15px;background:#f4f8f6;border:1px solid #e7efea;border-radius:12px}
 #production-input .gp-summary small{display:block;color:#718078;font-size:11px;margin-bottom:5px}
 #production-input .gp-summary b{font-size:15px;color:#204438;white-space:nowrap}
 #production-input .gp-save{height:50px;border-radius:11px;font-weight:800;letter-spacing:.2px;margin-top:16px}
 #production-input .gp-alert{margin-top:12px}
 @media(max-width:760px){#production-input{max-width:100%}#production-input .gp-panel{padding:15px;border-radius:13px}#production-input .gp-summary{grid-template-columns:repeat(2,minmax(0,1fr))}#production-input .gp-summary>div:last-child{grid-column:span 2}}
 @media(max-width:480px){#production-input .gp-meta,#production-input .gp-fields{grid-template-columns:1fr;gap:12px}#production-input .gp-categories{gap:6px}#production-input .gp-category{height:44px;font-size:12px;padding:0 5px}#production-input .gp-addrow{align-items:stretch}#production-input .gp-add{width:100%}#production-input .gp-cart-list{margin-left:-2px;margin-right:-2px}#production-input .gp-cart-table{min-width:700px}#production-input .gp-cart-table th,#production-input .gp-cart-table td{padding:11px 9px}#production-input .gp-summary{gap:12px}}
 </style>

 <div id="production-input">
  <div class="gp-heading">
   <p class="eyebrow">PENCATATAN PRODUKSI</p>
   <h1>${reportToEdit?'Edit Laporan':'Input Produksi'}</h1>
   <p class="gp-muted">${reportToEdit?'Ubah tanggal, nomor, atau rincian pekerjaan laporan.':'Tambahkan pekerjaan satu per satu ke keranjang, lalu simpan sekaligus.'}</p>
  </div>

  <section class="panel gp-panel">
   <div class="gp-meta">
    <label>Tanggal laporan<input id="date" type="date" value="${reportToEdit?.report_date||today()}" required></label>
    <label>Nomor laporan<input id="reportno" value="${esc(reportToEdit?.report_no||'')}" placeholder="Contoh: 00150" required></label>
   </div>
  </section>

  <section class="panel gp-panel">
   <h2>＋ Tambah pekerjaan</h2>
   <div id="category-picks" class="gp-categories">
    <button type="button" data-cat="Outdoor" class="gp-category active">OUTDOOR</button>
    <button type="button" data-cat="Indoor" class="gp-category">INDOOR</button>
    <button type="button" data-cat="DTF" class="gp-category">DTF</button>
    <button type="button" data-cat="DTF + KAOS" class="gp-category">DTF + KAOS</button>
   </div>

   <div class="gp-fields">
    <label id="product-type-field">Jenis produk<select id="product-type"><option value="Cetak Biasa">Cetak Biasa</option><option value="Banner Polosan">Banner Polosan</option><option value="X-Banner">X-Banner</option><option value="Roll Banner">Roll Banner</option><option value="Y-Banner">Y-Banner</option><option value="L-Banner">L-Banner</option><option value="Tripod Banner">Tripod Banner</option><option value="Backdrop">Backdrop</option><option value="Lainnya">Lainnya</option></select></label>
    <label id="material-field">Bahan cetak yang dipakai<select id="material"></select></label>
    <label>Sumber Bahan<select id="material-source"><option value="Bahan Toko">Bahan Toko</option><option value="Bahan Customer">Bahan Customer</option></select></label>
    <label id="customer-note-field" style="display:none">Keterangan (opsional)<input id="customer-note" type="text" placeholder="Contoh: Bahan customer (fosfor)"></label>
    <label id="qty-field">Jumlah (lembar)<input id="qty" type="number" min="1" step="1" value="1"></label>
    <label id="width-field">Lebar (cm)<input id="width" type="number" min="0.1" step="0.1" placeholder="Contoh: 100"></label>
    <label id="length-field">Panjang (cm)<input id="length" type="number" min="0.1" step="0.1" placeholder="Contoh: 150"></label>
   </div>

   <div class="gp-addrow">
    <div class="gp-area">
     <small id="area-label">Luas pekerjaan</small>
     <strong id="area-preview">0,00 m²</strong>
    </div>
    <button type="button" class="primary gp-add" id="add-job">＋ TAMBAH KE KERANJANG</button>
   </div>
   <div id="input-message" class="gp-alert"></div>
  </section>

  <section class="panel gp-panel">
   <div class="gp-cart-head">
    <h2 style="margin:0">Keranjang pekerjaan</h2>
    <span class="pill" id="job-count">0 pekerjaan</span>
   </div>
   <div id="cart-list" class="gp-cart-list"><p class="empty">Belum ada pekerjaan. Tambahkan pekerjaan di atas.</p></div>
   <div id="cart-summary" class="gp-summary">
    <div><small>Outdoor</small><b>0,00 m²</b></div>
    <div><small>Indoor</small><b>0,00 m²</b></div>
    <div><small>DTF</small><b>0,00 m²</b></div>
    <div><small>Roll DTF 60 cm</small><b>60 × 0,00 m</b></div>
   </div>
   <button type="button" class="primary full gp-save" id="save-report" disabled>${reportToEdit?'SIMPAN PERUBAHAN LAPORAN':'SIMPAN SEMUA PEKERJAAN'}</button>
  </section>
 </div>`;

 const el=id=>document.getElementById(id);
 const num=id=>Number(el(id).value||0);

 function setCategory(cat){
  category=cat;
  document.querySelectorAll('[data-cat]').forEach(b=>b.classList.toggle('active',b.dataset.cat===cat));
  el('material').innerHTML=materialsFor(cat).map(m=>`<option>${esc(m)}</option>`).join('');
  el('product-type-field').style.display=(cat==='Outdoor'||cat==='Indoor')?'':'none';
  const shirt=cat==='DTF + KAOS';
  ['width-field','length-field','material-field'].forEach(id=>el(id).style.display=shirt?'none':'');
  el('area-label').textContent=shirt?'Jumlah kaos':'Luas pekerjaan';
  el('qty-field').firstChild.textContent=shirt?'Jumlah kaos (PCS)':'Jumlah (lembar)';
  el('area-preview').textContent=shirt?`${num('qty')} PCS`:fmt(area())+' m²';
  el('width').required=!shirt; el('length').required=!shirt;
  el('customer-note-field').style.display=(shirt||el('material-source').value==='Bahan Customer')?'':'none';
 }

 function area(){
  return roundArea(num('width')*num('length')*num('qty')/10000);
 }

 function updateArea(){
  el('area-preview').textContent=category==='DTF + KAOS'?`${num('qty')} PCS`:fmt(area())+' m²';
 }

 function sum(cat){
  return jobs.filter(x=>x.category===cat).reduce((s,x)=>s+roundArea((Number(x.width_cm)||0)*(Number(x.length_cm)||0)*(Number(x.qty)||0)/10000),0);
 }

 function renderCart(){
  const dtf=sum('DTF');
  const shirtPcs=jobs.filter(x=>x.category==='DTF + KAOS').reduce((s,x)=>s+x.qty,0);

  el('job-count').textContent=jobs.length+' pekerjaan';

  el('cart-summary').innerHTML=`
   <div><small>Outdoor</small><b>${fmt(sum('Outdoor'))} m²</b></div>
   <div><small>Indoor</small><b>${fmt(sum('Indoor'))} m²</b></div>
   <div><small>DTF</small><b>${fmt(dtf)} m²</b></div>
   <div><small>Roll DTF 60 cm</small><b>60 × ${fmt(dtf/0.6)} m</b></div>
   <div><small>DTF + KAOS</small><b>${shirtPcs} PCS</b></div>`;

  el('cart-list').innerHTML=jobs.length?`
   <table class="gp-cart-table">
    <thead><tr><th class="gp-num">No</th><th>Kategori</th><th>Bahan</th><th>Ukuran (cm)</th><th class="gp-qty">Qty</th><th class="gp-area-cell">Pemakaian</th><th>Sumber / Keterangan</th><th class="gp-actions">Aksi</th></tr></thead>
    <tbody>${jobs.map((x,i)=>`
     <tr>
      <td class="gp-num">${i+1}</td>
      <td><b>${esc(x.category)}</b></td>
      <td>${esc(x.product_type&&x.product_type!=='Cetak Biasa'?x.product_type+' · ':'')}${esc(x.material||'Kaos')}</td>
      <td>${x.category==='DTF + KAOS'?'-':`${fmt(x.width_cm)} × ${fmt(x.length_cm)}`}</td>
      <td class="gp-qty">${x.qty}${x.category==='DTF + KAOS'?' pcs':''}</td>
      <td class="gp-area-cell"><b>${x.category==='DTF + KAOS'?`${x.qty} PCS`:x.category==='DTF'?`60 × ${fmt(roundArea((Number(x.width_cm)||0)*(Number(x.length_cm)||0)*x.qty/10000)/0.6)} m`:`${fmt(roundArea((Number(x.width_cm)||0)*(Number(x.length_cm)||0)*x.qty/10000))} m²`}</b></td>
      <td>${esc(x.material_source||'Bahan Toko')}${x.notes?' · '+esc(x.notes):''}</td>
      <td class="gp-actions">
       <button type="button" class="ghost" data-edit="${i}">Edit</button>
       <button type="button" class="ghost" data-del="${i}">Hapus</button>
      </td>
     </tr>`).join('')}
    </tbody>
   </table>`:'<div class="gp-empty-cart">Belum ada pekerjaan. Tambahkan pekerjaan di atas.</div>';

  el('save-report').disabled=!jobs.length;

  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{
   jobs.splice(Number(b.dataset.del),1);
   renderCart();
  });

  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{
   const i=Number(b.dataset.edit);
   const x=jobs[i];
   editing=i;
   setCategory(x.category);
   el('material').value=x.material||'Kaos';
   el('product-type').value=x.product_type||'Cetak Biasa';
   el('width').value=x.width_cm??'';
   el('length').value=x.length_cm??'';
   el('qty').value=x.qty;
   el('material-source').value=x.material_source||'Bahan Toko';
   el('customer-note').value=x.notes||'';
   el('customer-note-field').style.display=(x.category==='DTF + KAOS'||el('material-source').value==='Bahan Customer')?'':'none';
   el('add-job').textContent='SIMPAN PERUBAHAN';
   updateArea();
   el('input-message').innerHTML='<div class="alert">Mode edit pekerjaan '+(i+1)+'. Ubah ukuran lalu simpan perubahan.</div>';
   document.getElementById('production-input').scrollIntoView({behavior:'smooth',block:'start'});
  });
 }

 // IMPORT BANYAK DATA DARI EXCEL
 el('category-picks').insertAdjacentHTML('afterend', `
  <div style="margin:0 0 18px;padding:15px;border:1px solid #dce9e2;border-radius:12px;background:#f5faf7">
   <b style="display:block;margin-bottom:8px;color:#174b3b">📋 Tempel Banyak Data Excel</b>
   <small style="display:block;margin-bottom:10px;color:#718078">
    Salin baris Excel dengan kolom: Kategori | Bahan | Ukuran | Qty
   </small>
   <textarea id="bulk-excel" rows="5"
    placeholder="Outdoor&#9;FL280&#9;725 x 300&#9;1&#10;Outdoor&#9;FL280&#9;200 x 100&#9;6"
    style="box-sizing:border-box;width:100%;padding:12px;border:1px solid #d9e3de;border-radius:10px;font:13px monospace"></textarea>
   <button type="button" id="bulk-import" class="primary full" style="margin-top:10px">
    MASUKKAN SEMUA KE KERANJANG
   </button>
   <div id="bulk-message" style="margin-top:8px;font-size:12px"></div>
  </div>
 `);

 el('bulk-import').onclick=()=>{
  const raw=el('bulk-excel').value.trim();
  if(!raw){
   el('bulk-message').textContent='Tempel data Excel terlebih dahulu.';
   return;
  }

  const lines=raw.split(/\r?\n/).filter(x=>x.trim());
  const imported=[];
  const errors=[];
  const decimal=s=>Number(String(s).trim().replace(',','.'));

  lines.forEach((line,index)=>{
   const cells=line.includes('\t')
    ?line.split('\t')
    :line.split(/\s*\|\s*/);

   if(index===0 && /kategori|category/i.test(cells[0]))return;

   const cat=String(cells[0]||'').trim();
   const material=String(cells[1]||'').trim();
   let w=0,l=0,q=1;

   if(cells.length>=5){
    w=decimal(cells[2]);
    l=decimal(cells[3]);
    q=decimal(cells[4]);
   }else if(cells.length>=4){
    const size=String(cells[2]).match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/i);
    if(size){
     w=decimal(size[1]);
     l=decimal(size[2]);
    }
    q=decimal(cells[3]);
   }

   const categoryName=cat.toLowerCase();
   const categoryValue=categoryName==='outdoor'?'Outdoor':
    categoryName==='indoor'?'Indoor':
    categoryName==='dtf'?'DTF':'';

   if(!categoryValue||!material||!(w>0&&l>0&&Number.isInteger(q)&&q>0)){
    errors.push(index+1);
    return;
   }

   imported.push({
    category:categoryValue,
    material,
    width_cm:w,
    length_cm:l,
    qty:q
   });
  });

  if(!imported.length){
   el('bulk-message').textContent='Format data belum cocok. Periksa kolom Excel.';
   return;
  }

  jobs.push(...imported);
  renderCart();
  el('bulk-excel').value='';
  el('bulk-message').innerHTML=
   `<span style="color:#07875f;font-weight:700">${imported.length} pekerjaan berhasil dimasukkan.</span>`+
   (errors.length?`<br>Baris dilewati: ${errors.join(', ')}`:'');
 };

 document.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>setCategory(b.dataset.cat));
 el('material-source').onchange=()=>{el('customer-note-field').style.display=(category==='DTF + KAOS'||el('material-source').value==='Bahan Customer')?'':'none';};
 setCategory(category);

 // Isi bahan dan data keranjang saat membuka mode edit laporan
 if(reportToEdit&&jobs.length){
  const first=jobs[0];
  setCategory(first.category);
  renderCart();
 }

 ['width','length','qty'].forEach(id=>el(id).addEventListener('input',updateArea));

 el('add-job').onclick=()=>{
  const w=num('width'),l=num('length'),q=num('qty');
  const shirt=category==='DTF + KAOS';
  if(!(Number.isInteger(q)&&q>0)||(!shirt&&!(w>0&&l>0))){
   el('input-message').innerHTML='<div class="alert">Isi lebar, panjang, dan jumlah dengan benar.</div>';
   return;
  }

  const source=el('material-source').value;
  const item={category,material:shirt?'Kaos':el('material').value,product_type:(!shirt&&(category==='Outdoor'||category==='Indoor'))?el('product-type').value:'Cetak Biasa',width_cm:shirt?null:w,length_cm:shirt?null:l,qty:q,material_source:source,notes:el('customer-note').value.trim()};

  if(editing>=0){
   jobs[editing]=item;
   editing=-1;
   el('add-job').textContent='＋ TAMBAH KE KERANJANG';
  }else{
   jobs.push(item);
  }

  el('width').value='';
  el('length').value='';
  el('qty').value='1';
  updateArea();
  el('input-message').innerHTML='<div class="success">Pekerjaan masuk ke keranjang.</div>';
  renderCart();
 };

 el('save-report').onclick=async()=>{
  const btn=el('save-report');
  const no=el('reportno').value.trim();
  const date=el('date').value;

  if(!canCreateProduction()){
   el('input-message').innerHTML='<div class="alert">Akun tidak memiliki izin menyimpan produksi.</div>';
   return;
  }
  if(reportToEdit&&!isOwner()){
   el('input-message').innerHTML='<div class="alert">Hanya pemilik yang boleh mengubah laporan tersimpan.</div>';
   return;
  }
  if(!no||!date){
   el('input-message').innerHTML='<div class="alert">Isi tanggal dan nomor laporan terlebih dahulu.</div>';
   return;
  }

  if(!jobs.length)return;

  btn.disabled=true;
  btn.textContent='MENYIMPAN...';

  try{
   let reportId;

   if(reportToEdit){
    const update=await supabase.from('production_reports')
     .update({
      report_no:no,
      report_date:date
     })
     .eq('id',reportToEdit.id);

    if(update.error)throw update.error;

    const remove=await supabase.from('production_items')
     .delete()
     .eq('report_id',reportToEdit.id);

    if(remove.error)throw remove.error;

    reportId=reportToEdit.id;

   }else{
    const ins=await supabase.from('production_reports')
     .insert({
      report_no:no,
      report_date:date,
      created_by:session.user.id,
      approval_status:'pending'
     })
     .select('id')
     .single();

    if(ins.error)throw ins.error;
    reportId=ins.data.id;
   }

   const items=jobs.map(x=>({...x,report_id:reportId,created_by:session.user.id,width_cm:x.category==='DTF + KAOS'?null:x.width_cm,length_cm:x.category==='DTF + KAOS'?null:x.length_cm}));

   const result=await supabase.from('production_items').insert(items);
   if(result.error)throw result.error;

   alert(reportToEdit?'Perubahan laporan berhasil disimpan. Status persetujuan tetap menunggu.':'Laporan berhasil dikirim ke pemilik untuk diperiksa. Laporan belum masuk Dashboard dan Arsip resmi.');

   jobs=[];
   editing=-1;
   reportBeingEdited=null;
   page=reportToEdit?'review':'input';
   appView();

  }catch(error){
   el('input-message').innerHTML=
    `<div class="alert">Gagal menyimpan: ${esc(error.message||'Terjadi kesalahan.')}</div>`;
   btn.disabled=!jobs.length;
   btn.textContent=reportToEdit?'SIMPAN PERUBAHAN LAPORAN':'SIMPAN SEMUA PEKERJAAN';
  }
 };

 updateArea();
 renderCart();
}

function esc(s){
 return String(s??'').replace(/[&<>"']/g,c=>({
  '&':'&amp;',
  '<':'&lt;',
  '>':'&gt;',
  '"':'&quot;',
  "'":'&#39;'
 }[c]));
}

async function boot(){
 const {data,error}=await supabase.auth.getSession();

 session=error?null:data?.session||null;
 profile=null;

 if(session){
  try{
   await loadProfile();
  }catch(e){
   profile=null;
  }
 }

 // Jalankan tindakan yang tadi tertunda karena harus login
 if(session&&pendingAction){
  const action=pendingAction;
  pendingAction=null;
  await handleReportAction(action.action,action.id);
  return;
 }

 if(page==='input'&&!canCreateProduction()){
  if(!session)loginView();
  else { page='dashboard'; appView(); }
  return;
 }
 appView();
}

if(!configured)setupView();
else boot();
