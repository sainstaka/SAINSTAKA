/* =========================================================
   SAINSTAKA · script.js
   Isi: katalog Google Sheets, banner peringatan, katalog + pop-up,
   dropdown navbar, pencarian cepat, aksesibilitas, chat koleksi
   ========================================================= */

/* ---------- KATALOG DARI GOOGLE SHEETS (APPS SCRIPT) ---------- */
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyUhrJlvPHb4T2cDniyjFQoq5U5wmbGrB_J8ywyzQ7Ag5Y-eqpdgtsTnRZzlKe_MfUT/exec';
let refreshCatalogData = () => {};
let showCatalogError = () => {};
let catalogReady = false;
let catalogFailed = false;
let BOOKS = [];

/* Banner peringatan (dari rancangan "Tampilan peringatan") */
const DAYS = [
  { m:4, d:23, t:'Hari Buku dan Hak Cipta Sedunia', img:'hari-buku',
    p:'Peringatan tahunan dari UNESCO untuk mendorong budaya membaca, penerbitan buku, dan perlindungan hak cipta karya tulis serta intelektual di seluruh dunia.' },
  { m:9, d:14, t:'Hari Kunjung Perpustakaan', img:'hari-kunjung-perpustakaan',
    p:'Momentum tahunan di Indonesia untuk mengajak masyarakat gemar berkunjung dan memanfaatkan fasilitas serta layanan informasi di perpustakaan.' },
  { m:9, d:8, t:'Hari Aksara Internasional', img:'hari-aksara',
    p:'Hari peringatan dari UNESCO yang menyoroti pentingnya literasi bagi individu, komunitas, dan masyarakat sebagai fondasi pembelajaran berkelanjutan.' },
  { m:5, d:18, t:'Hari Arsip Nasional', img:'hari-arsip',
    p:'Peringatan untuk menghargai pengelolaan dan pelestarian arsip sebagai memori kolektif bangsa serta bukti pertanggungjawaban informasi.' }
];

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim();
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const bookGroupLabel = b => b.sem ? `Semester ${b.sem}` : b.subj || b.mk || 'Koleksi';
const bookCoverSrc = b => {
  if (b.img){
    return /^https?:\/\//i.test(b.img) || /^(?:\/|assets\/)/i.test(b.img) ? b.img : `assets/sampul/${b.img}`;
  }
  const coverNumber = Number(b.sheetId) || b.id;
  if (coverNumber > 0){
    return `assets/sampul/b${String(coverNumber).padStart(2,'0')}.jpg`;
  }
  return '';
};

function mapSheetBook(row, index){
  const values = new Map(Object.keys(row).map(key => [key.toLowerCase().replace(/[^a-z0-9]/g,''), row[key]]));
  const get = (...keys) => {
    for (const key of keys){
      const value = values.get(key.toLowerCase().replace(/[^a-z0-9]/g,''));
      const text = String(value ?? '').trim();
      if (text && text !== '-') return text;
    }
    return '';
  };
  const semValue = get('sem','semester');
  const semMatch = String(semValue).match(/\d+/);
  const title = get('t','judul','title','judul buku');
  if (!title) throw new Error(`Baris ${index + 2} tidak memiliki judul buku.`);
  const category = get('kategori','subj','subjek');
  const sheetId = get('id','no');
  const coverNumber = /^\d+$/.test(sheetId) && Number(sheetId) > 0
    ? Number(sheetId)
    : index + 1;
  const coverId = coverNumber > 0
    ? `b${String(coverNumber).padStart(2,'0')}.jpg`
    : '';
  const book = {
    id: index + 1,
    sheetId,
    sem: semMatch ? Number(semMatch[0]) : 0,
    mk: get('mk','mata_kuliah') || category,
    t: title,
    au: get('au','penulis','author','penulis/pengarang'),
    ed: get('ed','edisi'),
    pub: get('pub','penerbit','tahun'),
    fis: get('fis','deskripsi fisik'),
    jenis: get('jenis','jenis isi'),
    isbn: get('isbn'),
    subj: category || get('mata_kuliah','mk'),
    abs: get('abs','abstrak'),
    lang: get('lang','bahasa'),
    url: get('url','link','link e-book','link buku'),
    src: get('src','sumber'),
    img: get('cover_url','img','sampul') || coverId,
    status: get('status')
  };
  book.hay = norm([book.t, book.au, book.subj, book.mk, book.status].join(' '));
  return book;
}

