(function(){
"use strict";

var DATA = window.BOOK_DATA;
var CH = DATA.chapters; // array of 15

/* ---------------------------------------------------------
   Build flattened navigation stops
   --------------------------------------------------------- */
var STOPS = [];
STOPS.push({type:'kirish', key:'kirish', label:'Kirish'});
CH.forEach(function(c){
  STOPS.push({type:'chapter', key:'ch'+c.num, chapterNum:c.num, label: c.num+'-bob'});
  c.subsections.forEach(function(s){
    STOPS.push({type:'sub', key:'sub'+s.num, chapterNum:c.num, subNum:s.num, label:s.num});
  });
  STOPS.push({type:'chapterEnd', key:'chend'+c.num, chapterNum:c.num, label:c.num+'-bob yakuni'});
});
STOPS.push({type:'umumiy', key:'umumiy', label:'Umumiy xulosalar'});
STOPS.push({type:'glossary', key:'glossary', label:'Glossariy'});
STOPS.push({type:'refs', key:'refs', label:'Adabiyotlar roʻyxati'});

var stopIndexByKey = {};
STOPS.forEach(function(s,i){ stopIndexByKey[s.key] = i; });

function chapterByNum(n){ return CH.find(function(c){ return c.num === n; }); }
function subByNum(chapterNum, subNum){
  var c = chapterByNum(chapterNum);
  return c.subsections.find(function(s){ return s.num === subNum; });
}
function totalStopsInChapter(chapterNum){
  return STOPS.filter(function(s){ return s.chapterNum === chapterNum; }).length;
}

/* ---------------------------------------------------------
   Title casing helper (source text is ALL CAPS for chapter titles)
   --------------------------------------------------------- */
function titleCase(str){
  var smallWords = {'va':1,'yoki':1,'bilan':1,'uchun':1,'ham':1,'ni':1,'ning':1,'ga':1,'da':1,'dan':1,'boʻyicha':1,"bo'yicha":1};
  var words = str.toLowerCase().split(' ');
  return words.map(function(w, i){
    var bare = w.replace(/[^\wʻʼ'а-яё]/gi,'');
    if(i > 0 && smallWords[bare]) return w;
    return w.replace(/^([\(\/]*)([a-zа-яʻʼ'])/u, function(m, pre, ch){ return pre + ch.toUpperCase(); });
  }).join(' ').replace(/\bIttki\b/gi,'ITTKI');
}

/* ---------------------------------------------------------
   Progress persistence (localStorage)
   --------------------------------------------------------- */
var PROGRESS_KEY = 'im_edarslik_progress_v1';
var THEME_KEY = 'im_edarslik_theme';
var FONT_KEY = 'im_edarslik_font';
var LAST_KEY = 'im_edarslik_last';

function loadProgress(){
  try{
    var raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? JSON.parse(raw) : {};
  }catch(e){ return {}; }
}
function saveProgress(p){
  try{ localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); }catch(e){}
}
var progress = loadProgress();

function markVisited(key){
  if(!progress[key]){
    progress[key] = true;
    saveProgress(progress);
    updateProgressUI();
  }
}
function overallPercent(){
  var total = STOPS.length;
  var done = STOPS.filter(function(s){ return progress[s.key]; }).length;
  return total ? Math.round(done/total*100) : 0;
}
function chapterPercent(num){
  var stops = STOPS.filter(function(s){ return s.chapterNum === num; });
  var done = stops.filter(function(s){ return progress[s.key]; }).length;
  return stops.length ? done/stops.length : 0;
}

/* ---------------------------------------------------------
   THEME
   --------------------------------------------------------- */
function applyTheme(t){
  document.documentElement.setAttribute('data-theme', t);
  document.getElementById('themeLabel').textContent = t === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim';
  try{ localStorage.setItem(THEME_KEY, t); }catch(e){}
}
(function initTheme(){
  var saved = null;
  try{ saved = localStorage.getItem(THEME_KEY); }catch(e){}
  applyTheme(saved || 'light');
})();
document.getElementById('themeToggle').addEventListener('click', function(){
  var cur = document.documentElement.getAttribute('data-theme');
  applyTheme(cur === 'dark' ? 'light' : 'dark');
});

/* ---------------------------------------------------------
   FONT SIZE
   --------------------------------------------------------- */
function applyFont(scale){
  document.documentElement.style.setProperty('--reader-scale', scale);
  try{ localStorage.setItem(FONT_KEY, scale); }catch(e){}
}
(function initFont(){
  var saved = null;
  try{ saved = parseFloat(localStorage.getItem(FONT_KEY)); }catch(e){}
  applyFont(saved && !isNaN(saved) ? saved : 1);
})();
document.getElementById('fontUp').addEventListener('click', function(){
  var cur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--reader-scale')) || 1;
  applyFont(Math.min(1.35, +(cur+0.08).toFixed(2)));
});
document.getElementById('fontDown').addEventListener('click', function(){
  var cur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--reader-scale')) || 1;
  applyFont(Math.max(0.82, +(cur-0.08).toFixed(2)));
});

/* ---------------------------------------------------------
   COVER DIAL (signature visual: 15-chapter radial progress dial)
   --------------------------------------------------------- */
function polar(cx, cy, r, angleDeg){
  var rad = (angleDeg-90) * Math.PI/180;
  return [cx + r*Math.cos(rad), cy + r*Math.sin(rad)];
}
function arcPath(cx, cy, r, startAngle, endAngle){
  var s = polar(cx,cy,r,endAngle);
  var e = polar(cx,cy,r,startAngle);
  var largeArc = (endAngle-startAngle) > 180 ? 1 : 0;
  return "M"+s[0]+","+s[1]+" A"+r+","+r+" 0 "+largeArc+" 0 "+e[0]+","+e[1];
}
function renderDial(){
  var svg = document.getElementById('coverDial');
  var n = CH.length;
  var gap = 3.2;
  var seg = 360/n;
  var cx=180, cy=180, rOuter=168, rInner=140;
  var html = '';
  for(var i=0;i<n;i++){
    var c = CH[i];
    var start = i*seg + gap/2;
    var end = (i+1)*seg - gap/2;
    var pct = chapterPercent(c.num);
    html += '<path d="'+arcPath(cx,cy,rOuter,start,end)+'" stroke="var(--line)" stroke-width="13" fill="none" stroke-linecap="round" opacity="0.55"></path>';
    if(pct > 0){
      var partialEnd = start + (end-start)*pct;
      html += '<path d="'+arcPath(cx,cy,rOuter,start,partialEnd)+'" stroke="'+(pct>=1?'var(--teal)':'var(--amber)')+'" stroke-width="13" fill="none" stroke-linecap="round"></path>';
    }
  }
  svg.innerHTML = html;
  document.getElementById('dialProgressNum').textContent = overallPercent()+'%';
}
function updateProgressUI(){
  renderDial();
  renderTOC(); // refresh checkmarks
  var top = document.getElementById('progressFill');
  // top progress bar reflects current chapter reading position if on a sub, else overall
  top.style.width = overallPercent()+'%';
}

/* ---------------------------------------------------------
   TOC RENDERING
   --------------------------------------------------------- */
var openChapters = {};

function renderTOC(){
  var list = document.getElementById('tocList');
  var html = '';

  html += '<li><button class="toc-kirish" data-nav="kirish">📖 Kirish</button></li>';

  CH.forEach(function(c){
    var isOpen = !!openChapters[c.num];
    var pct = chapterPercent(c.num);
    var done = pct >= 0.999;
    html += '<li class="toc-chapter '+(isOpen?'open':'')+' '+(done?'done':'')+'" data-chapter="'+c.num+'">';
    html += '<button class="toc-chapter-head" data-toggle-chapter="'+c.num+'">';
    html += '<span class="chnum">'+c.num+'</span>';
    html += '<span class="chtitle">'+titleCase(c.title)+'</span>';
    html += '<span class="chevron">›</span>';
    html += '</button>';
    html += '<ul class="toc-subs">';
    c.subsections.forEach(function(s){
      html += '<li><button data-nav="sub" data-chapter="'+c.num+'" data-sub="'+s.num+'">'+s.num+'. '+titleCase(s.title)+'</button></li>';
    });
    html += '<li class="sub-extra"><button data-nav="chapterEnd" data-chapter="'+c.num+'">Xulosa · atamalar · savollar</button></li>';
    html += '</ul></li>';
  });

  html += '<li style="margin-top:8px; border-top:1px solid rgba(255,255,255,.08); padding-top:8px;">';
  html += '<button class="toc-end" data-nav="umumiy">🏁 Umumiy xulosalar</button></li>';
  html += '<li><button class="toc-end" data-nav="glossary">🔤 Glossariy</button></li>';
  html += '<li><button class="toc-end" data-nav="refs">📚 Adabiyotlar roʻyxati</button></li>';

  list.innerHTML = html;

  list.querySelectorAll('[data-toggle-chapter]').forEach(function(btn){
    btn.addEventListener('click', function(){
      var n = btn.getAttribute('data-toggle-chapter');
      openChapters[n] = !openChapters[n];
      renderTOC();
      highlightActiveTOC();
    });
  });
  list.querySelectorAll('[data-nav="kirish"]').forEach(function(b){ b.addEventListener('click', function(){ navigate('kirish'); closeMobileSidebar(); }); });
  list.querySelectorAll('[data-nav="umumiy"]').forEach(function(b){ b.addEventListener('click', function(){ navigate('umumiy'); closeMobileSidebar(); }); });
  list.querySelectorAll('[data-nav="glossary"]').forEach(function(b){ b.addEventListener('click', function(){ navigate('glossary'); closeMobileSidebar(); }); });
  list.querySelectorAll('[data-nav="refs"]').forEach(function(b){ b.addEventListener('click', function(){ navigate('refs'); closeMobileSidebar(); }); });
  list.querySelectorAll('[data-nav="sub"]').forEach(function(b){
    b.addEventListener('click', function(){
      navigate('sub', {chapterNum: parseInt(b.getAttribute('data-chapter')), subNum: b.getAttribute('data-sub')});
      closeMobileSidebar();
    });
  });
  list.querySelectorAll('[data-nav="chapterEnd"]').forEach(function(b){
    b.addEventListener('click', function(){
      navigate('chapterEnd', {chapterNum: parseInt(b.getAttribute('data-chapter'))});
      closeMobileSidebar();
    });
  });

  highlightActiveTOC();
}

function highlightActiveTOC(){
  document.querySelectorAll('.toc-kirish, .toc-end, .toc-subs button').forEach(function(el){ el.classList.remove('active'); });
  document.querySelectorAll('.toc-chapter-head').forEach(function(el){ el.parentElement.classList.remove('active'); });
  if(!currentStop) return;
  if(currentStop.type === 'kirish'){
    var el = document.querySelector('.toc-kirish'); if(el) el.classList.add('active');
  } else if(currentStop.type === 'umumiy'){
    var el2 = document.querySelector('[data-nav="umumiy"]'); if(el2) el2.classList.add('active');
  } else if(currentStop.type === 'glossary'){
    var el3 = document.querySelector('[data-nav="glossary"]'); if(el3) el3.classList.add('active');
  } else if(currentStop.type === 'refs'){
    var el4 = document.querySelector('[data-nav="refs"]'); if(el4) el4.classList.add('active');
  } else if(currentStop.chapterNum){
    var chLi = document.querySelector('.toc-chapter[data-chapter="'+currentStop.chapterNum+'"]');
    if(chLi){
      chLi.classList.add('active');
      if(currentStop.type === 'sub'){
        var btn = chLi.querySelector('[data-sub="'+currentStop.subNum+'"]');
        if(btn) btn.classList.add('active');
      } else if(currentStop.type === 'chapterEnd'){
        var btn2 = chLi.querySelector('[data-nav="chapterEnd"]');
        if(btn2) btn2.classList.add('active');
      }
    }
  }
}

/* ---------------------------------------------------------
   RENDERING CONTENT
   --------------------------------------------------------- */
var currentStop = null;

function paragraphsHTML(paras){
  return paras.map(function(p){ return '<p>'+escapeHTML(p)+'</p>'; }).join('');
}
function escapeHTML(s){
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function setBreadcrumb(parts){
  var bc = document.getElementById('breadcrumb');
  bc.innerHTML = parts.map(function(p,i){
    if(i === parts.length-1) return '<span style="color:var(--text); font-weight:600;">'+escapeHTML(p.label)+'</span>';
    return '<a data-bc="'+i+'">'+escapeHTML(p.label)+'</a><span>›</span>';
  }).join(' ');
  bc.querySelectorAll('[data-bc]').forEach(function(a){
    a.addEventListener('click', function(){
      var idx = parseInt(a.getAttribute('data-bc'));
      var target = parts[idx];
      if(target.nav) navigate(target.nav.type, target.nav.params);
    });
  });
}

function renderKirish(){
  setBreadcrumb([{label:'Kirish'}]);
  var html = '<span class="eyebrow-label">Muqaddima</span>';
  html += '<h1 class="h-chapter">Kirish</h1>';
  html += '<div class="prose">' + paragraphsHTML(DATA.kirish) + '</div>';
  document.getElementById('contentBody').innerHTML = html;
  markVisited('kirish');
}

function renderChapterLanding(c){
  setBreadcrumb([{label:c.num+'-bob'}]);
  var html = '<span class="eyebrow-label">'+c.num+'-bob</span>';
  html += '<h1 class="h-chapter">'+titleCase(c.title)+'</h1>';
  if(c.intro && c.intro.length){
    html += '<div class="prose lede-wrap"><p class="lede">'+escapeHTML(c.intro[0])+'</p></div>';
  }
  html += '<hr class="divider" style="margin:26px 0;">';
  html += '<span class="eyebrow-label">Mavzular</span>';
  html += '<div class="chapter-index-grid">';
  c.subsections.forEach(function(s){
    var visited = progress['sub'+s.num];
    html += '<button class="subs-card" data-go-sub="'+s.num+'"><span class="sc-num">'+s.num+(visited?' ✓':'')+'</span><span class="sc-title">'+titleCase(s.title)+'</span></button>';
  });
  html += '</div>';
  html += '<div class="section-tabs">';
  html += '<button class="section-tab" data-go-end="1">Xulosa, atamalar, savollar va adabiyotlar →</button>';
  html += '</div>';
  document.getElementById('contentBody').innerHTML = html;
  document.querySelectorAll('[data-go-sub]').forEach(function(b){
    b.addEventListener('click', function(){ navigate('sub', {chapterNum:c.num, subNum:b.getAttribute('data-go-sub')}); });
  });
  document.querySelectorAll('[data-go-end]').forEach(function(b){
    b.addEventListener('click', function(){ navigate('chapterEnd', {chapterNum:c.num}); });
  });
  markVisited('ch'+c.num);
}

function renderSub(c, s){
  setBreadcrumb([
    {label:c.num+'-bob', nav:{type:'chapter', params:{chapterNum:c.num}}},
    {label:s.num+' '+titleCase(s.title)}
  ]);
  var html = '<span class="eyebrow-label">'+c.num+'-bob · '+s.num+'</span>';
  html += '<h1 class="h-chapter" style="font-size:clamp(24px,3.4vw,32px);">'+titleCase(s.title)+'</h1>';
  html += '<div class="prose">'+paragraphsHTML(s.paragraphs)+'</div>';
  document.getElementById('contentBody').innerHTML = html;
  markVisited('sub'+s.num);
}

function renderChapterEnd(c){
  setBreadcrumb([
    {label:c.num+'-bob', nav:{type:'chapter', params:{chapterNum:c.num}}},
    {label:'Yakuniy qism'}
  ]);
  var html = '<span class="eyebrow-label">'+c.num+'-bob · Yakuniy qism</span>';
  html += '<h1 class="h-chapter" style="font-size:clamp(24px,3.4vw,32px);">Xulosa, atamalar va savollar</h1>';

  html += '<div class="box"><span class="box-title">Bob boʻyicha xulosa</span><div class="prose">'+paragraphsHTML(c.conclusion)+'</div></div>';

  if(c.key_terms && c.key_terms.length){
    html += '<h2 class="h-sub" style="font-size:18px; margin-top:30px;">Asosiy tayanch iboralar</h2>';
    html += '<div class="terms-wrap">'+c.key_terms.map(function(t){ return '<span class="term-chip">'+escapeHTML(t)+'</span>'; }).join('')+'</div>';
  }

  if(c.questions && c.questions.length){
    html += '<h2 class="h-sub" style="font-size:18px; margin-top:34px;">Nazorat va muhokama uchun savollar</h2>';
    html += '<ol class="qa-list">'+c.questions.map(function(q){ return '<li class="qa-item">'+escapeHTML(q)+'</li>'; }).join('')+'</ol>';
  }

  if(c.references && c.references.length){
    html += '<h2 class="h-sub" style="font-size:18px; margin-top:34px;">Asosiy adabiyotlar</h2>';
    html += '<ol class="refs-list">'+c.references.map(function(r){ return '<li>'+escapeHTML(r)+'</li>'; }).join('')+'</ol>';
  }

  document.getElementById('contentBody').innerHTML = html;
  markVisited('chend'+c.num);
}

function renderUmumiy(){
  setBreadcrumb([{label:'Umumiy xulosalar'}]);
  var html = '<span class="eyebrow-label">Yakun</span><h1 class="h-chapter">Umumiy xulosalar</h1>';
  html += '<div class="prose">'+paragraphsHTML(DATA.umumiy_xulosalar)+'</div>';
  document.getElementById('contentBody').innerHTML = html;
  markVisited('umumiy');
}

function renderGlossary(){
  setBreadcrumb([{label:'Glossariy'}]);
  var html = '<span class="eyebrow-label">Atamalar lugʻati</span><h1 class="h-chapter">Glossariy</h1>';
  var sorted = DATA.glossary.slice().sort(function(a,b){ return a.term.localeCompare(b.term); });
  var lastLetter = '';
  html += '<div class="glossary-grid">';
  sorted.forEach(function(g){
    var letter = g.term.charAt(0).toUpperCase();
    if(letter !== lastLetter){ html += '<div class="gloss-letter">'+letter+'</div>'; lastLetter = letter; }
    html += '<div class="gloss-item"><div class="gloss-term">'+escapeHTML(g.term)+'</div><div class="gloss-def">'+escapeHTML(g.definition)+'</div></div>';
  });
  html += '</div>';
  document.getElementById('contentBody').innerHTML = html;
  markVisited('glossary');
}

function renderRefs(){
  setBreadcrumb([{label:'Adabiyotlar roʻyxati'}]);
  var html = '<span class="eyebrow-label">Foydalanilgan adabiyotlar</span><h1 class="h-chapter">Adabiyotlar roʻyxati</h1>';
  html += '<ol class="refs-list">'+DATA.general_references.map(function(r){ return '<li>'+escapeHTML(r)+'</li>'; }).join('')+'</ol>';
  document.getElementById('contentBody').innerHTML = html;
  markVisited('refs');
}

/* ---------------------------------------------------------
   PREV / NEXT
   --------------------------------------------------------- */
function labelForStop(stop){
  if(!stop) return '';
  if(stop.type === 'kirish') return 'Kirish';
  if(stop.type === 'umumiy') return 'Umumiy xulosalar';
  if(stop.type === 'glossary') return 'Glossariy';
  if(stop.type === 'refs') return 'Adabiyotlar roʻyxati';
  if(stop.type === 'chapter') return stop.chapterNum+'-bob';
  if(stop.type === 'chapterEnd') return stop.chapterNum+'-bob yakuni';
  if(stop.type === 'sub') return stop.subNum+' '+titleCase(subByNum(stop.chapterNum, stop.subNum).title);
  return '';
}

function updatePageNav(){
  var idx = stopIndexByKey[currentStop.key];
  var prev = idx > 0 ? STOPS[idx-1] : null;
  var next = idx < STOPS.length-1 ? STOPS[idx+1] : null;
  var prevBtn = document.getElementById('prevBtn');
  var nextBtn = document.getElementById('nextBtn');
  prevBtn.disabled = !prev;
  nextBtn.disabled = !next;
  document.getElementById('prevLabel').textContent = prev ? labelForStop(prev) : '—';
  document.getElementById('nextLabel').textContent = next ? labelForStop(next) : '—';
  prevBtn.onclick = function(){ if(prev) gotoStop(prev); };
  nextBtn.onclick = function(){ if(next) gotoStop(next); };
}
function gotoStop(stop){
  if(stop.type === 'kirish') navigate('kirish');
  else if(stop.type === 'chapter') navigate('chapter', {chapterNum:stop.chapterNum});
  else if(stop.type === 'sub') navigate('sub', {chapterNum:stop.chapterNum, subNum:stop.subNum});
  else if(stop.type === 'chapterEnd') navigate('chapterEnd', {chapterNum:stop.chapterNum});
  else if(stop.type === 'umumiy') navigate('umumiy');
  else if(stop.type === 'glossary') navigate('glossary');
  else if(stop.type === 'refs') navigate('refs');
}

/* ---------------------------------------------------------
   ROUTER
   --------------------------------------------------------- */
function navigate(type, params, skipHash){
  params = params || {};
  var key;
  if(type === 'kirish') key = 'kirish';
  else if(type === 'chapter') key = 'ch'+params.chapterNum;
  else if(type === 'sub') key = 'sub'+params.subNum;
  else if(type === 'chapterEnd') key = 'chend'+params.chapterNum;
  else if(type === 'umumiy') key = 'umumiy';
  else if(type === 'glossary') key = 'glossary';
  else if(type === 'refs') key = 'refs';
  else key = 'cover';

  if(type === 'cover'){
    showCover();
    if(!skipHash) location.hash = '';
    return;
  }

  currentStop = STOPS.find(function(s){ return s.key === key; }) || null;

  document.getElementById('page-cover').hidden = true;
  document.getElementById('page-content').hidden = false;

  if(type === 'kirish') renderKirish();
  else if(type === 'chapter') renderChapterLanding(chapterByNum(params.chapterNum));
  else if(type === 'sub') renderSub(chapterByNum(params.chapterNum), subByNum(params.chapterNum, params.subNum));
  else if(type === 'chapterEnd') renderChapterEnd(chapterByNum(params.chapterNum));
  else if(type === 'umumiy') renderUmumiy();
  else if(type === 'glossary') renderGlossary();
  else if(type === 'refs') renderRefs();

  updatePageNav();
  highlightActiveTOC();
  window.scrollTo({top:0, behavior:'instant' in window ? 'instant' : 'auto'});
  try{ localStorage.setItem(LAST_KEY, key); }catch(e){}
  if(!skipHash) location.hash = key;
}

function showCover(){
  document.getElementById('page-cover').hidden = false;
  document.getElementById('page-content').hidden = true;
  currentStop = null;
  highlightActiveTOC();
  renderDial();
}

document.getElementById('startBtn').addEventListener('click', function(){ navigate('kirish'); });
document.getElementById('resumeBtn').addEventListener('click', function(){
  var last = null;
  try{ last = localStorage.getItem(LAST_KEY); }catch(e){}
  if(last) routeFromKey(last); else navigate('kirish');
});

function routeFromKey(key){
  var stop = STOPS.find(function(s){ return s.key === key; });
  if(!stop){ navigate('kirish'); return; }
  gotoStop(stop);
}

/* show resume button if there's history */
(function initResume(){
  var last = null;
  try{ last = localStorage.getItem(LAST_KEY); }catch(e){}
  if(last && Object.keys(progress).length){
    document.getElementById('resumeBtn').hidden = false;
  }
})();

/* Hash routing on load */
window.addEventListener('hashchange', function(){
  var key = location.hash.replace('#','');
  if(!key){ showCover(); return; }
  var stop = STOPS.find(function(s){ return s.key === key; });
  if(stop) gotoStop(stop);
});

/* ---------------------------------------------------------
   SEARCH
   --------------------------------------------------------- */
var searchIndex = [];
(function buildSearchIndex(){
  searchIndex.push({text:'Kirish', type:'kirish', nav:{type:'kirish'}});
  CH.forEach(function(c){
    searchIndex.push({text:c.num+'-bob. '+titleCase(c.title), type:'chapter', nav:{type:'chapter', params:{chapterNum:c.num}}});
    c.subsections.forEach(function(s){
      searchIndex.push({text:s.num+' '+titleCase(s.title), type:'sub', nav:{type:'sub', params:{chapterNum:c.num, subNum:s.num}}, body:s.paragraphs.join(' ')});
    });
  });
  searchIndex.push({text:'Glossariy', type:'glossary', nav:{type:'glossary'}});
  searchIndex.push({text:'Umumiy xulosalar', type:'umumiy', nav:{type:'umumiy'}});
})();

var searchInput = document.getElementById('searchInput');
var searchResults = document.getElementById('searchResults');

searchInput.addEventListener('input', function(){
  var q = searchInput.value.trim().toLowerCase();
  if(q.length < 2){ searchResults.classList.remove('open'); searchResults.innerHTML=''; return; }
  var matches = [];
  searchIndex.forEach(function(item){
    var titleHit = item.text.toLowerCase().indexOf(q) !== -1;
    var bodyHit = item.body && item.body.toLowerCase().indexOf(q) !== -1;
    if(titleHit || bodyHit){
      matches.push({item:item, titleHit:titleHit, bodyHit:bodyHit});
    }
  });
  matches.sort(function(a,b){ return (b.titleHit - a.titleHit); });
  matches = matches.slice(0, 18);
  if(!matches.length){
    searchResults.innerHTML = '<div class="search-empty">Hech narsa topilmadi.</div>';
  } else {
    searchResults.innerHTML = matches.map(function(m, i){
      var snippet = '';
      if(!m.titleHit && m.item.body){
        var idx = m.item.body.toLowerCase().indexOf(q);
        var start = Math.max(0, idx-40);
        snippet = '…'+m.item.body.substring(start, idx+60)+'…';
      }
      return '<button class="search-result-item" data-idx="'+i+'"><b>'+highlightMatch(m.item.text, q)+'</b>'+(snippet?'<span class="sr-path">'+highlightMatch(snippet,q)+'</span>':'')+'</button>';
    }).join('');
    searchResults.querySelectorAll('[data-idx]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var m = matches[parseInt(btn.getAttribute('data-idx'))];
        navigate(m.item.nav.type, m.item.nav.params);
        searchResults.classList.remove('open');
        searchInput.value = '';
        closeMobileSidebar();
      });
    });
  }
  searchResults.classList.add('open');
});
function highlightMatch(text, q){
  var idx = text.toLowerCase().indexOf(q);
  if(idx === -1) return escapeHTML(text);
  return escapeHTML(text.substring(0,idx)) + '<mark>' + escapeHTML(text.substring(idx, idx+q.length)) + '</mark>' + escapeHTML(text.substring(idx+q.length));
}

/* ---------------------------------------------------------
   MOBILE SIDEBAR
   --------------------------------------------------------- */
var sidebar = document.getElementById('sidebar');
var scrim = document.getElementById('sidebarScrim');
document.getElementById('mobileNavToggle').addEventListener('click', function(){
  sidebar.classList.add('open'); scrim.classList.add('show');
});
scrim.addEventListener('click', closeMobileSidebar);
function closeMobileSidebar(){ sidebar.classList.remove('open'); scrim.classList.remove('show'); }

/* ---------------------------------------------------------
   SCROLL: to-top button + reading progress within page
   --------------------------------------------------------- */
var toTopBtn = document.getElementById('toTop');
window.addEventListener('scroll', function(){
  toTopBtn.classList.toggle('show', window.scrollY > 500);
  updateTopProgressBar();
});
toTopBtn.addEventListener('click', function(){ window.scrollTo({top:0, behavior:'smooth'}); });

function updateTopProgressBar(){
  var fill = document.getElementById('progressFill');
  if(currentStop && (currentStop.type === 'sub' || currentStop.type === 'chapterEnd' || currentStop.type === 'kirish' || currentStop.type === 'umumiy')){
    var scrollable = document.documentElement.scrollHeight - window.innerHeight;
    var pct = scrollable > 0 ? Math.min(100, (window.scrollY/scrollable)*100) : 0;
    fill.style.width = pct+'%';
  } else {
    fill.style.width = overallPercent()+'%';
  }
}

/* ---------------------------------------------------------
   INIT
   --------------------------------------------------------- */
renderTOC();
renderDial();

var initialKey = location.hash.replace('#','');
if(initialKey){
  var stop = STOPS.find(function(s){ return s.key === initialKey; });
  if(stop) gotoStop(stop); else showCover();
} else {
  showCover();
}

})();
