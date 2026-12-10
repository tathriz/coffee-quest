(function(){
'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
if(typeof L==='undefined'||typeof DATA==='undefined'){$('#map').innerHTML='<p style="padding:20px;color:#b00">Gagal memuat Leaflet (folder lib/) atau data.js. Pastikan keduanya satu folder dengan index.html.</p>';return;}

// ---- Utilitas ----
const R=6371008.8,rad=d=>d*Math.PI/180;
function hav(a,b){const dLa=rad(b[0]-a[0]),dLo=rad(b[1]-a[1]);const x=Math.sin(dLa/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(x));}
const fmt=m=>m<1000?Math.round(m)+' m':(m/1000).toFixed(2).replace('.',',')+' km';
const ll=f=>[f.geometry.coordinates[1],f.geometry.coordinates[0]];
function cleanAddr(c){let a=c.alamat||'';const n=c.nama.toLowerCase();
  for(let k=0;k<2;k++){const i=a.indexOf(', ');if(i>0&&a.slice(0,i).toLowerCase()===n)a=a.slice(i+2);}
  return a.replace(/, Indonesia$/,'');}

// ---- Data ----
const dist=(c,s)=>(s.dk&&s.dk[c.Singkatan]!=null)?s.dk[c.Singkatan]:hav(c.ll,s.ll); // dk = jarak garis lurus (UTM 49S) dari data; cadangan: haversine
const CAMPUS=DATA.pt.features.map(f=>({...f.properties,ll:ll(f)}));
const SHOPS=DATA.cs.features.map((f,i)=>({...f.properties,i,ll:ll(f),addr:cleanAddr(f.properties)}));
CAMPUS.forEach(c=>{const d=SHOPS.map(s=>dist(c,s));c.n={500:d.filter(x=>x<=500).length,1000:d.filter(x=>x<=1000).length,1500:d.filter(x=>x<=1500).length};});
const ranked=[...CAMPUS].sort((a,b)=>b.n[1500]-a.n[1500]);CAMPUS.forEach(c=>c.rank=1+CAMPUS.filter(o=>o.n[1500]>c.n[1500]).length);
const MEDAL=['🥇','🥈','🥉'];
let selCampus=null,results=[],selShop=null;

// ---- Peta ----
const map=L.map('map').setView([-7.72,110.38],11);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(map);
const layers={};
layers.kec=L.geoJSON(DATA.kec,{style:{color:'#6f4e37',weight:1.5,fill:false},onEachFeature:(f,l)=>l.bindTooltip('Kec. '+f.properties.kec,{sticky:true})}).addTo(map);
map.fitBounds(layers.kec.getBounds());
layers.iso=L.geoJSON(DATA.iso,{style:f=>({stroke:false,fillColor:'#8b5e3c',fillOpacity:.06+.03*(3000-f.properties.cost_level)/500}),interactive:false});
const bufCol={500:'#6b8f5e',1000:'#a3b18a',1500:'#d4dcc0'};
[1500,1000,500].forEach(r=>layers['b'+r]=L.geoJSON(DATA.buf,{filter:f=>f.properties.distance===r,style:{color:'#6b8f5e',weight:1,fillColor:bufCol[r],fillOpacity:.45},interactive:false}).addTo(map));
layers.jalan=L.geoJSON(DATA.jalan,{style:{color:'#b5442c',weight:2},onEachFeature:(f,l)=>f.properties.name&&l.bindTooltip(f.properties.name,{sticky:true})});
layers.pot=L.layerGroup(DATA.pot.features.map(f=>L.marker(ll(f),{icon:L.divIcon({className:'',html:'<div class="pot">★</div>',iconSize:[28,28]}),zIndexOffset:300}).bindTooltip('Titik potensial dekat '+f.properties.npt))).addTo(map);
const cupIcon=(cls,txt)=>L.divIcon({className:'',html:`<div class="cup ${cls}">${txt}</div>`,iconSize:cls.includes('top')?[30,30]:[24,24]});
const shopMarkers=SHOPS.map(s=>{const m=L.marker(s.ll,{icon:cupIcon('','☕'),title:s.nama});m.on('click',()=>chooseShop(s,true));return m;});
layers.cs=L.layerGroup(shopMarkers).addTo(map);
const campusMarkers={};
layers.pt=L.layerGroup(CAMPUS.map(c=>{const m=L.marker(c.ll,{icon:L.divIcon({className:'',html:'<div class="campus">🎓</div>',iconSize:[32,32]}),zIndexOffset:500}).bindTooltip(c.Nama_PT);
  m.on('click',()=>{$('#campus').value=c.Singkatan;onCampus();});return campusMarkers[c.Singkatan]=m;})).addTo(map);
const link=L.polyline([],{color:'#3e2b1f',weight:3,dashArray:'6 6'}).addTo(map);

// ---- Legenda & layer ----
const legend=L.control({position:'bottomleft'});
legend.onAdd=()=>{const d=L.DomUtil.create('div','legend');
 const row=(k,on,sw,t)=>`<label><input type="checkbox" data-k="${k}" ${on?'checked':''}>${sw}${t}</label>`;
 d.innerHTML=`<details ${innerWidth>820?'open':''}><summary><b>Legenda &amp; layer</b></summary>`+row('cs',1,'☕ ','Coffee shop')+row('pt',1,'🎓 ','Perguruan tinggi')
  +row('b500',1,'<i class="sw" style="background:#6b8f5e"></i>','Buffer 500 m')+row('b1000',1,'<i class="sw" style="background:#a3b18a"></i>','Buffer 1.000 m')+row('b1500',1,'<i class="sw" style="background:#d4dcc0"></i>','Buffer 1.500 m')
  +row('iso',0,'<i class="sw" style="background:#c9a27e"></i>','Jangkauan QNEAT3 Iso-Areas (500–3.000)')+row('jalan',0,'<i class="sw" style="background:#b5442c;height:4px"></i>','Jalan arteri')
  +row('kec',1,'<i class="sw" style="border:2px solid #6f4e37"></i>','Batas kecamatan')+row('pot',1,'⭐ ','Titik potensial')
  +'<div class="nb">🥇🥈🥉 = 3 terdekat (garis lurus).<br>Blank spot: belum ditampilkan karena data pada file tidak berisi area.</div></details>';
 L.DomEvent.disableClickPropagation(d);
 d.querySelectorAll('input').forEach(c=>c.onchange=()=>c.checked?layers[c.dataset.k].addTo(map):map.removeLayer(layers[c.dataset.k]));return d;};
legend.addTo(map);

// ---- Pencarian ----
const selC=$('#campus');
CAMPUS.forEach(c=>selC.insertAdjacentHTML('beforeend',`<option value="${esc(c.Singkatan)}">${esc(c.Nama_PT)} (${esc(c.Singkatan)})</option>`));
selC.onchange=onCampus;$('#radius').onchange=onCampus;

function onCampus(){
  selCampus=CAMPUS.find(c=>c.Singkatan===selC.value)||null;selShop=null;link.setLatLngs([]);
  Object.entries(campusMarkers).forEach(([k,m])=>m.getElement()?.firstChild.classList.toggle('sel',selCampus&&k===selCampus.Singkatan));
  layers.cs&&updateBuffers();
  if(!selCampus){results=[];shopMarkers.forEach(m=>m.setIcon(cupIcon('','☕')));$('#list').innerHTML='';$('#chips').innerHTML='';$('#rand').hidden=true;$('#summary').textContent='Pilih kampus untuk melihat daftar coffee shop.';$('#info').className='note';$('#info').textContent='Klik titik coffee shop di peta atau item pada daftar.';return;}
  const radius=+$('#radius').value;
  SHOPS.forEach(s=>s.d=dist(selCampus,s));
  const sorted=[...SHOPS].sort((a,b)=>a.d-b.d);
  let within=sorted.filter(s=>s.d<=radius),msg;
  if(within.length){results=within;msg=`${within.length} coffee shop dalam radius ${radius.toLocaleString('id-ID')} m dari ${selCampus.Nama_PT}, diurutkan dari yang terdekat (jarak garis lurus).`;}
  else{results=sorted.slice(0,5);msg=`Tidak ada coffee shop dalam radius ${radius.toLocaleString('id-ID')} m dari ${selCampus.Nama_PT}. Ditampilkan 5 coffee shop terdekat (jarak garis lurus).`;}
  $('#summary').textContent=msg;
  const top3=results.slice(0,3),avg=top3.reduce((t,s)=>t+s.d,0)/top3.length;
  $('#chips').innerHTML=`<span class="chip">🏅 Peringkat <b>#${selCampus.rank}</b> dari 10 kampus</span><span class="chip">☕ <b>${selCampus.n[1500]}</b> coffee shop ≤ 1,5 km</span><span class="chip">📍 Terdekat <b>${fmt(results[0].d)}</b></span><span class="chip">Rata-rata 3 terdekat <b>${fmt(avg)}</b></span>`;
  $('#rand').hidden=false;
  const ids=new Map(results.map((s,k)=>[s.i,k]));
  shopMarkers.forEach((m,i)=>m.setIcon(ids.has(i)?(ids.get(i)<3?cupIcon('top',MEDAL[ids.get(i)]):cupIcon('','☕')):cupIcon('dim','☕')));
  $('#list').innerHTML=results.map((s,k)=>`<li><button data-i="${s.i}"><span class="rank ${k<3?'t':''}">${k<3?MEDAL[k]:k+1}</span><span><span class="li-n">${esc(s.nama)}</span><br><span class="li-a">Kec. ${esc(s.kec)} · ${esc(s.addr)}</span></span><span class="li-d">${fmt(s.d)}</span></button></li>`).join('');
  document.querySelectorAll('#list button').forEach(b=>b.onclick=()=>chooseShop(SHOPS[+b.dataset.i],false));
  $('#info').className='note';$('#info').textContent='Pilih salah satu coffee shop pada daftar atau peta.';
  const b=L.latLng(selCampus.ll).toBounds(2*(within.length?radius:Math.max(radius,results[results.length-1].d)));
  results.forEach(s=>b.extend(s.ll));map.fitBounds(b,{padding:[30,30],maxZoom:16});
}
function updateBuffers(){[500,1000,1500].forEach(r=>layers['b'+r].setStyle(f=>({fillOpacity:!selCampus||f.properties.Singkatan===selCampus.Singkatan?.45:.04,opacity:!selCampus||f.properties.Singkatan===selCampus.Singkatan?1:.15})));}

function chooseShop(s,fromMap){
  selShop=s;
  document.querySelectorAll('#list button').forEach(b=>b.classList.toggle('sel',+b.dataset.i===s.i));
  document.querySelectorAll('.cup.sel').forEach(e=>e.classList.remove('sel'));
  shopMarkers[s.i].getElement()?.firstChild.classList.add('sel');
  let jarak,ref,rank='';
  if(selCampus){s.d=dist(selCampus,s);jarak=s.d;ref=selCampus;link.setLatLngs([selCampus.ll,s.ll]);const k=results.findIndex(x=>x.i===s.i);rank=k>=0&&k<3?` <b style="color:#b8860b">· Terdekat ke-${k+1}</b>`:'';}
  else{const best=CAMPUS.map(c=>({c,d:dist(c,s)})).sort((a,b)=>a.d-b.d)[0];jarak=best.d;ref=best.c;link.setLatLngs([ref.ll,s.ll]);}
  const html=`<h3>${esc(s.nama)}${rank}</h3><dl><dt>Kecamatan</dt><dd>${esc(s.kec)}</dd><dt>Alamat (dari data)</dt><dd>${esc(s.addr)}</dd>
   <dt>Jarak garis lurus ke ${selCampus?'kampus terpilih':'kampus terdekat'}</dt><dd>${fmt(jarak)} dari ${esc(ref.Nama_PT)}</dd>
   <dt>Koordinat</dt><dd>${s.ll[0].toFixed(5)}, ${s.ll[1].toFixed(5)}</dd></dl>`;
  $('#info').className='';$('#info').innerHTML=html;
  if(selCampus)map.fitBounds(L.latLngBounds([selCampus.ll,s.ll]),{padding:[90,90],maxZoom:17});else map.flyTo(s.ll,Math.max(map.getZoom(),16),{duration:.6});
  L.popup({offset:[0,-10]}).setLatLng(s.ll).setContent(`<b>${esc(s.nama)}</b><br>Kec. ${esc(s.kec)}<br>${fmt(jarak)} (garis lurus) dari ${esc(ref.Singkatan)}`).openOn(map);
  if(fromMap&&window.innerWidth<=820)$('#info').scrollIntoView({behavior:'smooth',block:'nearest'});
}

// ---- Fitur seru ----
let tt;function toast(t){const e=$('#toast');e.textContent=t;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,3800);}
$('#rand').onclick=()=>{if(!results.length)return;const s=results[Math.floor(Math.random()*results.length)];chooseShop(s,false);toast(`🎲 Hari ini ngopi di ${s.nama}! (${fmt(s.d)} garis lurus dari ${selCampus.Singkatan})`);};
function pick(sing){selC.value=sing;onCampus();}
$('#wgrid').innerHTML=CAMPUS.map(c=>`<button data-s="${esc(c.Singkatan)}"><b>${esc(c.Singkatan)}</b><span>☕ ${c.n[1500]} coffee shop</span></button>`).join('');
document.querySelectorAll('#wgrid button').forEach(b=>b.onclick=()=>{$('#welcome').hidden=true;pick(b.dataset.s);});
$('#wskip').onclick=()=>{$('#welcome').hidden=true;map.invalidateSize();};
const mx=Math.max(...CAMPUS.map(c=>c.n[1500]),1);
$('#board').innerHTML=ranked.map(c=>`<button class="bar ${c.rank===1?'g':''}" data-s="${esc(c.Singkatan)}"><span>${MEDAL[c.rank-1]||'#'+c.rank}</span><span>${esc(c.Singkatan)}</span><i style="width:${Math.max(c.n[1500]/mx*100,1)}%"></i><b>${c.n[1500]}</b></button>`).join('');
document.querySelectorAll('#board .bar').forEach(b=>b.onclick=()=>{pick(b.dataset.s);$('#map').scrollIntoView({behavior:'smooth'});});

// ---- Spatial insight (dihitung dari data) ----
(function(){
  const n=SHOPS.length,dep=SHOPS.filter(s=>s.kec==='Depok').length;
  const kDep=CAMPUS.filter(c=>c.kec==='Depok').map(c=>c.Singkatan);
  const w1k=SHOPS.filter(s=>s.dmin<=1000),w1kDep=w1k.filter(s=>s.kec==='Depok').length;
  const g=DATA.pot.features.map(f=>({...f.properties,ll:ll(f)}));
  const pg=g.find(p=>p.kec==='Godean'),pp=g.find(p=>p.kec==='Pakem');
  const pk=layers.kec.getLayers().find(l=>l.feature.properties.kec==='Pakem').getBounds();
  const rel=(pp.ll[0]-pk.getSouth())/(pk.getNorth()-pk.getSouth());
  const km=m=>(m/1000).toFixed(1).replace('.',',');
  const cards=[
   {h:'Konsentrasi di kawasan pendidikan Depok',t:`Kec. Depok memuat ${dep} dari ${n} coffee shop (${Math.round(dep/n*100)}%) dan ${kDep.length} dari 10 kampus (${kDep.join(', ')}). Dari ${w1k.length} coffee shop yang berada dalam 1.000 m dari kampus, ${w1kDep} berada di Depok.`},
   {h:'Potensi pengembangan: Godean',t:`Titik potensial di Kec. Godean berjarak ±${km(pg.dpt)} km (garis lurus) dari ${pg.npt}. Tidak ada coffee shop dalam radius 1 km darinya, dan coffee shop terdekat berjarak ±${km(pg.dcs)} km.`,ll:pg.ll},
   {h:`Potensi pengembangan: Pakem${rel<.5?' bagian selatan':''}`,t:`Titik potensial di Kec. Pakem${rel<.5?', pada bagian selatan kecamatan,':''} berjarak ±${km(pp.dpt)} km (garis lurus) dari ${pp.npt}. Tidak ada coffee shop dalam radius 1 km, dan yang terdekat berjarak ±${km(pp.dcs)} km.`,ll:pp.ll}];
  $('#insightCards').innerHTML=cards.map((c,i)=>`<div class="ic"><h3>${esc(c.h)}</h3>${esc(c.t)}${c.ll?`<br><button data-i="${i}">Lihat di peta</button>`:''}</div>`).join('');
  document.querySelectorAll('#insightCards button').forEach(b=>b.onclick=()=>{map.flyTo(cards[+b.dataset.i].ll,14);$('#map').scrollIntoView({behavior:'smooth'});});
  $('#insightNote').textContent='Ringkasan dihitung dari data yang dimuat. Jarak adalah jarak garis lurus. Titik potensial berasal dari file hasil analisis. Wilayah blank spot belum ditampilkan karena file blank spot tidak berisi area yang dapat dipetakan.';
})();
})();