async function loadBooksFromSheet(){
  try{
    const response = await fetch(APPS_SCRIPT_URL);
    if (!response.ok) throw new Error(`Apps Script merespons HTTP ${response.status}.`);
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error('Respons Apps Script bukan daftar buku.');
    BOOKS = rows.map(mapSheetBook);
    BOOKS.forEach((b,i) => {
      b.id = i + 1;
      if (b.img && b.img.includes('drive.google.com')) {
        const driveId = b.img.match(/\/d\/([a-zA-Z0-9_-]+)/) || b.img.match(/id=([a-zA-Z0-9_-]+)/);
        if (driveId) b.img = `https://lh3.googleusercontent.com/d/${driveId[1]}`;
      }
      b.hay = norm([b.t,b.au,b.subj,b.mk,b.status].join(' '));
    });
    catalogReady = true;
    catalogFailed = false;

    const availableSems = [...new Set(BOOKS.map(b => b.sem).filter(Boolean))].sort((a,b) => a-b);
    const hashSemester = location.hash.match(/^#semester-(\d)$/);
    if (hashSemester && availableSems.includes(Number(hashSemester[1]))) sem = hashSemester[1];
    else if (sem !== 'all' && !availableSems.includes(Number(sem))) sem = 'all';
    refreshCatalogData(availableSems);
    if ($('#statJudul')){
      $('#statJudul').textContent = BOOKS.length;
      $('#statLink').textContent = BOOKS.filter(b => b.url).length;
      const semesterText = $('#statSemesterText');
      if (semesterText){
        semesterText.textContent = availableSems.length
          ? availableSems.length === 1
            ? `Semester ${availableSems[0]}`
            : `Semester ${availableSems[0]} sampai ${availableSems[availableSems.length - 1]}`
          : 'Semester belum diisi';
      }
    }
    const welcomeText = $('.welcome .slide-body p');
    if (welcomeText) welcomeText.textContent =
      'Jelajahi koleksi buku digital yang mendukung kebutuhan akademik mahasiswa Ilmu Perpustakaan dan Informasi Islam. Temukan berbagai referensi pembelajaran dari Semester 1 hingga Semester 7 dalam satu platform yang mudah diakses, lengkap dengan informasi bibliografi.';
  }catch(error){
    console.error('Gagal mengambil data buku dari Apps Script:', error);
    catalogReady = true;
    catalogFailed = true;
    if ($('#statJudul')){
      $('#statJudul').textContent = '–';
      $('#statLink').textContent = '–';
      if ($('#statSemesterText')) $('#statSemesterText').textContent = 'Data koleksi gagal dimuat dari spreadsheet';
    }
    if (onKoleksi) showCatalogError();
  }
}

/* ===================== BANNER ===================== */
const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
function nextDate(m, d){
  const now = new Date(); now.setHours(0,0,0,0);
  let x = new Date(now.getFullYear(), m-1, d);
  if (x < now) x = new Date(now.getFullYear()+1, m-1, d);
  return { date:x, left:Math.round((x-now)/864e5) };
}
const sisa = n => n === 0 ? 'Hari ini' : n === 1 ? 'Besok' : n + ' hari lagi';

const slidesData = [
  { welcome:true },
  ...DAYS.map(x => ({ ...x, ...nextDate(x.m, x.d) })).sort((a,b) => a.left - b.left)
];
let cur = 0, timer = null, paused = reduceMotion;

function buildSlides(){
    $('#slides').innerHTML = slidesData.map((s,i) => {
    const label = `aria-roledescription="slide" aria-label="${i+1} dari ${slidesData.length}"`;
    if (s.welcome) return `
      <article class="slide on welcome" ${label}>
        <div class="slide-body">
          <span class="slide-date">Perpustakaan digital internal IPII</span>
          <h1>Temukan Referensi, Perluas Wawasan, Raih Pengetahuan</h1>
          <p>Jelajahi koleksi buku digital yang mendukung kebutuhan akademik mahasiswa Ilmu Perpustakaan dan Informasi Islam. Temukan berbagai referensi pembelajaran dari Semester 1 hingga Semester 7 dalam satu platform yang mudah diakses, lengkap dengan informasi bibliografi.</p>
          <a class="slide-cta" href="koleksi.html">Telusuri koleksi</a>
        </div>
        <img class="welcome-mascot" src="assets/maskot/sitaka-clean.gif" onerror="this.onerror=null;this.src='assets/maskot/SITAKA.gif'" alt="Sitaka, maskot SAINSTAKA yang membawa buku" width="640" height="360">
      </article>`;
    return `
      <article class="slide" ${label} aria-hidden="true">
        <img src="assets/banner/${s.img}.jpg" alt="" width="700" height="460" ${i===1?'fetchpriority="high"':'loading="lazy"'}>
        <div class="slide-body">
          <span class="slide-date">${s.d} ${BULAN[s.m-1]} <em>${sisa(s.left)}</em></span>
          <h2>${esc(s.t)}</h2>
          <p>${esc(s.p)}</p>
        </div>
      </article>`;
  }).join('');
  $('#dots').innerHTML = slidesData.map((s,i) =>
    `<button type="button" aria-label="${s.welcome ? 'Sambutan' : esc(s.t)}" aria-current="${i===0}"></button>`).join('');
}
function go(n){
  const sl = $$('.slide'), dots = $$('#dots button');
  cur = (n + sl.length) % sl.length;
  sl.forEach((s,i) => { s.classList.toggle('on', i===cur); s.setAttribute('aria-hidden', i!==cur); s.querySelectorAll('a').forEach(a => a.tabIndex = i===cur ? 0 : -1); });
  dots.forEach((d,i) => d.setAttribute('aria-current', i===cur));
}
function play(){ clearInterval(timer); if (!paused) timer = setInterval(() => go(cur+1), 7000); }
function setPaused(v){
  paused = v; const b = $('#pauseSlide');
  b.textContent = v ? 'Putar' : 'Jeda'; b.setAttribute('aria-pressed', v); play();
}
if ($('#slides')) {
buildSlides(); go(0);
$('#prevSlide').onclick = () => { go(cur-1); play(); };
$('#nextSlide').onclick = () => { go(cur+1); play(); };
$('#dots').onclick = e => { const i = [...$('#dots').children].indexOf(e.target.closest('button')); if (i > -1){ go(i); play(); } };
$('#pauseSlide').onclick = () => setPaused(!paused);
$('.slider').addEventListener('mouseenter', () => clearInterval(timer));
$('.slider').addEventListener('mouseleave', play);
$('.slider').addEventListener('focusin', () => clearInterval(timer));
$('.slider').addEventListener('focusout', play);
setPaused(paused);
}

/* ===================== KATALOG ===================== */
const PER = 8;
let q = '', sem = 'all', sort = 'default', page = 1;

let sems = [...new Set(BOOKS.map(b => b.sem))].sort((a,b) => a-b);
const onKoleksi = !!$('#bookGrid');
if (onKoleksi) {
const hs = location.hash.match(/^#semester-(\d)$/);
if (hs && sems.includes(+hs[1])) sem = hs[1];
function updateSemesterChips(){
  $('#semChips').innerHTML =
    `<button type="button" data-sem="all" aria-pressed="${sem==='all'}">Semua</button>` +
    sems.map(s => `<button type="button" data-sem="${s}" aria-pressed="${sem==s}">Semester ${s}</button>`).join('');
}
updateSemesterChips();

function filtered(){
  const words = norm(q).split(/\s+/).filter(Boolean);
  let l = BOOKS.filter(b => (sem==='all' || b.sem==sem) && words.every(w => b.hay.includes(w)));
  if (sort==='az') l = [...l].sort((a,b) => a.t.localeCompare(b.t,'id'));
  if (sort==='za') l = [...l].sort((a,b) => b.t.localeCompare(a.t,'id'));
  if (sort==='link') l = [...l].sort((a,b) => (!!b.url) - (!!a.url) || a.id - b.id);
  return l;
}
function cardHTML(b){
  const cover = bookCoverSrc(b);
  return `<button type="button" class="card" data-id="${b.id}" aria-label="${esc(b.t)}, ${esc(b.au)}. Lihat detail"${cover ? '' : ' style="grid-template-columns:minmax(0,1fr)"'}>
    ${cover ? `<img src="${esc(cover)}" alt="" width="96" height="136" loading="lazy" onerror="this.onerror=null;if(/\\.jpg$/i.test(this.src))this.src=this.src.replace(/\\.jpg$/i,'.png');else if(/\\.png$/i.test(this.src))this.src=this.src.replace(/\\.png$/i,'.jpg');">` : ''}
    <span>
      <span class="card-sem">${esc(bookGroupLabel(b))}</span>
      <span class="card-mk">${esc(b.mk || b.subj)}</span>
      <h3>${esc(b.t)}</h3>
      <span class="card-au">${esc(b.au || 'Pengarang tidak tercantum')}</span>
      ${b.status ? `<span class="card-on">${esc(b.status)}</span>` : ''}
      ${b.url ? '<span class="card-on">Bisa dibaca daring</span>' : ''}
    </span>
  </button>`;
}
function render(){
  if (catalogFailed){
    showCatalogError();
    return;
  }
  if (!catalogReady){
    $('#catalogResult').textContent = 'Memuat data koleksi dari Google Sheets…';
    $('#bookGrid').innerHTML = '<div class="empty"><b>Memuat koleksi buku…</b></div>';
    $('#pager').innerHTML = '';
    return;
  }
  const l = filtered(), pages = Math.max(1, Math.ceil(l.length/PER));
  page = Math.min(page, pages);
  const part = l.slice((page-1)*PER, page*PER);
  const where = sem==='all' ? (sems.length ? 'semua semester' : 'semua kategori') : 'Semester ' + sem;
  $('#catalogResult').textContent = l.length
    ? `${l.length} buku di ${where}${q ? ` untuk "${q}"` : ''} · halaman ${page} dari ${pages}`
    : '';
  $('#bookGrid').innerHTML = part.length ? part.map(cardHTML).join('') :
    `<div class="empty"><b>Belum ada buku yang cocok dengan "${esc(q)}" di ${where}.</b>
      Coba kata kunci yang lebih umum, atau cari di semua semester.
      <br><button type="button" id="clearFilter">Hapus pencarian dan filter</button></div>`;
  let h = '';
  if (pages > 1){
    const pg = (n, label, dis, preview) => {
      const pv = preview ? `<div class="pv" role="tooltip"><b>Halaman ${n}</b>${l.slice((n-1)*PER,n*PER).map(x=>`<div>${esc(x.t)}</div>`).join('')}</div>` : '';
      return `<div class="pg"><button type="button" data-p="${n}" ${dis?'disabled':''} ${n===page&&preview?'aria-current="page"':''} aria-label="${preview?'Halaman '+n:label}">${preview?n:label}</button>${pv}</div>`;
    };
    h += pg(Math.max(1,page-1), 'Halaman sebelumnya', page===1, false).replace('>Halaman sebelumnya<','>‹<');
    for (let n=1; n<=pages; n++) h += pg(n, n, false, true);
    h += pg(Math.min(pages,page+1), 'Halaman berikutnya', page===pages, false).replace('>Halaman berikutnya<','>›<');
  }
  $('#pager').innerHTML = h;
}
refreshCatalogData = availableSems => {
  sems = availableSems;
  updateSemesterChips();
  render();
};
showCatalogError = () => {
  $('#catalogResult').textContent = 'Koleksi gagal dimuat dari Google Sheets.';
  $('#bookGrid').innerHTML = '<div class="empty"><b>Data koleksi tidak dapat dimuat.</b> Periksa koneksi internet dan akses publik spreadsheet, lalu muat ulang halaman.</div>';
  $('#pager').innerHTML = '';
};
}
let tSearch;
if (onKoleksi) {
$('#catalogSearch').oninput = e => { clearTimeout(tSearch); tSearch = setTimeout(() => { q = e.target.value.trim(); page = 1; render(); }, 120); };
$('#sortBooks').onchange = e => { sort = e.target.value; page = 1; render(); };
$('#semChips').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  sem = b.dataset.sem; page = 1;
  $$('#semChips button').forEach(x => x.setAttribute('aria-pressed', x===b));
  render();
};
$('#pager').onclick = e => {
  const b = e.target.closest('button[data-p]');
  if (b && !b.disabled){ page = +b.dataset.p; render(); $('#katalog-h').scrollIntoView({behavior: reduceMotion?'auto':'smooth'}); }
};
$('#bookGrid').onclick = e => {
  if (e.target.id === 'clearFilter'){
    q=''; sem='all'; page=1; $('#catalogSearch').value='';
    $$('#semChips button').forEach(x => x.setAttribute('aria-pressed', x.dataset.sem==='all')); render(); return;
  }
  const c = e.target.closest('.card'); if (c) openDetail(+c.dataset.id);
};
}

/* ===================== POP-UP DETAIL BUKU ===================== */
function hostLabel(u){
  try{
    const h = new URL(u).hostname.replace(/^www\./,'');
    if (h.includes('ipusnas')) return 'Baca di iPusnas';
    if (h.includes('bintangpusnas')) return 'Baca di Bintang Pusnas';
    if (h.includes('drive.google')) return 'Buka di Google Drive';
    if (h.includes('share.google')) return 'Buka tautan buku';
    if (h.includes('elibrary.uinsgd')) return 'Buka di e-Library UIN Bandung';
    return 'Buka di ' + h;
  }catch(e){ return 'Buka tautan buku'; }
}
function openDetail(id){
  const b = BOOKS.find(x => x.id === id), d = $('#detail');
  const rows = [['Judul',b.t],['Pengarang',b.au],['Edisi',b.ed],['Penerbitan',b.pub],['Deskripsi fisik',b.fis],
    ['Jenis isi',b.jenis],['ISBN',b.isbn],['Subjek',b.subj],['Bahasa',b.lang],['Status',b.status]]
    .filter(r => r[1] && r[1] !== '-');
  const one = 'https://onesearch.id/Search/Results?lookfor=' + encodeURIComponent(b.t) + '&type=AllFields';
  const longAbs = (b.abs || '').length > 420;
  const cover = bookCoverSrc(b);
  d.innerHTML = `
  <div class="det">
    <div class="det-side">
      ${cover ? `<img src="${esc(cover)}" alt="Sampul buku ${esc(b.t)}" width="200" height="285" onerror="this.onerror=null;if(/\\.jpg$/i.test(this.src))this.src=this.src.replace(/\\.jpg$/i,'.png');else if(/\\.png$/i.test(this.src))this.src=this.src.replace(/\\.png$/i,'.jpg');">` : ''}
      <p class="det-sem"><b>${esc(bookGroupLabel(b))}</b>${esc(b.mk)}</p>
      <div class="det-act">
        ${b.url
          ? `<a class="btn btn-cream" href="${esc(b.url)}" target="_blank" rel="noopener noreferrer">${hostLabel(b.url)}</a>
             ${b.src ? `<p class="det-src">Sumber: ${esc(b.src)}</p>` : ''}`
          : `<p class="det-none">Belum ada tautan baca daring untuk buku ini.</p>`}
        <a class="btn btn-line" href="${one}" target="_blank" rel="noopener noreferrer">Cari di OneSearch</a>
      </div>
    </div>
    <div class="det-main">
      <div class="det-top">
        <div>
          <h2 id="dTitle">${esc(b.t)}</h2>
          ${b.au ? `<p class="det-au">oleh <b>${esc(b.au)}</b></p>` : ''}
        </div>
        <button type="button" class="x" data-close-dialog aria-label="Tutup detail buku">×</button>
      </div>
      ${b.abs ? `<section class="abs" aria-labelledby="absH">
        <h3 id="absH">Abstrak ${'speechSynthesis' in window ? '<button type="button" class="listen" id="listenAbs">Dengarkan</button>' : ''}</h3>
        <p id="absText" class="${longAbs?'clamp':''}">${esc(b.abs)}</p>
        ${longAbs ? '<button type="button" class="more" id="moreAbs" aria-expanded="false" aria-controls="absText">Tampilkan selengkapnya</button>' : ''}
      </section>` : ''}
      <dl class="meta">${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>
    </div>
  </div>`;
  d.showModal();
  d.querySelector('[data-close-dialog]').focus();
  const more = $('#moreAbs');
  if (more) more.onclick = () => {
    const open = $('#absText').classList.toggle('clamp') === false;
    more.textContent = open ? 'Tampilkan lebih sedikit' : 'Tampilkan selengkapnya';
    more.setAttribute('aria-expanded', open);
  };
  const li = $('#listenAbs');
  if (li) li.onclick = () => speak(b.abs, li);
}
$('#detail').addEventListener('click', e => {
  if (e.target.id === 'detail' || e.target.closest('[data-close-dialog]')) $('#detail').close();
});
$('#detail').addEventListener('close', stopSpeak);

/* ===================== DROPDOWN NAVBAR ===================== */
function closeSubs(except){
  $$('.dd').forEach(b => { if (b !== except){ b.setAttribute('aria-expanded','false'); $('#'+b.getAttribute('aria-controls')).classList.remove('open'); } });
}
$$('.dd').forEach(b => {
  b.onclick = e => {
    e.stopPropagation();
    const s = $('#'+b.getAttribute('aria-controls')), open = !s.classList.contains('open');
    closeSubs(b); s.classList.toggle('open', open); b.setAttribute('aria-expanded', open);
  };
  b.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown'){ e.preventDefault(); if (b.getAttribute('aria-expanded')!=='true') b.click(); $('#'+b.getAttribute('aria-controls')).querySelector('a').focus(); }
  });
});
$$('.sub').forEach(s => {
  s.addEventListener('keydown', e => {
    const links = [...s.querySelectorAll('a')], i = links.indexOf(document.activeElement);
    if (e.key === 'ArrowDown'){ e.preventDefault(); links[(i+1)%links.length].focus(); }
    if (e.key === 'ArrowUp'){ e.preventDefault(); links[(i-1+links.length)%links.length].focus(); }
    if (e.key === 'Escape'){ const b = $(`[aria-controls="${s.id}"]`); closeSubs(); b.focus(); }
  });
  s.addEventListener('click', e => { if (e.target.closest('a')) closeSubs(); });
});
document.addEventListener('click', e => { if (!e.target.closest('.has-sub')) closeSubs(); });
document.addEventListener('focusin', e => { if (!e.target.closest('.has-sub')) closeSubs(); });

