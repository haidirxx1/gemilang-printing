import { createClient } from '@supabase/supabase-js';
import './style.css';

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
const configured = Boolean(url && anon && !url.includes('YOUR_PROJECT'));
const supabase = configured ? createClient(url, anon) : null;
const $ = (s) => document.querySelector(s);
const fmt = (n) => Number(n || 0).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let session = null, profile = null, page = 'dashboard', reports = [], selectedReportIndex = 0;

function shell(content) { $('#app').innerHTML = content; }

function loginView(message = '') {
  shell(`<main class="login-wrap"><section class="login-card"><div class="logo">GP</div><p class="eyebrow">PRODUCTION MANAGEMENT SYSTEM</p><h1>GEMILANG PRINTING</h1><p class="muted">Masuk untuk mengelola produksi dan laporan.</p>${message ? `<div class="alert">${esc(message)}</div>` : ''}<form id="login-form"><label>Email</label><input id="email" type="email" autocomplete="username" placeholder="nama@email.com" required><label>Password</label><input id="password" type="password" autocomplete="current-password" placeholder="Masukkan password" required><button class="primary full">Masuk</button></form><small>Gunakan akun yang telah dibuat oleh pemilik sistem.</small></section></main>`);
  $('#login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const b = e.submitter; b.disabled = true; b.textContent = 'Memeriksa...';
    const { error } = await supabase.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#password').value });
    if (error) loginView(error.message === 'Invalid login credentials' ? 'Email atau password salah.' : error.message);
    else await boot();
  });
}

function setupView() {
  shell(`<main class="login-wrap"><section class="login-card"><div class="logo">GP</div><h1>Konfigurasi Cloud</h1><p>Hubungkan aplikasi ke proyek database Supabase terlebih dahulu.</p><ol><li>Buat proyek Supabase.</li><li>Salin Project URL dan anon/public key.</li><li>Isi file <code>.env</code>.</li><li>Jalankan SQL dari folder <code>supabase</code>.</li></ol><p class="alert">Belum ada koneksi cloud. Data produksi belum dapat disimpan.</p></section></main>`);
}

