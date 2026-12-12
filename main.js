
function appView(){
 shell(`
 <style>
 .layout{position:relative}
 .side{
   width:250px;min-width:250px;
   transition:width .25s ease,min-width .25s ease,transform .25s ease;
   overflow:hidden;
 }
 .side .brand{white-space:nowrap}
 .side nav button{
   display:flex;align-items:center;gap:12px;
   white-space:nowrap;
 }
 .side nav button .nav-icon{
   width:20px;min-width:20px;text-align:center;
 }
 .side-toggle{
   border:1px solid #dce7e1;background:#fff;
   color:#23483a;border-radius:9px;
   width:38px;height:36px;font-size:19px;
   cursor:pointer;margin-right:10px;
 }
 .main header{display:flex;align-items:center}
 .main header .header-title{flex:1}
 .sidebar-overlay{display:none}

 /* Sidebar dipersempit di komputer */
 .layout.gp-collapsed .side{
   width:76px;min-width:76px;
 }
 .layout.gp-collapsed .side .brand>div:last-child,
 .layout.gp-collapsed .side nav button .nav-label,
 .layout.gp-collapsed .sidebottom{
   display:none;
 }
 .layout.gp-collapsed .side nav button{
   justify-content:center;padding-left:0;padding-right:0;
   font-size:0;
 }
 .layout.gp-collapsed .side nav button .nav-icon{
   font-size:17px;
 }

 @media(max-width:760px){
   .layout .side{
     position:fixed!important;
     z-index:1002;left:0;top:0;bottom:0;
     width:250px!important;min-width:250px!important;
     transform:translateX(-105%);
     box-shadow:8px 0 25px rgba(0,0,0,.18);
   }
   .layout.gp-mobile-open .side{
     transform:translateX(0);
   }
   .layout .side .brand>div:last-child,
   .layout .side nav button .nav-label,
   .layout .sidebottom{
     display:initial;
   }
   .layout .side nav button{
     justify-content:flex-start;
     font-size:inherit;
     padding-left:12px;padding-right:12px;
   }
   .layout .side nav button .nav-icon{font-size:inherit}
   .sidebar-overlay{
     display:block;position:fixed;inset:0;
     z-index:1001;background:rgba(0,0,0,.42);
     opacity:0;visibility:hidden;
     transition:opacity .2s ease;
   }
   .layout.gp-mobile-open .sidebar-overlay{
     opacity:1;visibility:visible;
   }
   .layout.gp-collapsed .side{
     width:250px!important;min-width:250px!important;
   }
 }
 </style>

 <div class="layout">
   <aside class="side">
     <div class="brand">
       <div class="logo smalllogo">GP</div>
       <div><b>GEMILANG PRINTING</b><small>PRODUCTION SYSTEM</small></div>
     </div>
     <nav>
       ${[['dashboard','▦','Dashboard'],['input','＋','Input Produksi'],['archive','▤','Arsip Laporan']].map(([p,i,t])=>`
         <button data-page="${p}" class="${page===p?'active':''}">
           <span class="nav-icon">${i}</span>
           <span class="nav-label">${t}</span>
         </button>
       `).join('')}
     </nav>
     <div class="sidebottom">
       <small>${esc(profile?.full_name||session.user.email)}<br/>${esc(profile?.role||'user')}</small>
       <button id="logout" class="ghost">Keluar</button>
     </div>
   </aside>

   <button type="button" class="sidebar-overlay" id="sidebar-overlay" aria-label="Tutup menu"></button>

   <main class="main">
     <header>
       <button type="button" class="side-toggle" id="sidebar-toggle" aria-label="Buka atau tutup menu">☰</button>
       <b class="header-title">${page==='dashboard'?'Dashboard':page==='input'?'Input Produksi':'Arsip Laporan'}</b>
       <span class="pill">CLOUD TERHUBUNG</span>
     </header>
     <section class="content" id="view"></section>
   </main>
 </div>
 `);

 const layout=document.querySelector('.layout');
 const toggle=document.getElementById('sidebar-toggle');
 const overlay=document.getElementById('sidebar-overlay');

 toggle.onclick=()=>{
   if(window.innerWidth<=760){
     layout.classList.toggle('gp-mobile-open');
   }else{
     layout.classList.toggle('gp-collapsed');
   }
 };

 overlay.onclick=()=>layout.classList.remove('gp-mobile-open');

 document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{
   page=b.dataset.page;
   appView();
 });

 $('#logout').onclick=async()=>{
   await supabase.auth.signOut();
   session=null;profile=null;loginView();
 };

 loadPage();
}