/* ===================== PENCARIAN CEPAT (Ctrl+K) ===================== */
const PAGES = [['Beranda','index.html'],['Koleksi buku ajar','koleksi.html'],['Layanan','layanan.html'],['Profil & latar belakang','profil.html'],
  ['Visi & misi','profil.html#visi-misi'],['Filosofi logo','profil.html#filosofi'],['Tim pengelola','tim.html']];
let items = [], sel = 0;
function palRender(){
  const t = norm($('#palInput').value.trim()), w = t.split(/\s+/).filter(Boolean);
  items = [
    ...PAGES.filter(p => norm(p[0]).includes(t)).map(p => ({ l:p[0], h:'Halaman', go:() => { location.href = p[1]; } })),
    ...BOOKS.filter(b => w.every(x => b.hay.includes(x))).map(b => ({ l:b.t, h:bookGroupLabel(b), go:() => openDetail(b.id) }))
  ].slice(0, 9);
  sel = Math.min(sel, Math.max(0, items.length-1));
  $('#palList').innerHTML = items.length
    ? items.map((x,i) => `<li role="option" id="po${i}" data-i="${i}" aria-selected="${i===sel}"><span>${esc(x.l)}</span><small>${x.h}</small></li>`).join('')
    : `<li class="none">Tidak ada buku atau halaman yang cocok. Coba kata lain, misalnya nama mata kuliah.</li>`;
  $('#palInput').setAttribute('aria-activedescendant', items.length ? 'po'+sel : '');
  const on = $('#po'+sel); if (on) on.scrollIntoView({block:'nearest'});
}
function palOpen(){ const p = $('#pal'); if (!p.open) p.showModal(); $('#palInput').value=''; sel=0; palRender(); $('#palInput').focus(); }
function palGo(i){ const x = items[i]; if (!x) return; $('#pal').close(); x.go(); }
$$('[data-pal]').forEach(b => b.onclick = palOpen);
$('#palInput').oninput = () => { sel = 0; palRender(); };
$('#palInput').onkeydown = e => {
  if (e.key==='ArrowDown'){ sel = Math.min(items.length-1, sel+1); palRender(); e.preventDefault(); }
  if (e.key==='ArrowUp'){ sel = Math.max(0, sel-1); palRender(); e.preventDefault(); }
  if (e.key==='Enter'){ e.preventDefault(); palGo(sel); }
};
$('#palList').onclick = e => { const li = e.target.closest('li[data-i]'); if (li) palGo(+li.dataset.i); };
$('#pal').onclick = e => { if (e.target.id==='pal') e.target.close(); };
document.addEventListener('keydown', e => {
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='k'){ e.preventDefault(); palOpen(); }
  if (e.key==='Escape') closePanels();
});