function appView() {
  shell(`
    <style>
      .layout{position:relative}
      .side{width:250px;min-width:250px;transition:width .22s ease,min-width .22s ease,transform .22s ease;overflow:hidden}
      .side .brand,.side nav button{white-space:nowrap}
      .side nav button{display:flex;align-items:center;gap:12px}
      .side nav button .nav-icon{width:20px;min-width:20px;text-align:center}
      .side-toggle{width:38px;height:36px;margin-right:10px;border:1px solid #dce7e1;border-radius:9px;background:#fff;color:#23483a;font-size:19px;cursor:pointer}
      .main header{display:flex;align-items:center}
      .main header .header-title{flex:1}
      .sidebar-overlay{display:none}
      .layout.gp-collapsed .side{width:76px;min-width:76px}
      .layout.gp-collapsed .side .brand>div:last-child,.layout.gp-collapsed .side nav button .nav-label,.layout.gp-collapsed .sidebottom{display:none}
      .layout.gp-collapsed .side nav button{justify-content:center;padding-left:0;padding-right:0;font-size:0}
      .layout.gp-collapsed .side nav button .nav-icon{font-size:17px}
      @media(max-width:760px){
        .layout .side{position:fixed!important;z-index:1002;left:0;top:0;bottom:0;width:250px!important;min-width:250px!important;transform:translateX(-105%);box-shadow:8px 0 25px #0003}
        .layout.gp-mobile-open .side{transform:translateX(0)}
        .sidebar-overlay{display:block;position:fixed;inset:0;z-index:1001;background:#0007;opacity:0;visibility:hidden;border:0}
        .layout.gp-mobile-open .sidebar-overlay{opacity:1;visibility:visible}
        .layout.gp-collapsed .side{width:250px!important;min-width:250px!important}
      }
      #view .gp-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:18px 0}
      #view .gp-card{padding:15px;border:1px solid #e5ece8;border-radius:13px;background:#fff}
      #view .gp-card small{display:block;color:#718078;font-size:11px;margin-bottom:7px}
      #view .gp-card b{font-size:19px;color:#173d32}
      #view .gp-table-wrap{overflow:auto;border:1px solid #e5ece8;border-radius:12px;background:#fff}
      #view table{width:100%;border-collapse:collapse;min-width:600px;font-size:13px}
      #view th{background:#edf4f0;text-align:left;color:#38564a;font-size:11px;padding:12px}
      #view td{padding:12px;border-top:1px solid #edf1ee}
      #view .gp-panel{background:#fff;border:1px solid #e5ece8;border-radius:15px;padding:18px;margin-top:16px}
      #view .gp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}
      #view label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:650;color:#52645c}
      #view input,#view select{box-sizing:border-box;width:100%;height:43px;border:1px solid #d9e3de;border-radius:9px;padding:0 11px;background:white;font:inherit}
      #view .gp-cats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:15px}
      #view .gp-cats button{height:44px;border:1px solid #dce7e1;border-radius:9px;background:#f5f8f6;font-weight:700}
      #view .gp-cats button.active{background:#078d75;color:white;border-color:#078d75}
      #view .gp-summary{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin-top:14px}
      #view .gp-summary div{padding:12px;background:#f4f8f6;border-radius:10px}
      #view .gp-summary small{display:block;color:#718078;font-size:11px;margin-bottom:5px}
      #view .gp-summary b{font-size:14px;color:#204438}
      #view .gp-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:15px}
      #view .gp-actions button{min-height:40px}
      @media(max-width:760px){#view .gp-cards{grid-template-columns:repeat(2,minmax(0,1fr))}#view .gp-summary{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:480px){#view .gp-grid{grid-template-columns:1fr}#view .gp-panel{padding:14px}#view .gp-cats button{font-size:12px;padding:0 4px}}
    </style>
    <div class="layout">
      <aside class="side">
        <div class="brand"><div class="logo smalllogo">GP</div><div><b>GEMILANG PRINTING</b><small>PRODUCTION SYSTEM</small></div></div>
        <nav>
          ${[['dashboard','▦','Dashboard'],['input','＋','Input Produksi'],['archive','▤','Arsip Laporan']].map(([p,i,t])=>`<button data-page="${p}" class="${page===p?'active':''}"><span class="nav-icon">${i}</span><span class="nav-label">${t}</span></button>`).join('')}
        </nav>
        <div class="sidebottom"><small>${esc(profile?.full_name||session.user.email)}<br>${esc(profile?.role||'user')}</small><button id="logout" class="ghost">Keluar</button></div>
      </aside>
      <button type="button" class="sidebar-overlay" id="sidebar-overlay" aria-label="Tutup menu"></button>
      <main class="main">
        <header><button type="button" class="side-toggle" id="sidebar-toggle" aria-label="Buka/tutup menu">☰</button><b class="header-title">${page==='dashboard'?'Dashboard':page==='input'?'Input Produksi':'Arsip Laporan'}</b><span class="pill">CLOUD TERHUBUNG</span></header>
        <section class="content" id="view"></section>
      </main>
    </div>`);
  const layout = document.querySelector('.layout');
  $('#sidebar-toggle').onclick = () => {
    if (window.innerWidth <= 760) layout.classList.toggle('gp-mobile-open');
    else layout.classList.toggle('gp-collapsed');
  };
  $('#sidebar-overlay').onclick = () => layout.classList.remove('gp-mobile-open');
  document.querySelectorAll('[data-page]').forEach(b => b.onclick = () => { page=b.dataset.page; appView(); });
  $('#logout').onclick = async () => { await supabase.auth.signOut(); session=null; profile=null; loginView(); };
  loadPage();
}

