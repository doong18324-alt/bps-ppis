(function(){
'use strict';
var CFG=window.TASK_CONFIG||{},SV=window.SURVEY,$app=document.getElementById('app');
var LS='bpsppis_s2_draft_v1',LQ='bpsppis_s2_queue_v1';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function pad(n){return (n<10?'0':'')+n;}
function isoNow(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds());}
function lsGet(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var R=null,pages=[],pi=0;

function condOK(c){
  if(!c)return true;
  if(c.all)return c.all.every(condOK);
  if(c.group)return R.meta.group===c.group;
  if(c.item){var v=R.ans[c.item];return c.in.indexOf(v)>=0;}
  return true;
}
function buildPages(){
  pages=[];
  SV.sections.forEach(function(s){
    if(!condOK(s.cond))return;
    var chunk=[],per=(s.id==='odi'||s.id==='ndi'||s.id==='hads'||s.id==='eq5d')?3:(s.id==='rmdq'?8:5);
    var count=0;
    s.items.forEach(function(it){
      chunk.push(it);if(it.id)count++;
      if(count>=per){pages.push({sec:s,items:chunk});chunk=[];count=0;}
    });
    if(chunk.length)pages.push({sec:s,items:chunk});
  });
}
function visible(it){return !it.showIf||condOK(it.showIf);}
function answered(it){
  var v=R.ans[it.id];
  if(it.type==='check'){return (R.ans[it.noneId]===1)||it.areas.some(function(a){return R.ans[a.id]===1;});}
  if(it.type==='multi')return Array.isArray(v)&&v.length>0;
  if(it.type==='yn')return true;
  return v!==undefined&&v!==null&&v!=='';
}
function required(it){return it.required!==false&&it.type!=='yn';}

/* ---------- 시작(연구진) ---------- */
function viewStart(){
  var d=lsGet(LS,null),q=lsGet(LQ,[]);
  var h='<div class="wrap"><div class="top"><a class="brand" href="../" style="text-decoration:none;display:flex;align-items:center;gap:10px"><img src="../assets/nmslab-logo.png" alt="NMS Lab" style="height:22px;width:auto">← BPS-PPIS</a><div class="brand">연구진 화면</div></div><h1>설문 시작</h1><p class="sub">연구담당자가 가명ID를 입력한 뒤 태블릿을 연구대상자에게 전달합니다.</p>';
  if(d&&d.meta)h+='<div class="card"><h2>진행 중인 응답</h2><p class="muted">'+esc(d.meta.pid)+' · '+esc(d.meta.wave)+' · 시작 '+esc(d.meta.start)+'</p><div class="row mt"><button class="btn" id="resume">이어서 응답</button><button class="btn sec" id="discard">지우기</button></div></div>';
  if(q.length)h+='<div class="card"><h2>전송 대기 '+q.length+'건</h2><div class="row mt"><button class="btn sec" id="flush">다시 전송</button></div></div>';
  h+='<div class="card"><div class="grid2"><div><label class="f">가명ID (SP-001 또는 FM-001)</label><input type="text" id="pid" placeholder="SP-001" autocomplete="off"></div><div><label class="f">측정 회차</label><select id="wave"><option value="S1">S1 기저</option><option value="F6">F6 6개월 추적</option><option value="F12">F12 12개월 추적</option></select></div><div><label class="f">연구담당자</label><input type="text" id="staff" placeholder="이니셜"></div></div><div id="err"></div><div class="row end mt"><button class="btn" id="go">연구대상자 응답 시작</button></div></div></div>';
  $app.innerHTML=h;var g=function(i){return document.getElementById(i);};
  if(g('resume'))g('resume').onclick=function(){R=d;buildPages();pi=R.page||0;viewPage();};
  if(g('discard'))g('discard').onclick=function(){if(g('discard').dataset.c){localStorage.removeItem(LS);viewStart();}else{g('discard').dataset.c=1;g('discard').textContent='한 번 더 누르면 지웁니다';}};
  if(g('flush'))g('flush').onclick=function(){flush().then(viewStart);};
  g('go').onclick=function(){
    var pid=g('pid').value.trim().toUpperCase();
    if(!/^(SP|FM)-\d{3}$/.test(pid)){g('err').innerHTML='<div class="warn">가명ID 형식을 확인해 주십시오.</div>';return;}
    R={meta:{pid:pid,group:pid.slice(0,2),wave:g('wave').value,staff:g('staff').value.trim(),start:isoNow(),responseKey:pid+'_'+g('wave').value+'_'+Date.now(),version:CFG.version||''},ans:{},page:0};
    if(R.meta.wave==='S1'){viewElig();return;}
    lsSet(LS,R);viewIntro();
  };
}

/* ---------- 선정·제외기준 확인(연구진, S1) ---------- */
var ELIG_IN=[
  ['elig_in1','만 19세 이상 64세 이하이다.'],
  ['elig_in2','3개월 이상 지속되는 통증이 있다.'],
  ['elig_in3','최근 1주 평균 통증이 NRS 3점 이상이다.'],
  ['elig_in4',{SP:'의료기관에서 골절·종양·감염·염증성 척추질환·신경근병증 등 특이적 원인이 배제된 비특이적 요통 또는 목통증이 있다(진단서·소견서 등으로 확인).',FM:'ACR 2016 개정 기준을 충족한다(WPI 7점 이상 및 SSS 5점 이상, 또는 WPI 4~6점 및 SSS 9점 이상, 5개 부위 중 4개 이상의 광범위 통증, 증상 3개월 이상 지속).'}],
  ['elig_in5','연구 설명을 이해하고 서면동의를 하였다.']
];
var ELIG_EX=[
  ['elig_ex1','설명되지 않는 체중 감소, 발열·야간 발한, 최근 중대 외상, 척수 압박이 의심되는 신경학적 징후 등 심각한 기저 병리의 적신호가 있다.'],
  ['elig_ex2','이차성 섬유근통 또는 염증성·자가면역 류마티스질환이 있다.'],
  ['elig_ex3','결과 평가를 교란할 수 있는 유의한 신경학적 질환이 있다.'],
  ['elig_ex4','조절되지 않는 중증 정신질환이 있다(안정된 경도~중등도의 우울·불안은 해당하지 않음).'],
  ['elig_ex5','척추 수술을 받았다.'],
  ['elig_ex6','임신 또는 수유 중이다.'],
  ['elig_ex7','알코올·약물 남용이 있다.'],
  ['elig_ex8','최근 6개월 이내 체계적인 운동 또는 물리치료 프로그램에 참여하였다.'],
  ['elig_ex9','연구 기간 중 약물치료 변경이 예정되어 있다.'],
  ['elig_ex10','두피 상처·피부질환 등으로 fNIRS 측정이 불가능하다.'],
  ['elig_ex11','과제 수행이 불가능한 인지장애가 있다.'],
  ['elig_ex12','압력 자극 부위의 피부 손상·감염이 있거나, 출혈 경향 또는 항응고제 복용으로 압력 자극 후 멍의 위험이 크다.'],
  ['elig_ex13','연구진이 교과목 담당·지도·평가를 맡고 있는 학생이거나 연구진과 고용관계에 있다.']
];
function eligText(t){return typeof t==='string'?t:t[R.meta.group];}
function viewElig(){
  var E={};
  function row(x){return '<div class="q" data-e="'+x[0]+'"><div class="qt">'+esc(eligText(x[1]))+'</div><div class="opts inline"><button class="opt" data-v="1">예</button><button class="opt" data-v="0">아니오</button></div></div>';}
  var h='<div class="wrap"><div class="top"><div class="brand">연구진 화면 · '+esc(R.meta.pid)+' · S1</div></div><h1>선정·제외기준 확인</h1><p class="sub">연구담당자가 면담과 확인 자료로 판정합니다. 모든 항목에 답해야 등록할 수 있습니다.</p>';
  h+='<div class="card"><h2>선정기준</h2><p class="muted">모두 예여야 합니다.</p>'+ELIG_IN.map(row).join('')+'</div>';
  h+='<div class="card"><h2>제외기준</h2><p class="muted">모두 아니오여야 합니다.</p>'+ELIG_EX.map(row).join('')+'</div>';
  h+='<div id="err"></div><div class="row end mt"><button class="btn sec" id="back">이전</button><button class="btn" id="ok">판정</button></div></div>';
  $app.innerHTML=h;
  Array.prototype.forEach.call(document.querySelectorAll('[data-e]'),function(q){
    Array.prototype.forEach.call(q.querySelectorAll('.opt'),function(b){b.onclick=function(){E[q.dataset.e]=+b.dataset.v;Array.prototype.forEach.call(q.querySelectorAll('.opt'),function(x){x.classList.toggle('on',x===b);});};});
  });
  document.getElementById('back').onclick=viewStart;
  document.getElementById('ok').onclick=function(){
    var all=ELIG_IN.concat(ELIG_EX),miss=all.filter(function(x){return E[x[0]]===undefined;});
    if(miss.length){document.getElementById('err').innerHTML='<div class="warn">응답하지 않은 항목이 '+miss.length+'개 있습니다.</div>';return;}
    var fail=ELIG_IN.filter(function(x){return E[x[0]]!==1;}).map(function(x){return '선정 '+x[0].slice(7);}).concat(ELIG_EX.filter(function(x){return E[x[0]]!==0;}).map(function(x){return '제외 '+x[0].slice(7);}));
    if(fail.length){document.getElementById('err').innerHTML='<div class="warn">등록할 수 없습니다. 해당 항목: '+esc(fail.join(', '))+'. 선별 기록지에 사유를 기록해 주십시오.</div>';return;}
    all.forEach(function(x){R.meta[x[0]]=E[x[0]];});R.meta.elig_ok=1;R.meta.elig_time=isoNow();
    lsSet(LS,R);viewIntro();
  };
}
function viewIntro(){
  $app.innerHTML='<div class="wrap"><h1 style="font-size:28px">'+esc(SV.title)+'</h1><p class="sub">'+esc(SV.sub)+'</p><div class="card"><p style="font-size:17px;line-height:1.8">'+esc(SV.intro)+'</p><div class="row end mt"><button class="btn" id="go">시작하기</button></div></div></div>';
  document.getElementById('go').onclick=function(){buildPages();pi=0;viewPage();};
}

/* ---------- 문항 렌더링 ---------- */
function itemHTML(it){
  if(it.type==='note')return '<div class="note2">'+esc(it.text)+'</div>';
  var v=R.ans[it.id],h='<div class="q" data-q="'+esc(it.id)+'">';
  h+='<div class="qt">'+esc(it.text)+(required(it)?'':' <span class="muted">(선택)</span>')+'</div>';
  if(it.type==='single'||it.type==='multi'){
    var inline=it.options.length<=8&&it.options.every(function(o){return o.t.length<=6;});
    h+='<div class="opts'+(inline?' inline':'')+'">'+it.options.map(function(o){var on=it.type==='multi'?(Array.isArray(v)&&v.indexOf(o.v)>=0):v===o.v;return '<button class="opt'+(on?' on':'')+'" data-v="'+o.v+'">'+esc(o.t)+'</button>';}).join('')+'</div>';
    if(it.type==='multi')h+='<div class="muted" style="margin-top:6px">해당하는 것을 모두 선택해 주십시오.</div>';
  }else if(it.type==='nrs'){
    h+='<div class="nrs10">'+[0,1,2,3,4,5,6,7,8,9,10].map(function(n){return '<button class="'+(v===n?'on':'')+'" data-v="'+n+'">'+n+'</button>';}).join('')+'</div><div class="anch"><span>0 = '+esc(it.l)+'</span><span>10 = '+esc(it.r)+'</span></div>';
  }else if(it.type==='yn'){
    h+='<div class="opts inline"><button class="opt'+(v===1?' on':'')+'" data-v="1">✓ 해당함</button></div>';
  }else if(it.type==='number'){
    h+='<div class="row mt"><input type="number" inputmode="decimal" style="max-width:220px" value="'+(v==null?'':esc(v))+'" min="'+it.min+'" max="'+it.max+'" step="'+(it.step||1)+'"> <span class="muted">'+esc(it.unit||'')+'</span></div>';
  }else if(it.type==='time'){
    h+='<div class="row mt"><input type="time" style="max-width:220px;font:inherit;font-size:18px;padding:10px 12px;border:1px solid var(--line);border-radius:12px" value="'+(v||'')+'"></div>';
  }else if(it.type==='text'){
    h+='<textarea rows="3" class="mt" style="margin-top:12px">'+esc(v||'')+'</textarea>';
  }else if(it.type==='slider'){
    h+='<div class="vas">'+(v==null?'–':v)+'</div><input type="range" min="0" max="100" step="1" value="'+(v==null?50:v)+'"><div class="anch"><span>0 = '+esc(it.l)+'</span><span>100 = '+esc(it.r)+'</span></div>'+(v==null?'<div class="muted" style="margin-top:6px">막대를 움직여 점수를 정해 주십시오.</div>':'');
  }else if(it.type==='check'){
    var grp={L상:'왼쪽 위',R상:'오른쪽 위',L하:'왼쪽 아래',R하:'오른쪽 아래',축:'몸통'},last='';
    h+='<div class="areas">';it.areas.forEach(function(a){if(a.g!==last){h+='<div class="ag">'+grp[a.g]+'</div>';last=a.g;}h+='<button class="opt'+(R.ans[a.id]===1?' on':'')+'" data-a="'+a.id+'">'+esc(a.t)+'</button>';});
    h+='<div class="ag"></div><button class="opt'+(R.ans[it.noneId]===1?' on':'')+'" data-none="1">'+esc(it.noneText)+'</button></div>';
  }
  return h+'</div>';
}
function bind(it,el){
  if(!el)return;
  if(it.type==='single'||it.type==='nrs'||it.type==='yn'){
    [].forEach.call(el.querySelectorAll('[data-v]'),function(b){b.onclick=function(){var x=+b.dataset.v;if(it.type==='yn'){R.ans[it.id]=R.ans[it.id]===1?0:1;}else R.ans[it.id]=x;save();rerender();};});
  }else if(it.type==='multi'){
    [].forEach.call(el.querySelectorAll('[data-v]'),function(b){b.onclick=function(){var x=+b.dataset.v,cur=Array.isArray(R.ans[it.id])?R.ans[it.id].slice():[],o=it.options.find(function(q){return q.v===x;});
      var i=cur.indexOf(x);if(i>=0)cur.splice(i,1);else{if(o.ex)cur=[x];else{cur=cur.filter(function(c){var oo=it.options.find(function(q){return q.v===c;});return !oo.ex;});cur.push(x);}}
      R.ans[it.id]=cur;save();rerender();};});
  }else if(it.type==='number'){
    var inp=el.querySelector('input');inp.oninput=function(){var n=parseFloat(inp.value);R.ans[it.id]=isNaN(n)?'':n;save();};
  }else if(it.type==='time'){
    var t=el.querySelector('input');t.oninput=function(){R.ans[it.id]=t.value;save();};
  }else if(it.type==='text'){
    var ta=el.querySelector('textarea');ta.oninput=function(){R.ans[it.id]=ta.value;save();};
  }else if(it.type==='slider'){
    var r=el.querySelector('input');r.oninput=function(){R.ans[it.id]=+r.value;el.querySelector('.vas').textContent=r.value;save();};
  }else if(it.type==='check'){
    [].forEach.call(el.querySelectorAll('[data-a]'),function(b){b.onclick=function(){var id=b.dataset.a;R.ans[id]=R.ans[id]===1?0:1;R.ans[it.noneId]=0;save();rerender();};});
    el.querySelector('[data-none]').onclick=function(){var on=R.ans[it.noneId]===1?0:1;R.ans[it.noneId]=on;if(on)it.areas.forEach(function(a){R.ans[a.id]=0;});save();rerender();};
  }
}
function save(){R.page=pi;lsSet(LS,R);}
var scrollY0=0;
function rerender(){scrollY0=window.scrollY;viewPage(true);window.scrollTo(0,scrollY0);}
function viewPage(keep){
  if(pi>=pages.length)return viewEnd();
  var pg=pages[pi],s=pg.sec,firstOfSec=pi===0||pages[pi-1].sec!==s;
  var h='<div class="prog"><div class="bar"><i style="width:'+Math.round(pi/pages.length*100)+'%"></i></div><div class="lb"><span>'+esc(s.title.replace(/\(.*\)/,'').trim())+'</span><span>'+(pi+1)+' / '+pages.length+'</span></div></div><div class="wrap" style="padding-top:12px">';
  h+='<div class="sec-t">'+esc(s.title)+'</div>';
  if(firstOfSec||true)s.ins.forEach(function(t){h+='<div class="ins">'+esc(t)+'</div>';});
  pg.items.forEach(function(it){if(visible(it))h+=itemHTML(it);});
  h+='<div id="err"></div><div class="navb"><button class="btn sec" id="prev"'+(pi===0?' disabled':'')+'>이전</button><button class="btn" id="next">'+(pi===pages.length-1?'제출':'다음')+'</button></div></div>';
  $app.innerHTML=h;
  pg.items.forEach(function(it){if(it.id&&visible(it))bind(it,document.querySelector('[data-q="'+it.id+'"]'));});
  if(!keep)window.scrollTo(0,0);
  document.getElementById('prev').onclick=function(){pi--;save();buildPages();viewPage();};
  document.getElementById('next').onclick=function(){
    var bad=pg.items.filter(function(it){return it.id&&visible(it)&&required(it)&&!answered(it);});
    if(it_nums(pg))return;
    if(bad.length){[].forEach.call(document.querySelectorAll('.q'),function(q){q.classList.remove('bad');});bad.forEach(function(it){var q=document.querySelector('[data-q="'+it.id+'"]');if(q)q.classList.add('bad');});document.getElementById('err').innerHTML='<div class="warn">응답하지 않은 문항이 있습니다. 표시된 문항에 응답해 주십시오.</div>';var f=document.querySelector('.q.bad');if(f)f.scrollIntoView({behavior:'smooth',block:'center'});return;}
    pi++;buildPages();save();viewPage();
  };
}
function it_nums(pg){
  var bad=pg.items.filter(function(it){if(it.type!=='number'||!visible(it))return false;var v=R.ans[it.id];return v!==''&&v!=null&&(v<it.min||v>it.max);});
  if(!bad.length)return false;
  document.getElementById('err').innerHTML='<div class="warn">'+bad.map(function(it){return '입력 범위('+it.min+'~'+it.max+' '+(it.unit||'')+')를 확인해 주십시오.';}).join(' ')+'</div>';return true;
}

/* ---------- 점수 ---------- */
function sum(ids){var t=0,n=0;ids.forEach(function(id){var v=R.ans[id];if(typeof v==='number'){t+=v;n++;}});return {t:t,n:n};}
function rng(p,a,b){var r=[];for(var i=a;i<=b;i++)r.push(p+i);return r;}
function scores(){
  var A=R.ans,o={},s;
  s=sum(['bpi_3','bpi_4','bpi_5','bpi_6']);o.bpi_severity=s.n?+(s.t/s.n).toFixed(2):'';
  s=sum(['bpi_9a','bpi_9b','bpi_9c','bpi_9d','bpi_9e','bpi_9f','bpi_9g']);o.bpi_interference=s.n?+(s.t/s.n).toFixed(2):'';
  s=sum(rng('odi_',1,10));o.odi_total=s.n?s.t:'';o.odi_pct=s.n?+(s.t/(s.n*5)*100).toFixed(1):'';
  s=sum(rng('ndi_',1,10));o.ndi_total=s.n?s.t:'';o.ndi_pct=s.n?+(s.t/(s.n*5)*100).toFixed(1):'';
  if(condOK({all:[{group:'SP'},{item:'q11',in:[3]}]})){o.rmdq_total=rng('rmdq_',1,24).filter(function(id){return A[id]===1;}).length;}
  o.pcs_total=sum(rng('pcs_',1,13)).t;o.pcs_rumination=sum(['pcs_8','pcs_9','pcs_10','pcs_11']).t;o.pcs_magnification=sum(['pcs_6','pcs_7','pcs_13']).t;o.pcs_helplessness=sum(['pcs_1','pcs_2','pcs_3','pcs_4','pcs_5','pcs_12']).t;
  o.tsk_total=sum(rng('tsk_',1,11)).t;
  o.hads_a=sum(['hads_1','hads_3','hads_5','hads_7','hads_9','hads_11','hads_13']).t;o.hads_d=sum(['hads_2','hads_4','hads_6','hads_8','hads_10','hads_12','hads_14']).t;
  o.csi_total=sum(rng('csi_',1,25)).t;
  var w=0;for(var i=1;i<=19;i++){if(A['wpi_'+pad(i)]===1)w++;}o.wpi_total=w;
  o.sss_total=sum(['sss_fatigue','sss_unrefreshed','sss_cognitive','sss_headache','sss_abdominal','sss_depression']).t;o.fs_total=o.wpi_total+o.sss_total;
  o.eq5d_profile=[1,2,3,4,5].map(function(i){return A['eq5d_'+i]||'';}).join('');
  if(R.meta.group==='FM'){var f1=sum(rng('fiqr_',1,9)),f2=sum(['fiqr_10','fiqr_11']),f3=sum(rng('fiqr_',12,21));o.fiqr_function=+(f1.t/3).toFixed(2);o.fiqr_overall=f2.t;o.fiqr_symptoms=+(f3.t/2).toFixed(2);o.fiqr_total=+(o.fiqr_function+o.fiqr_overall+o.fiqr_symptoms).toFixed(2);}
  o.psqi_global=psqi();
  o.bmi=(A.q3&&A.q4)?+(A.q4/Math.pow(A.q3/100,2)).toFixed(1):'';
  o.living_alone=typeof A.hh_size==='number'?(A.hh_size===1?1:0):'';
  o.married=typeof A.marital==='number'?(A.marital===2?1:0):'';
  o.income_cat=(typeof A.income==='number'&&A.income!==99)?A.income:'';
  return o;
}
function psqi(){
  var A=R.ans;function m(t){if(!t)return null;var p=t.split(':');return (+p[0])*60+(+p[1]);}
  var c1=A.psqi_6,lat=A.psqi_2,l=lat<=15?0:lat<=30?1:lat<=60?2:3,c2s=l+A.psqi_5a,c2=c2s===0?0:c2s<=2?1:c2s<=4?2:3;
  var hrs=A.psqi_4,c3=hrs>7?0:hrs>=6?1:hrs>=5?2:3;
  var bed=m(A.psqi_1),wake=m(A.psqi_3),c4='';
  if(bed!=null&&wake!=null){var tib=(wake-bed+1440)%1440/60;var eff=tib>0?hrs/tib*100:0;c4=eff>=85?0:eff>=75?1:eff>=65?2:3;}
  var d=['psqi_5b','psqi_5c','psqi_5d','psqi_5e','psqi_5f','psqi_5g','psqi_5h','psqi_5i','psqi_5j'].reduce(function(a,id){return a+(typeof A[id]==='number'?A[id]:0);},0),c5=d===0?0:d<=9?1:d<=18?2:3;
  var c6=A.psqi_7,c7s=A.psqi_8+A.psqi_9,c7=c7s===0?0:c7s<=2?1:c7s<=4?2:3;
  var all=[c1,c2,c3,c4,c5,c6,c7];if(all.some(function(x){return x===''||x==null||isNaN(x);}))return '';
  return all.reduce(function(a,b){return a+b;},0);
}

/* ---------- 제출 ---------- */
function flat(){
  var row={};for(var k in R.meta)row[k]=R.meta[k];row.end=isoNow();
  SV.sections.forEach(function(s){s.items.forEach(function(it){
    if(!it.id)return;
    if(it.type==='check'){it.areas.forEach(function(a){row[a.id]=R.ans[a.id]===1?1:0;});row[it.noneId]=R.ans[it.noneId]===1?1:0;return;}
    var v=R.ans[it.id];
    if(it.type==='multi'){it.options.forEach(function(o){row[it.id+'_'+o.v]=Array.isArray(v)?(v.indexOf(o.v)>=0?1:0):'';});return;}
    else if(it.type==='yn')row[it.id]=condOK(s.cond)?(v===1?1:0):'';
    else row[it.id]=v==null?'':v;
  });});
  var sc=scores();for(var k2 in sc)row[k2]=sc[k2];
  return row;
}
function codebook(){
  var rows=[{variable:'pid',label:'가명ID',values:'SP-### 만성 척추통증군, FM-### 섬유근통군'},{variable:'group',label:'진단군',values:'SP=만성 척추통증, FM=섬유근통'},{variable:'wave',label:'측정 회차',values:'S1=기저, F6=6개월, F12=12개월'}];
  ELIG_IN.concat(ELIG_EX).forEach(function(x){rows.push({variable:x[0],label:(x[0].indexOf('in')>0?'선정기준: ':'제외기준: ')+(typeof x[1]==='string'?x[1]:'SP '+x[1].SP+' / FM '+x[1].FM),values:'1=예, 0=아니오 (S1에서 연구담당자 판정)',section:'선정·제외기준'});});
  rows.push({variable:'elig_ok',label:'선정·제외기준 충족',values:'1=충족(S1)',section:'선정·제외기준'});
  SV.sections.forEach(function(s){s.items.forEach(function(it){
    if(!it.id)return;
    var cond=s.cond?(' [응답 대상: '+JSON.stringify(s.cond)+']'):'';
    if(it.type==='check'){it.areas.forEach(function(a){rows.push({variable:a.id,label:'WPI 통증 부위: '+a.t,values:'1=통증 있음, 0=없음',section:s.title});});rows.push({variable:it.noneId,label:it.noneText,values:'1=선택',section:s.title});return;}
    if(it.type==='multi'){it.options.forEach(function(o){rows.push({variable:it.id+'_'+o.v,label:it.text+' : '+o.t,values:'1=선택, 0=미선택',section:s.title+cond});});return;}
    var vals=it.options?it.options.map(function(o){return o.v+'='+o.t;}).join('; '):(it.type==='nrs'?'0~10 ('+it.l+' ~ '+it.r+')':it.type==='yn'?'1=해당, 0=비해당':it.type==='number'?(it.min+'~'+it.max+' '+(it.unit||'')):it.type==='slider'?'0~100':it.type==='time'?'HH:MM':'자유 응답');
    rows.push({variable:it.id,label:it.text,values:vals,section:s.title+cond});
  });});
  [['bpi_severity','BPI 통증 강도 평균(3~6번)'],['bpi_interference','BPI 일상 방해 평균(9a~9g)'],['odi_total','K-ODI 합계'],['odi_pct','K-ODI 장애 %'],['ndi_total','NDI-K 합계'],['ndi_pct','NDI-K 장애 %'],['rmdq_total','RMDQ 합계(0~24)'],['pcs_total','K-PCS 합계'],['pcs_rumination','K-PCS 반추(8~11)'],['pcs_magnification','K-PCS 과장(6,7,13)'],['pcs_helplessness','K-PCS 무력감(1~5,12)'],['tsk_total','TSK-11 합계(11~44)'],['hads_a','HADS 불안(홀수 문항)'],['hads_d','HADS 우울(짝수 문항)'],['csi_total','CSI-K 합계(0~100)'],['wpi_total','WPI(0~19)'],['sss_total','SSS(0~12)'],['fs_total','섬유근통 중증도 FS = WPI+SSS'],['eq5d_profile','EQ-5D-5L 건강상태 프로파일(5자리)'],['fiqr_function','FIQR 기능(합/3)'],['fiqr_overall','FIQR 전반적 영향(합)'],['fiqr_symptoms','FIQR 증상(합/2)'],['fiqr_total','FIQR 총점(0~100)'],['psqi_global','PSQI 총점(0~21)'],['bmi','체질량지수 kg/m²'],['living_alone','1인 가구(1=혼자 삶, 0=동거인 있음)'],['married','배우자 있음(1=기혼, 0=미혼·사별·이혼·별거)'],['income_cat','월평균 가구소득 1~7(모름·무응답은 결측)']].forEach(function(x){rows.push({variable:x[0],label:x[1],values:'자동 계산',section:'점수'});});
  return rows;
}
function post(p){if(!CFG.endpoint)return Promise.reject(new Error('no endpoint'));return fetch(CFG.endpoint,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(p)});}
function flush(){var q=lsGet(LQ,[]);if(!q.length||!CFG.endpoint)return Promise.resolve();var rest=[];return q.reduce(function(pr,p){return pr.then(function(){return post(p).catch(function(){rest.push(p);});});},Promise.resolve()).then(function(){lsSet(LQ,rest);});}
function viewEnd(){
  var row=flat(),p={key:CFG.key,kind:'cohort_survey',row:row,codebook:codebook()};
  $app.innerHTML='<div class="wrap" style="text-align:center;padding-top:80px"><h1>설문에 응답해 주셔서 감사합니다.</h1><p class="sub" id="st">응답을 저장하고 있습니다…</p></div>';
  post(p).then(function(){localStorage.removeItem(LS);document.getElementById('st').innerHTML='응답이 저장되었습니다. 태블릿을 연구담당자에게 돌려주십시오.<div class="row mt" style="justify-content:center"><button class="btn sec" id="home">연구진 화면으로</button></div>';bindHome();})
  .catch(function(){var q=lsGet(LQ,[]);q.push(p);lsSet(LQ,q);localStorage.removeItem(LS);document.getElementById('st').innerHTML='네트워크 문제로 기기에 임시 저장했습니다. 연구진 화면에서 다시 전송할 수 있습니다.<div class="row mt" style="justify-content:center"><button class="btn sec" id="home">연구진 화면으로</button></div>';bindHome();});
  function bindHome(){document.getElementById('home').onclick=function(){R=null;viewStart();};}
}
flush();viewStart();
})();