/* ===================== AKSESIBILITAS ===================== */
const root = document.documentElement;
let A = { fs:100, theme:root.dataset.theme, hc:root.classList.contains('hc'), hl:root.classList.contains('hl') };
try{ A = { ...A, ...JSON.parse(localStorage.getItem('sainstaka-a11y')||'{}') }; }catch(e){}
function applyA(save=true){
  root.style.fontSize = A.fs + '%';
  root.dataset.theme = A.theme;
  root.classList.toggle('hc', !!A.hc);
  root.classList.toggle('hl', !!A.hl);
  $('#fsOut').textContent = A.fs + '%';
  $('#fMinus').disabled = A.fs <= 85; $('#fPlus').disabled = A.fs >= 150;
  $$('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themeSet===A.theme));
  $('#hcBtn').setAttribute('aria-pressed', !!A.hc);
  $('#hlBtn').setAttribute('aria-pressed', !!A.hl);
  if (save) try{ localStorage.setItem('sainstaka-a11y', JSON.stringify(A)); }catch(e){}
}
$('#fPlus').onclick = () => { A.fs = Math.min(150, A.fs+10); applyA(); };
$('#fMinus').onclick = () => { A.fs = Math.max(85, A.fs-10); applyA(); };
$$('[data-theme-set]').forEach(b => b.onclick = () => { A.theme = b.dataset.themeSet; applyA(); });
$('#hcBtn').onclick = () => { A.hc = !A.hc; applyA(); };
$('#hlBtn').onclick = () => { A.hl = !A.hl; applyA(); };
$('#resetA').onclick = () => {
  A = { fs:100, theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'gelap' : 'terang', hc:false, hl:false };
  stopSpeak(); applyA(); try{ localStorage.removeItem('sainstaka-a11y'); }catch(e){}
};
applyA(false);

/* Pembaca teks (Text to Speech) memakai Web Speech API bawaan browser */
const synth = window.speechSynthesis;
let speakingBtn = null;
function pickVoice(){ const v = synth.getVoices(); return v.find(x => /^id/i.test(x.lang)) || v.find(x => /^ms/i.test(x.lang)) || null; }
function stopSpeak(){
  if (synth) synth.cancel();
  if (speakingBtn){ speakingBtn.setAttribute('aria-pressed','false'); if (speakingBtn.id==='listenAbs') speakingBtn.textContent='Dengarkan'; }
  if (speakingBtn && speakingBtn.id==='ttsBtn') $('#ttsLabel').textContent = 'Bacakan teks';
  speakingBtn = null;
}
function speak(text, btn){
  if (!synth) return;
  if (speakingBtn === btn){ stopSpeak(); return; }
  stopSpeak();
  const parts = text.replace(/\s+/g,' ').match(/[^.!?]+[.!?]*/g) || [text];
  const voice = pickVoice();
  parts.forEach((p,i) => {
    const u = new SpeechSynthesisUtterance(p.trim());
    u.lang = 'id-ID'; if (voice) u.voice = voice; u.rate = 1;
    if (i === parts.length-1) u.onend = () => { if (speakingBtn===btn) stopSpeak(); };
    synth.speak(u);
  });
  speakingBtn = btn; btn.setAttribute('aria-pressed','true');
  if (btn.id==='listenAbs') btn.textContent = 'Berhenti';
  if (btn.id==='ttsBtn') $('#ttsLabel').textContent = 'Hentikan bacaan';
}
function visibleSectionText(){
  if ($('#detail').open) return $('#detail').innerText;
  const secs = $$('main > section'), mid = innerHeight/2;
  const s = secs.find(x => { const r = x.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; }) || secs[0];
  if (s.id === 'beranda') return $('.slide.on').innerText;
  return s.innerText;
}
if (!synth){
  $('#ttsBtn').disabled = true;
  $('#ttsHint').textContent = 'Browser ini belum mendukung pembaca teks. Coba Chrome atau Edge versi terbaru.';
} else {
  synth.onvoiceschanged = () => {};
  $('#ttsBtn').onclick = () => {
    const chosen = String(getSelection()).trim();
    speak(chosen || visibleSectionText(), $('#ttsBtn'));
  };
}

/* ===================== PANEL KIRI ===================== */
function closePanels(){
  $$('.panel').forEach(p => p.hidden = true);
  $$('.side button').forEach(b => b.setAttribute('aria-expanded','false'));
}
function togglePanel(id, btn){
  const p = $(id), open = p.hidden;
  closePanels();
  if (open){ p.hidden = false; btn.setAttribute('aria-expanded','true'); (p.querySelector('input') || p.querySelector('button:not(.x)')).focus(); }
}
$('#a11yBtn').onclick = e => togglePanel('#a11y', e.currentTarget);
$('#chatBtn').onclick = e => togglePanel('#chatp', e.currentTarget);
$$('[data-close]').forEach(b => b.onclick = () => { const p = b.closest('.panel'); closePanels(); $(`[aria-controls="${p.id}"]`).focus(); });

/* ===================== CHAT KOLEKSI ===================== */
/* Asisten sederhana: mencocokkan pesan dengan judul, mata kuliah, subjek, dan pengarang */
const STOP = new Set('ada buku apa yang untuk saya mau cari carikan tentang dong ya kak min tolong minta di ke dari dan atau the of buat matkul mata kuliah referensi rujukan'.split(' '));
function addMsg(html, cls){
  const p = document.createElement('p'); p.className = cls; p.innerHTML = html;
  $('#msgs').append(p); $('#msgs').scrollTop = 1e6; return p;
}
function reply(text){
  const t = norm(text);
  if (/^(halo|hai|hi|assalam|selamat)/.test(t) && t.length < 30)
    return 'Halo juga! Sebutkan mata kuliah atau topiknya, misalnya "katalogisasi" atau "semester 4".';
  const sm = t.match(/semester\s*(\d)/);
  if (sm){
    const l = BOOKS.filter(b => b.sem == sm[1]);
    if (!l.length) return `Belum ada buku untuk Semester ${sm[1]} di katalog.`;
    return `Semester ${sm[1]} punya ${l.length} buku ajar. Beberapa di antaranya:` + hits(l.slice(0,4)) +
      `<button type="button" class="hit" data-sem-go="${sm[1]}">Lihat semua buku Semester ${sm[1]} di koleksi</button>`;
  }
  const words = t.split(/[^a-z0-9]+/).filter(w => w.length > 2 && !STOP.has(w));
  if (!words.length) return 'Coba tulis kata kuncinya, misalnya nama mata kuliah, judul, atau topik.';
  const scored = BOOKS.map(b => ({ b, s: words.reduce((n,w) => n + (norm(b.mk).includes(w)?3:0) + (norm(b.t).includes(w)?2:0) + (norm(b.subj).includes(w)?1:0) + (norm(b.au).includes(w)?1:0), 0) }))
    .filter(x => x.s > 0).sort((a,b) => b.s - a.s).slice(0,3).map(x => x.b);
  if (!scored.length)
    return `Belum ada buku tentang "${esc(text)}" di koleksi SAINSTAKA. Coba cari di <a href="https://onesearch.id/Search/Results?lookfor=${encodeURIComponent(text)}" target="_blank" rel="noopener noreferrer">Indonesia OneSearch</a>.`;
  return `Ketemu ${scored.length} buku yang paling dekat:` + hits(scored);
}
const hits = l => l.map(b => `<button type="button" class="hit" data-open="${b.id}">${esc(b.t)} · ${esc(bookGroupLabel(b))}</button>`).join('');
$('#chatForm').onsubmit = e => {
  e.preventDefault();
  const v = $('#chatIn').value.trim(); if (!v) return;
  addMsg(esc(v), 'me'); $('#chatIn').value = '';
  setTimeout(() => addMsg(reply(v), 'bot'), 250);
};
$('#msgs').onclick = e => {
  const o = e.target.closest('[data-open]'); if (o) openDetail(+o.dataset.open);
  const s = e.target.closest('[data-sem-go]');
  if (s){
    closePanels();
    if (onKoleksi){ $(`#semChips [data-sem="${s.dataset.semGo}"]`).click(); $('#katalog-h').scrollIntoView(); }
    else location.href = 'koleksi.html#semester-' + s.dataset.semGo;
  }
};

if (onKoleksi) render();
loadBooksFromSheet();

/* ===================== PENGUNJUNG (REALTIME, FIREBASE) =====================
   Pengunjung = browser unik. Kunjungan = maksimal 1 per browser per hari.
   Online = tab yang sedang membuka SAINSTAKA. */
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAm1Dx8368VbE1IkMzhF8gF34IuSTGF1A4',
  databaseURL: 'https://sainstaka-ce91e-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'sainstaka-ce91e'
};