async function loadProfile() {
  const {data,error}=await supabase.from('profiles').select('*').eq('id',session.user.id).single();
  if(error) throw error;
  profile=data;
}
async function loadPage() {
  const v=$('#view'); v.innerHTML='<p class="muted">Memuat data cloud...</p>';
  const {data,error}=await supabase.from('production_reports')
    .select('id,report_no,report_date,created_at,production_items(id,category,material,width_cm,length_cm,qty,area_m2)')
    .order('report_date',{ascending:false}).order('created_at',{ascending:false});
  if(error){v.innerHTML=`<div class="alert">Gagal mengambil data: ${esc(error.message)}</div>`;return;}
  reports=data||[];
  if(page==='input'){renderInput();return;}
  if(page==='archive'){renderArchive();return;}
  renderDashboard();
}
function area(x){return Number(x.area_m2)||Number(x.width_cm)*Number(x.length_cm)*Number(x.qty)/10000||0;}
function roll(x){return area(x)/.6;}
function dateText(s){if(!s)return '-';const d=new Date(s+'T00:00:00');return Number.isNaN(d.getTime())?s:d.toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'});}
function sums(items,cat){return items.filter(x=>x.category===cat).reduce((s,x)=>s+area(x),0);}

function renderDashboard(){
  selectedReportIndex=Math.min(selectedReportIndex,Math.max(0,reports.length-1));
  const r=reports[selectedReportIndex], items=r?.production_items||[];
  const dtf=items.filter(x=>x.category==='DTF').reduce((s,x)=>s+roll(x),0);
  const rows=items.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.category)}</td><td>${esc(x.material)}</td><td>${fmt(x.width_cm)} × ${fmt(x.length_cm)} cm</td><td>${x.qty}</td><td>${x.category==='DTF'?'60 × '+fmt(roll(x))+' m':fmt(area(x))+' m²'}</td></tr>`).join('');
  $('#view').innerHTML=`<div class="heading"><p class="eyebrow">RINGKASAN OPERASIONAL</p><h1>Dashboard Produksi</h1><p class="muted">Pantau laporan terakhir dan perkembangan produksi.</p><button class="primary" id="go-input">＋ Input pekerjaan</button></div>
    <section class="gp-panel"><p class="eyebrow">LAPORAN PRODUKSI ${selectedReportIndex===0?'TERBARU':'SEBELUMNYA'}</p><h2>${r?'Laporan #'+esc(r.report_no):'Belum ada laporan'}</h2><p class="muted">${r?dateText(r.report_date):'Laporan tersimpan akan muncul di sini.'}</p>
    ${r?`<div class="gp-actions"><button class="ghost" id="newer" ${selectedReportIndex===0?'disabled':''}>← Lebih baru</button><span>${selectedReportIndex+1} / ${reports.length}</span><button class="ghost" id="older" ${selectedReportIndex>=reports.length-1?'disabled':''}>Lebih lama →</button><button class="primary" id="print">Cetak / Simpan PDF</button></div>
    <div class="gp-cards"><div class="gp-card"><small>JUMLAH PEKERJAAN</small><b>${items.length} item</b></div><div class="gp-card"><small>OUTDOOR</small><b>${fmt(sums(items,'Outdoor'))} m²</b></div><div class="gp-card"><small>INDOOR</small><b>${fmt(sums(items,'Indoor'))} m²</b></div><div class="gp-card"><small>ROLL DTF 60 CM</small><b>60 × ${fmt(dtf)} m</b></div></div>
    <h3>Rincian pekerjaan dan bahan</h3><div class="gp-table-wrap"><table><thead><tr><th>No</th><th>Kategori</th><th>Bahan</th><th>Ukuran</th><th>Qty</th><th>Pemakaian</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="empty">Belum ada laporan produksi tersimpan.</p>'}</section>`;
  $('#go-input').onclick=()=>{page='input';appView();};
  if($('#newer'))$('#newer').onclick=()=>{selectedReportIndex--;renderDashboard();};
  if($('#older'))$('#older').onclick=()=>{selectedReportIndex++;renderDashboard();};
  if($('#print'))$('#print').onclick=()=>window.print();
}
function renderArchive(){
  const rows=reports.map(r=>{const items=r.production_items||[];return `<tr><td><b>${esc(r.report_no)}</b></td><td>${dateText(r.report_date)}</td><td>${items.length} item</td><td>${fmt(items.reduce((s,x)=>s+area(x),0))} m²</td></tr>`;}).join('');
  $('#view').innerHTML=`<div class="heading"><p class="eyebrow">RIWAYAT TERSIMPAN</p><h1>Arsip Laporan</h1><p class="muted">Semua laporan dari database cloud.</p></div><section class="gp-panel"><div class="gp-table-wrap"><table><thead><tr><th>No. laporan</th><th>Tanggal</th><th>Jumlah pekerjaan</th><th>Total luas</th></tr></thead><tbody>${rows||'<tr><td colspan="4">Belum ada laporan produksi.</td></tr>'}</tbody></table></div></section>`;
}