async function hitungPengunjung(){
  const n = $('#statVisit'), note = $('#statVisitNote'), unit = $('#statVisitUnit');
  const off = msg => { if (!n) return; n.textContent = '–'; unit.textContent = ''; note.textContent = msg; };
  if (FIREBASE_CONFIG.databaseURL.startsWith('ISI_')) return off('Statistik pengunjung belum diatur.');
  const timer = setTimeout(() => off('Data pengunjung belum bisa dimuat.'), 10000);
  const gagal = e => { console.warn('Statistik:', e); clearTimeout(timer); off('Data pengunjung belum bisa dimuat.'); };
  try{
    const base = 'https://www.gstatic.com/firebasejs/10.12.0/';
    const { initializeApp } = await import(base + 'firebase-app.js');
    const { getDatabase, ref, set, push, remove, onValue, onDisconnect, increment } = await import(base + 'firebase-database.js');
    const db = getDatabase(initializeApp(FIREBASE_CONFIG));
    const tambah = path => set(ref(db, path), increment(1));

    // catat pengunjung baru dan kunjungan harian
    try{
      const today = new Date().toLocaleDateString('en-CA');
      const last = localStorage.getItem('sainstaka-kunjungan');
      if (last !== today){
        localStorage.setItem('sainstaka-kunjungan', today);
        if (!last) tambah('statistik/pengunjung').catch(console.warn);
        tambah('statistik/kunjungan').catch(console.warn);
      }
    }catch(e){ /* penyimpanan browser diblokir: tidak dihitung */ }

    // catat status online; terhapus otomatis saat tab ditutup
    const saya = push(ref(db, 'online'));
    onValue(ref(db, '.info/connected'), s => {
      if (s.val()) onDisconnect(saya).remove().then(() => set(saya, true)).catch(console.warn);
    });

    if (!n) return clearTimeout(timer);
    let total = {}, online = 0, siap = false;
    const tampil = () => {
      if (!siap) return;
      clearTimeout(timer);
      n.textContent = (total.pengunjung || 0).toLocaleString('id-ID');
      unit.textContent = 'orang';
      note.textContent = `${online.toLocaleString('id-ID')} sedang online · ${(total.kunjungan || 0).toLocaleString('id-ID')} kunjungan`;
    };
    onValue(ref(db, 'statistik'), s => { total = s.val() || {}; siap = true; tampil(); }, gagal);
    onValue(ref(db, 'online'), s => { online = s.size; tampil(); }, gagal);
  }catch(e){ gagal(e); }
}
hitungPengunjung();

const apiURL = "https://script.google.com/macros/s/AKfycbw7Y00ue1ljnk_X-OE8-6i3PYDYIBjsEvMeGTQmpa8hEkaPrXu7aNTlq8Pt56Z9Yx14/exec";

fetch(apiURL)
  .then(response => response.json())
  .then(data => {
    console.log(data); // Cek data di Console browser
    data.forEach(buku => {
      // Sesuaikan dengan struktur HTML web kamu
      console.log(buku["Judul Buku"], "-", buku["Penulis/Pengarang"]);
    });
  })
  .catch(error => console.error("Gagal mengambil data:", error));