function renderInput(){
  let jobs=[],editing=-1,category='Outdoor';
  const materialsFor=cat=>cat==='Outdoor'?['FL280','FL380','FL440','FL510 (Jerman)','Backlite','Vinyl','Vinyl Transparan','Albatros','Oneway']:cat==='Indoor'?['Vinyl','Vinyl Transparan','Duratrans','Backlite','Albatros','PVC','Photo Paper','Oneway']:['Petfilm'];
  $('#view').innerHTML=`<div id="production-input"><div class="heading"><p class="eyebrow">PENCATATAN PRODUKSI</p><h1>Input Produksi</h1><p class="muted">Tambahkan pekerjaan ke keranjang, lalu simpan sekaligus.</p></div>
    <section class="gp-panel"><div class="gp-grid"><label>Tanggal laporan<input id="date" type="date" value="${today()}"></label><label>Nomor laporan<input id="reportno" placeholder="Contoh: 00151"></label></div></section>
    <section class="gp-panel"><h2>＋ Tambah pekerjaan</h2><div class="gp-cats"><button type="button" data-cat="Outdoor" class="active">OUTDOOR</button><button type="button" data-cat="Indoor">INDOOR</button><button type="button" data-cat="DTF">DTF</button></div>
    <div class="gp-grid"><label>Bahan<select id="material"></select></label><label>Jumlah (lembar)<input id="qty" type="number" min="1" step="1" value="1"></label><label>Lebar (cm)<input id="width" type="number" min=".1" step=".1" placeholder="Contoh: 100"></label><label>Panjang (cm)<input id="length" type="number" min=".1" step=".1" placeholder="Contoh: 150"></label></div>
    <div class="gp-actions"><b id="area-preview">0,00 m²</b><button type="button" class="primary" id="add-job">＋ Tambah ke keranjang</button></div><div id="input-message"></div></section>
    <section class="gp-panel"><h2>Keranjang pekerjaan <span class="pill" id="job-count">0 pekerjaan</span></h2><div class="gp-table-wrap" id="cart-list"><p class="empty">Belum ada pekerjaan.</p></div><div class="gp-summary" id="cart-summary"></div><button type="button" class="primary full" id="save-report" disabled>SIMPAN SEMUA PEKERJAAN</button></section></div>`;
  const el=id=>document.getElementById(id),num=id=>Number(el(id).value||0);
  function setCategory(cat){category=cat;document.querySelectorAll('[data-cat]').forEach(b=>b.classList.toggle('active',b.dataset.cat===cat));el('material').innerHTML=materialsFor(cat).map(m=>`<option>${esc(m)}</option>`).join('');}
  function currentArea(){return num('width')*num('length')*num('qty')/10000;}
  function updatePreview(){el('area-preview').textContent=fmt(currentArea())+' m²';}
  function total(cat){return jobs.filter(x=>x.category===cat).reduce((s,x)=>s+x.width_cm*x.length_cm*x.qty/10000,0);}
  function renderCart(){
    const d=total('DTF');
    el('job-count').textContent=jobs.length+' pekerjaan';
    el('cart-summary').innerHTML=`<div><small>Outdoor</small><b>${fmt(total('Outdoor'))} m²</b></div><div><small>Indoor</small><b>${fmt(total('Indoor'))} m²</b></div><div><small>DTF</small><b>${fmt(d)} m²</b></div><div><small>Roll DTF 60 cm</small><b>60 × ${fmt(d/.6)} m</b></div>`;
    el('cart-list').innerHTML=jobs.length?`<table><thead><tr><th>No</th><th>Kategori</th><th>Bahan</th><th>Ukuran</th><th>Qty</th><th>Luas</th><th>Aksi</th></tr></thead><tbody>${jobs.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.category)}</td><td>${esc(x.material)}</td><td>${fmt(x.width_cm)} × ${fmt(x.length_cm)}</td><td>${x.qty}</td><td>${fmt(x.width_cm*x.length_cm*x.qty/10000)} m²</td><td><button class="ghost" data-edit="${i}">Edit</button> <button class="ghost" data-del="${i}">Hapus</button></td></tr>`).join('')}</tbody></table>`:'<p class="empty">Belum ada pekerjaan. Tambahkan pekerjaan di atas.</p>';
    el('save-report').disabled=!jobs.length;
    document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{jobs.splice(Number(b.dataset.del),1);renderCart();});
    document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.edit),x=jobs[i];editing=i;setCategory(x.category);el('material').value=x.material;el('width').value=x.width_cm;el('length').value=x.length_cm;el('qty').value=x.qty;el('add-job').textContent='Simpan perubahan';updatePreview();});
  }
  document.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>setCategory(b.dataset.cat));setCategory(category);
  ['width','length','qty'].forEach(id=>el(id).addEventListener('input',updatePreview));
  el('add-job').onclick=()=>{
    const w=num('width'),l=num('length'),q=num('qty');
    if(!(w>0&&l>0&&Number.isInteger(q)&&q>0)){el('input-message').innerHTML='<div class="alert">Isi lebar, panjang, dan jumlah dengan benar.</div>';return;}
    const item={category,material:el('material').value,width_cm:w,length_cm:l,qty:q};
    if(editing>=0){jobs[editing]=item;editing=-1;el('add-job').textContent='＋ Tambah ke keranjang';}else jobs.push(item);
    el('width').value='';el('length').value='';el('qty').value='1';updatePreview();
    el('input-message').innerHTML='<div class="success">Pekerjaan masuk ke keranjang.</div>';renderCart();
  };
  el('save-report').onclick=async()=>{
    const btn=el('save-report'),no=el('reportno').value.trim(),date=el('date').value;
    if(!no||!date){el('input-message').innerHTML='<div class="alert">Isi tanggal dan nomor laporan terlebih dahulu.</div>';return;}
    if(!jobs.length)return;
    btn.disabled=true;btn.textContent='MENYIMPAN...';
    try{
      let {data:rep,error}=await supabase.from('production_reports').select('id').eq('report_no',no).eq('report_date',date).maybeSingle();
      if(error)throw error;
      if(!rep){const ins=await supabase.from('production_reports').insert({report_no:no,report_date:date,created_by:session.user.id}).select('id').single();if(ins.error)throw ins.error;rep=ins.data;}
      const result=await supabase.from('production_items').insert(jobs.map(x=>({...x,report_id:rep.id,created_by:session.user.id})));
      if(result.error)throw result.error;
      el('input-message').innerHTML=`<div class="success">Berhasil menyimpan ${jobs.length} pekerjaan ke laporan ${esc(no)}.</div>`;
      jobs=[];editing=-1;renderCart();
      btn.textContent='SIMPAN SEMUA PEKERJAAN';
      await loadPage();
    }catch(error){el('input-message').innerHTML=`<div class="alert">Gagal menyimpan: ${esc(error.message||'Terjadi kesalahan.')}</div>`;btn.disabled=!jobs.length;btn.textContent='SIMPAN SEMUA PEKERJAAN';}
  };
  updatePreview();renderCart();
}

async function boot(){
  const {data}=await supabase.auth.getSession();session=data.session;
  if(!session){loginView();return;}
  try{await loadProfile();appView();}
  catch(e){shell(`<main class="login-wrap"><section class="login-card"><h1>Profil belum tersedia</h1><p>Akun berhasil login, tetapi profil pengguna belum dibuat. Periksa SQL penyiapan dan profil pengguna.</p><pre>${esc(e.message)}</pre><button id="back" class="primary">Keluar</button></section></main>`);$('#back').onclick=async()=>{await supabase.auth.signOut();loginView();};}
}
if(!configured)setupView();else boot();
