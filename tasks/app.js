(function(){
'use strict';
var CFG = window.TASK_CONFIG || {};
var $app = document.getElementById('app');
var LS_DRAFT = 'bpsppis_task_draft_v1', LS_QUEUE = 'bpsppis_task_queue_v1';

/* ---------- 공통 ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function pad(n,w){n=String(n);while(n.length<(w||2))n='0'+n;return n;}
function isoNow(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds())+'.'+pad(d.getMilliseconds(),3);}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms);});}
function lsGet(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var actx=null;
function beep(freq,dur){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();var o=actx.createOscillator(),g=actx.createGain();o.frequency.value=freq||880;o.connect(g);g.connect(actx.destination);g.gain.setValueAtTime(.25,actx.currentTime);o.start();o.stop(actx.currentTime+(dur||.15));}catch(e){}}

/* ---------- 세션 상태 ---------- */
var S = null;
function newSession(meta){
  return {meta:meta, events:[], trials:[], pressure:{ppt:[],target:null,blocks:[],stopped:null}, cyberball:{throws:[],check:null,debrief:null,dataUse:null}, motion:{sets:[]}, rest:{}, status:{}, sync:[]};
}
function save(){if(S)lsSet(LS_DRAFT,S);}
function ev(task,event,detail){
  var e={t_iso:isoNow(),t_epoch:Date.now(),t_perf:Math.round(performance.now()*10)/10,task:task,event:event,detail:detail==null?'':(typeof detail==='string'?detail:JSON.stringify(detail))};
  S.events.push(e);save();return e;
}
function trial(o){o.t_iso=isoNow();o.t_epoch=Date.now();S.trials.push(o);}

var TASKS=[
  {id:'rest',nm:'안정(Resting)',ds:'고정점 응시 5분'},
  {id:'pressure',nm:'압력 통증 자극',ds:'압통역치 3회, 20초 압박 × 4블록'},
  {id:'stroop',nm:'정서 스트룹',ds:'통증·중립 블록 각 3회, 약 5분'},
  {id:'nback',nm:'작업기억(2-back)',ds:'0-back·2-back 블록 각 3회, 약 5분'},
  {id:'cyber',nm:'사회적 배제(Cyberball)',ds:'포함 30회·배제 30회, 조작 확인, 사후설명'},
  {id:'motion',nm:'표준 동작',ds:'진단군별 동작 5회 × 2세트'}
];

/* ---------- 화면: 시작 ---------- */
function viewStart(){
  var draft=lsGet(LS_DRAFT,null), q=lsGet(LS_QUEUE,[]);
  var h='<div class="wrap"><div class="top"><a class="brand" href="../" style="text-decoration:none;display:flex;align-items:center;gap:10px"><img src="../assets/nmslab-logo.png" alt="NMS Lab" style="height:22px;width:auto">← BPS-PPIS</a><div class="brand">ver '+esc(CFG.version||'')+'</div></div>';
  h+='<h1>표준 과제 세션</h1><p class="sub">만성 척추통증 및 섬유근통 멀티모달 생체신호 코호트 · 부속 문서(파일 10) 표준 과제 프로토콜</p>';
  if(draft&&draft.meta){h+='<div class="card"><h2>진행 중인 세션이 있습니다</h2><p class="muted">'+esc(draft.meta.pid)+' · '+esc(draft.meta.wave)+' · 시작 '+esc(draft.meta.start)+'</p><div class="row mt"><button class="btn" id="resume">이어서 진행</button><button class="btn sec" id="discard">이 기기에서 지우기</button></div></div>';}
  if(q.length){h+='<div class="card"><h2>전송 대기 '+q.length+'건</h2><p class="muted">네트워크가 연결되면 다시 전송합니다.</p><div class="row mt"><button class="btn sec" id="flush">지금 다시 전송</button></div></div>';}
  h+='<div class="card"><h2>새 세션</h2><div class="grid2 mt">'+
    '<div><label class="f">가명ID (SP-001 또는 FM-001 형식)</label><input type="text" id="pid" placeholder="SP-001" autocomplete="off"></div>'+
    '<div><label class="f">측정 회차</label><select id="wave"><option value="S1">S1 기저</option><option value="F6">F6 6개월 추적</option><option value="F12">F12 12개월 추적</option></select></div>'+
    '<div><label class="f">측정자 1 (과제 진행·압력 자극)</label><input type="text" id="op1" placeholder="이니셜"></div>'+
    '<div><label class="f">측정자 2 (신호 모니터링·기록)</label><input type="text" id="op2" placeholder="이니셜"></div>'+
    '<div><label class="f">우세손</label><select id="hand"><option value="R">오른손 (자극: 왼손 엄지)</option><option value="L">왼손 (자극: 오른손 엄지)</option></select></div>'+
    '<div><label class="f">측정 거점</label><select id="site"><option>AI헬스케어 동구타워 1층 라이프로그센터</option><option>AI헬스케어 동구타워 3층 테스트베드</option><option>스마트케어빌리지</option></select></div>'+
  '</div><div id="err"></div><div class="row end mt"><button class="btn" id="go">세션 시작</button></div></div>';
  h+='<div class="card"><h3>사용 안내</h3><p class="muted">참여자용 모니터에 이 화면을 전체화면(F11 또는 ⌃⌘F)으로 띄우고, 컴퓨터 과제는 키보드로 응답합니다. 과제 중 Esc 키를 누르면 측정자 화면으로 돌아오며 중단 사유를 기록합니다. 모든 자료는 가명ID로만 저장되고, 세션 종료 시 서버로 전송되며 기기에도 백업 파일이 저장됩니다.</p></div></div>';
  $app.innerHTML=h;
  var g=function(id){return document.getElementById(id);};
  if(g('resume'))g('resume').onclick=function(){S=draft;viewHub();};
  if(g('discard'))g('discard').onclick=function(){if(g('discard').dataset.c){localStorage.removeItem(LS_DRAFT);viewStart();}else{g('discard').dataset.c=1;g('discard').textContent='한 번 더 누르면 지웁니다';}};
  if(g('flush'))g('flush').onclick=function(){flushQueue().then(viewStart);};
  g('go').onclick=function(){
    var pid=g('pid').value.trim().toUpperCase();
    if(!/^(SP|FM)-\d{3}$/.test(pid)){g('err').innerHTML='<div class="warn">가명ID는 SP-001 또는 FM-001 형식으로 입력해 주십시오.</div>';return;}
    if(!g('op1').value.trim()||!g('op2').value.trim()){g('err').innerHTML='<div class="warn">측정자 2인의 이니셜을 입력해 주십시오.</div>';return;}
    var num=parseInt(pid.slice(3),10);
    S=newSession({pid:pid,group:pid.slice(0,2),wave:g('wave').value,op1:g('op1').value.trim(),op2:g('op2').value.trim(),hand:g('hand').value,site:g('site').value,start:isoNow(),ua:navigator.userAgent,version:CFG.version||'',stroopFirst:(num%2===1?'pain':'neutral'),sessionKey:pid+'_'+g('wave').value+'_'+Date.now()});
    ev('session','start',S.meta);viewSync();
  };
}

/* ---------- 시각 대조 ---------- */
function viewSync(){
  var h='<div class="wrap"><h1>기기 시각 대조</h1><p class="sub">세션 시작 전 이 화면의 시각과 fNIRS·HRV 기록 앱·호흡 기록 PC의 시각을 비교해 차이를 기록합니다(SOP-07).</p>';
  h+='<div class="card" style="text-align:center"><div class="muted">이 기기의 현재 시각</div><div class="big clock" id="clk">--:--:--.---</div></div>';
  h+='<div class="card"><div class="grid2">'+
   ['fNIRS (NIRSIT Lite)','HRV 기록 앱 (Polar H10)','호흡 기록 PC (OpenSignals)','기타 기기'].map(function(n,i){return '<div><label class="f">'+n+' 시각 차이(초, 이 기기 기준 +/−)</label><input type="text" id="d'+i+'" placeholder="예: +0.4"></div>';}).join('')+
  '</div><div class="row end mt"><button class="btn" id="ok">기록하고 계속</button></div></div></div>';
  $app.innerHTML=h;
  var run=true;(function tick(){if(!run)return;var e=document.getElementById('clk');if(e)e.textContent=isoNow().slice(11);requestAnimationFrame(tick);})();
  document.getElementById('ok').onclick=function(){
    run=false;var names=['fnirs','hrv','resp','other'];var rec={};names.forEach(function(n,i){rec[n]=document.getElementById('d'+i).value.trim();});
    S.sync.push({t_iso:isoNow(),t_epoch:Date.now(),offsets:rec});ev('session','clock_sync',rec);viewHub();
  };
}

/* ---------- 허브 ---------- */
function viewHub(){
  var m=S.meta, next=null;
  TASKS.forEach(function(t){if(!next&&!S.status[t.id])next=t.id;});
  var h='<div class="wrap"><div class="top"><div class="brand">'+esc(m.pid)+' · '+esc(m.wave)+' · '+(m.group==='SP'?'만성 척추통증군':'섬유근통군')+'</div><div class="brand">측정자 '+esc(m.op1)+' / '+esc(m.op2)+'</div></div>';
  h+='<h1>과제 진행</h1><p class="sub">고정 순서로 시행하고 과제 사이 1~2분 휴식합니다. 각 과제 시작 시 fNIRS 기록에 이벤트 마커를 입력해 주십시오.</p>';
  h+='<div class="card list">';
  TASKS.forEach(function(t,i){
    var st=S.status[t.id], pill=st?(st.state==='done'?'<span class="pill done">완료</span>':'<span class="pill skip">'+(st.state==='skip'?'생략':'중단')+'</span>'):(t.id===next?'<span class="pill now">다음</span>':'<span class="pill">대기</span>');
    h+='<div class="it"><div><div class="nm">'+(i+1)+'. '+t.nm+'</div><div class="ds">'+t.ds+(st&&st.reason?' · 사유: '+esc(st.reason):'')+'</div></div><div class="row">'+pill+
      (t.id===next?' <button class="btn sm" data-go="'+t.id+'">시작</button> <button class="btn sm sec" data-skip="'+t.id+'">생략</button>':(st?' <button class="btn sm sec" data-go="'+t.id+'">다시</button>':''))+'</div></div>';
  });
  h+='</div><div class="row end mt"><button class="btn '+(next?'sec':'green')+'" id="fin">세션 종료 및 전송</button></div></div>';
  $app.innerHTML=h;
  [].forEach.call(document.querySelectorAll('[data-go]'),function(b){b.onclick=function(){startTask(b.dataset.go);};});
  [].forEach.call(document.querySelectorAll('[data-skip]'),function(b){b.onclick=function(){reasonDialog('생략 사유',function(r){S.status[b.dataset.skip]={state:'skip',reason:r};ev(b.dataset.skip,'skip',r);save();viewHub();});};});
  document.getElementById('fin').onclick=viewFinish;
}
function reasonDialog(title,cb){
  var h='<div class="wrap"><h1>'+esc(title)+'</h1><div class="card"><label class="f">사유</label><select id="rs"><option>대상자 요청</option><option>통증 증가</option><option>어지러움·불편 호소</option><option>피부 이상</option><option>장비 이상</option><option>신호 품질 미달</option><option>시간 부족</option><option>기타</option></select><label class="f mt">추가 기록</label><input type="text" id="rt"><div class="row end mt"><button class="btn" id="ok">기록</button></div></div></div>';
  $app.innerHTML=h;document.getElementById('ok').onclick=function(){var r=document.getElementById('rs').value;var t=document.getElementById('rt').value.trim();cb(t?r+' - '+t:r);};
}
function finishTask(id,state,reason){S.status[id]={state:state,reason:reason||'',t_iso:isoNow()};ev(id,'task_'+state,reason||'');save();exitStage();viewHub();}
function startTask(id){({rest:taskRest,pressure:taskPressure,stroop:taskStroop,nback:taskNback,cyber:taskCyber,motion:taskMotion})[id]();}

/* ---------- 참여자 화면(전체화면) ---------- */
var stageEl=null, abortFlag=false, keyHandler=null;
function enterStage(dark){
  abortFlag=false;
  try{if(document.activeElement)document.activeElement.blur();}catch(e){}
  stageEl=document.createElement('div');stageEl.className='stage'+(dark?' dark':'');document.body.appendChild(stageEl);
  var e=document.createElement('div');e.className='esc';e.textContent='Esc: 측정자 화면';stageEl.appendChild(e);
  try{if(document.documentElement.requestFullscreen&&!document.fullscreenElement)document.documentElement.requestFullscreen();}catch(err){}
  return stageEl;
}
function exitStage(){if(stageEl){stageEl.remove();stageEl=null;}keyHandler=null;try{if(document.fullscreenElement)document.exitFullscreen();}catch(e){}}
function stageHTML(html){if(!stageEl)return;var k=stageEl.querySelector('.esc');stageEl.innerHTML=html;if(k)stageEl.appendChild(k);}
document.addEventListener('keydown',function(e){
  if(stageEl&&(e.key===' '||e.code==='Space')&&!(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName)))e.preventDefault();
  if(e.key==='Escape'&&stageEl&&!abortFlag){abortFlag=true;return;}
  if(keyHandler)keyHandler(e);
});
function waitKey(keys){return new Promise(function(res,rej){var iv=setInterval(function(){if(abortFlag){clearInterval(iv);keyHandler=null;rej(new Error('ABORT'));}},100);keyHandler=function(e){if(keys.indexOf(e.key.toLowerCase())>=0||keys.indexOf(e.code)>=0){clearInterval(iv);keyHandler=null;res(e.key.toLowerCase());}};});}
function checkAbort(){if(abortFlag)throw new Error('ABORT');}
async function fixation(sec,task,label){
  stageHTML('<div class="fix">+</div>');ev(task,'fixation_start',label||'');
  var end=performance.now()+sec*1000;while(performance.now()<end){checkAbort();await sleep(50);}
  ev(task,'fixation_end',label||'');
}
async function instr(html){stageHTML('<div class="inst">'+html+'<small>준비되면 스페이스바를 눌러 시작합니다.</small></div>');await waitKey([' ','space']);}
function abortTo(id){return function(err){if(err&&err.message==='ABORT'){exitStage();reasonDialog('과제 중단 사유',function(r){finishTask(id,'stop',r);});}else{console.error(err);exitStage();finishTask(id,'stop','프로그램 오류: '+(err&&err.message));}};}
function markerCue(task){beep(1046,.2);ev(task,'marker_cue','fNIRS 이벤트 마커 입력 시점');}

/* ---------- 1. 안정 ---------- */
function taskRest(){
  var h='<div class="wrap"><h1>안정(Resting)</h1><p class="sub">편안히 등받이에 기대어 앉아 눈을 뜬 채 화면 중앙의 고정점을 5분간 바라보게 합니다. 말하기, 몸 움직이기, 졸기를 삼가도록 안내합니다.</p><div class="card"><div class="row end"><button class="btn sec" id="bk">돌아가기</button><button class="btn" id="go">시작 (fNIRS 마커 입력)</button></div></div></div>';
  $app.innerHTML=h;document.getElementById('bk').onclick=viewHub;
  document.getElementById('go').onclick=function(){
    enterStage(false);markerCue('rest');ev('rest','task_start','');
    fixation(300,'rest','rest_5min').then(function(){beep(660,.3);finishTask('rest','done');}).catch(abortTo('rest'));
  };
}

/* ---------- 2. 압력 통증 자극 ---------- */
function taskPressure(){
  var P=S.pressure; P.ppt=[]; P.blocks=[]; P.target=null; P.stopped=null;
  var thumb=S.meta.hand==='R'?'왼손':'오른손';
  ev('pressure','task_start','site='+thumb+' 엄지손톱 바닥면');markerCue('pressure');
  stepPPT(0);
  function hdr(t){return '<div class="wrap"><div class="top"><div class="brand">'+esc(S.meta.pid)+' · 압력 통증 자극 · 자극 부위: 비우세측('+thumb+') 엄지손톱 바닥면</div><button class="btn sm red" id="stop">즉시 중단</button></div><h1>'+t+'</h1>';}
  function bindStop(){var b=document.getElementById('stop');if(b)b.onclick=function(){clearInterval(window.__pt);reasonDialog('압력 자극 중단 사유',function(r){P.stopped=r;finishTask('pressure','stop',r);});};}
  function stepPPT(i){
    if(i>=3)return stepTarget();
    var h=hdr('압통역치 '+(i+1)+'/3')+'<p class="sub">약 1 kg/cm²/s(다이얼 1 kg/s)로 일정하게 가압하고, 대상자가 처음 통증을 느껴 “네”라고 하면 즉시 해제합니다. 10 kg에 도달하면 즉시 해제합니다. 중단 신호(손 들기 또는 “그만”)는 자극 시작 전에 연습시킵니다.</p>'+
      '<div class="card"><label class="f">다이얼 값(kg, 소수 첫째 자리)</label><input type="number" id="v" step="0.1" min="0" max="10" inputmode="decimal"><label class="row mt"><input type="checkbox" id="cap"> 10 kg에 도달해 해제함(역치 10 kg/cm² 이상)</label><div id="w"></div><div class="row end mt"><button class="btn" id="ok">기록</button></div></div>'+
      (i>0?'<div class="card" style="text-align:center"><div class="muted">다음 측정까지 휴식</div><div class="big" id="cd">30</div></div>':'')+'</div>';
    $app.innerHTML=h;bindStop();
    if(i>0){var t0=Date.now();clearInterval(window.__pt);window.__pt=setInterval(function(){var r=Math.max(0,30-Math.floor((Date.now()-t0)/1000));var e=document.getElementById('cd');if(e)e.textContent=r;if(r===0){clearInterval(window.__pt);beep(880,.15);}},250);}
    document.getElementById('ok').onclick=function(){
      var cap=document.getElementById('cap').checked, v=parseFloat(document.getElementById('v').value);
      if(cap)v=10;
      if(!(v>=0&&v<=10)){document.getElementById('w').innerHTML='<div class="warn">0~10 kg 범위의 값을 입력해 주십시오.</div>';return;}
      clearInterval(window.__pt);
      P.ppt.push({trial:i+1,kg:Math.round(v*10)/10,cap:cap,t_iso:isoNow()});ev('pressure','ppt_'+(i+1),{kg:v,cap:cap});trial({task:'pressure',phase:'ppt',trial:i+1,value:v,cap:cap?1:0});
      stepPPT(i+1);
    };
  }
  function stepTarget(){
    var mean=P.ppt.reduce(function(a,b){return a+b.kg;},0)/P.ppt.length; mean=Math.round(mean*100)/100;
    var anyCap=P.ppt.some(function(x){return x.cap;});
    var near=mean>=9;
    var h=hdr('자극 강도 설정')+'<div class="card"><div class="muted">압통역치 평균</div><div class="big">'+mean.toFixed(2)+' <span class="mid">kg/cm²</span></div><p class="muted">'+P.ppt.map(function(x){return x.trial+'회 '+x.kg.toFixed(1)+(x.cap?'(상한)':'');}).join(' · ')+'</p>'+
      (near||anyCap?'<div class="warn">역치가 상한(10 kg/cm²)에 근접했습니다. 프로토콜에 따라 자극 블록을 생략합니다.</div><div class="row end mt"><button class="btn" id="skipb">자극 블록 생략하고 종료</button></div>':
      '<p class="sub">역치를 기준으로 대상자가 보고하는 통증이 0~10점 중 약 4~5점이 되는 압력을 찾아 입력합니다. 10 kg을 넘을 수 없습니다.</p><label class="f mt">목표 압력(kg)</label><input type="number" id="tg" step="0.1" min="0" max="10"><label class="f mt">그 압력에서 대상자가 보고한 NRS</label><input type="number" id="tn" min="0" max="10" step="1"><div id="w"></div><div class="row end mt"><button class="btn" id="ok">블록 시작 준비</button></div>')+'</div></div>';
    $app.innerHTML=h;bindStop();P.pptMean=mean;ev('pressure','ppt_mean',mean);
    if(near||anyCap){document.getElementById('skipb').onclick=function(){P.target=null;ev('pressure','blocks_skipped','threshold near cap');finishTask('pressure','done','역치 상한 근접, 자극 블록 생략');};return;}
    document.getElementById('ok').onclick=function(){
      var tg=parseFloat(document.getElementById('tg').value), tn=parseInt(document.getElementById('tn').value,10);
      if(!(tg>0&&tg<=10)||!(tn>=0&&tn<=10)){document.getElementById('w').innerHTML='<div class="warn">목표 압력(0~10 kg)과 NRS(0~10)를 입력해 주십시오.</div>';return;}
      P.target={kg:tg,nrs:tn};ev('pressure','target',P.target);stepBlock(0);
    };
  }
  function stepBlock(b){
    if(b>=4){ev('pressure','task_end','');return finishTask('pressure','done');}
    var h=hdr('자극 블록 '+(b+1)+'/4')+'<div class="card" style="text-align:center"><div class="muted" id="ph">준비</div><div class="big" id="cd">20</div><p class="muted">목표 압력 '+P.target.kg.toFixed(1)+' kg · 측정자가 다이얼을 보며 목표 압력을 유지</p><div class="row mt" style="justify-content:center"><button class="btn" id="go">압박 시작</button></div></div>'+
      '<div class="card" id="nrsc" style="display:none"><h3>압박 직후 통증 NRS(0~10)</h3><div class="nrs">'+[0,1,2,3,4,5,6,7,8,9,10].map(function(n){return '<button data-n="'+n+'">'+n+'</button>';}).join('')+'</div><div id="w"></div></div></div>';
    $app.innerHTML=h;bindStop();
    document.getElementById('go').onclick=function(){
      var btn=this;btn.disabled=true;beep(988,.2);var t0=Date.now();var blk={block:b+1,start_iso:isoNow(),start_epoch:t0};ev('pressure','press_on',{block:b+1});
      document.getElementById('ph').textContent='압박 중';
      clearInterval(window.__pt);window.__pt=setInterval(function(){var r=Math.max(0,20-Math.floor((Date.now()-t0)/1000));document.getElementById('cd').textContent=r;if(r===0){clearInterval(window.__pt);beep(523,.4);blk.end_iso=isoNow();blk.end_epoch=Date.now();ev('pressure','press_off',{block:b+1});document.getElementById('ph').textContent='해제';document.getElementById('nrsc').style.display='block';}},200);
      [].forEach.call(document.querySelectorAll('.nrs button'),function(x){x.onclick=function(){
        var n=parseInt(x.dataset.n,10);blk.nrs=n;P.blocks.push(blk);ev('pressure','block_nrs',{block:b+1,nrs:n});trial({task:'pressure',phase:'block',trial:b+1,value:n,target_kg:P.target.kg});
        if(n>=7){P.stopped='NRS 7점 이상';finishTask('pressure','stop','NRS 7점 이상 보고');return;}
        if(b===3){stepBlock(4);return;}
        restThen(b+1);
      };});
    };
  }
  function restThen(nb){
    var h=hdr('휴식')+'<div class="card" style="text-align:center"><div class="muted">다음 블록까지</div><div class="big" id="cd">30</div><div class="row mt" style="justify-content:center"><button class="btn sec" id="nx" disabled>다음 블록</button></div></div></div>';
    $app.innerHTML=h;bindStop();var t0=Date.now();ev('pressure','rest_start',{before_block:nb+1});
    clearInterval(window.__pt);window.__pt=setInterval(function(){var r=Math.max(0,30-Math.floor((Date.now()-t0)/1000));var e=document.getElementById('cd');if(e)e.textContent=r;if(r===0){clearInterval(window.__pt);beep(880,.15);var n=document.getElementById('nx');n.disabled=false;n.className='btn';}},250);
    document.getElementById('nx').onclick=function(){stepBlock(nb);};
  }
}

/* ---------- 3. 정서 스트룹 ---------- */
var PAIN_W=['통증','고통','아픔','쑤심','저림','결림','경련','마비','부상','상처','염증','두통','요통','찌릿함','뻐근함','따가움','괴로움','욱신거림','화끈거림','시큰거림'];
var NEU_W=['책상','의자','창문','연필','달력','수건','접시','우산','냄비','시계','거울','공책','계단','바구니','지우개','주전자','도화지','텔레비전','오토바이','크레파스'];
var COLORS=[{k:'d',nm:'빨강',c:'#e5241b'},{k:'f',nm:'파랑',c:'#1f5fd6'},{k:'j',nm:'초록',c:'#14915a'},{k:'k',nm:'노랑',c:'#e3b505'}];
function keysHTML(){return '<div class="keys">'+COLORS.map(function(c){return '<div class="key" style="color:'+c.c+'"><b>'+c.k.toUpperCase()+'</b>'+c.nm+'</div>';}).join('')+'</div>';}
function colorSeq(n){var a=[];for(var i=0;i<n;i++)a.push(COLORS[i%4]);return shuffle(a);}
async function stroopTrial(word,col,blockId,cond,idx,practice){
  checkAbort();
  stageHTML('<div class="word" style="color:'+col.c+'">'+esc(word)+'</div>');
  var t0=performance.now(),resp=null,rt=null;
  keyHandler=function(e){var k=e.key.toLowerCase();if(resp===null&&['d','f','j','k'].indexOf(k)>=0){resp=k;rt=Math.round((performance.now()-t0)*10)/10;}};
  while(performance.now()-t0<1500){checkAbort();await sleep(5);}
  stageHTML('');
  while(performance.now()-t0<2000){checkAbort();await sleep(5);}
  keyHandler=null;
  var r={task:'stroop',phase:practice?'practice':'main',block:blockId,cond:cond,trial:idx,word:word,color:col.nm,key:resp||'',correct:resp===col.k?1:0,rt:rt==null?'':rt};
  trial(r);return r;
}
function taskStroop(){
  var first=S.meta.stroopFirst;
  var h='<div class="wrap"><h1>정서 스트룹</h1><p class="sub">통증 단어 블록과 중립 단어 블록(블록당 16시행, 약 32초)을 교대로 각 3회, 블록 앞뒤와 사이 고정점 20초. 첫 블록: <b>'+(first==='pain'?'통증 단어':'중립 단어')+'</b>(가명ID 번호로 교차 배정).</p><div class="card"><p class="muted">키보드 D·F·J·K에 빨강·파랑·초록·노랑 색 스티커를 붙이고, 양손 검지·중지를 올려 두게 합니다.</p><div class="row end mt"><button class="btn sec" id="bk">돌아가기</button><button class="btn" id="go">시작</button></div></div></div>';
  $app.innerHTML=h;document.getElementById('bk').onclick=viewHub;
  document.getElementById('go').onclick=function(){
    enterStage(false);ev('stroop','task_start','first='+first);
    (async function(){
      await instr('화면에 단어가 여러 가지 색으로 나타납니다.<br>단어의 뜻과 상관없이 <b>글자 색</b>에 해당하는 키를 최대한 빠르고 정확하게 눌러 주십시오.'+keysHTML());
      var pc=colorSeq(12);for(var i=0;i<12;i++){await stroopTrial('XXXX',pc[i],0,'practice',i+1,true);}
      await instr('연습이 끝났습니다. 이제 본 과제를 시작합니다.<br>화면 가운데 + 표시가 나오면 그것을 바라보며 기다려 주십시오.'+keysHTML());
      markerCue('stroop');ev('stroop','main_start','');
      var order=[];for(var b=0;b<6;b++){var isPain=(b%2===0)===(first==='pain');order.push(isPain?'pain':'neutral');}
      await fixation(20,'stroop','pre');
      for(var bi=0;bi<6;bi++){
        var cond=order[bi],words=shuffle(cond==='pain'?PAIN_W:NEU_W).slice(0,16),cols=colorSeq(16);
        ev('stroop','block_start',{block:bi+1,cond:cond});
        for(var t=0;t<16;t++){await stroopTrial(words[t],cols[t],bi+1,cond,t+1,false);}
        ev('stroop','block_end',{block:bi+1,cond:cond});
        await fixation(20,'stroop',bi<5?'between':'post');
      }
      stageHTML('<div class="inst">수고하셨습니다.</div>');beep(660,.3);await sleep(1500);
      ev('stroop','task_end','');finishTask('stroop','done');
    })().catch(abortTo('stroop'));
  };
}

/* ---------- 4. 2-back ---------- */
function nbackSeq(n,targets,mode){
  for(var tries=0;tries<500;tries++){
    var s=[],tpos=shuffle(Array.from({length:n-(mode==='2'?2:0)},function(_,i){return i+(mode==='2'?2:0);})).slice(0,targets).sort(function(a,b){return a-b;});
    var ok=true;
    for(var i=0;i<n;i++){
      var isT=tpos.indexOf(i)>=0,d;
      if(mode==='0'){d=isT?3:[1,2,4,5,6,7,8,9][Math.floor(Math.random()*8)];}
      else{if(isT){d=s[i-2];}else{var c=[1,2,3,4,5,6,7,8,9].filter(function(x){return (i<2||x!==s[i-2])&&(i<1||x!==s[i-1]);});d=c[Math.floor(Math.random()*c.length)];}}
      s.push(d);
    }
    var cnt=0;for(var j=0;j<n;j++){if(mode==='0'?s[j]===3:(j>=2&&s[j]===s[j-2]))cnt++;}
    if(cnt===targets&&ok)return s;
  }
  return null;
}
async function nbackRun(seq,mode,blockId,practice){
  var correct=0;
  for(var i=0;i<seq.length;i++){
    checkAbort();
    var isT=mode==='0'?seq[i]===3:(i>=2&&seq[i]===seq[i-2]);
    stageHTML('<div class="digit">'+seq[i]+'</div>');
    var t0=performance.now(),resp=null,rt=null;
    keyHandler=function(e){var k=e.key.toLowerCase();if(resp===null&&(k==='f'||k==='j')){resp=k;rt=Math.round((performance.now()-t0)*10)/10;}};
    while(performance.now()-t0<500){checkAbort();await sleep(5);}
    stageHTML('');
    while(performance.now()-t0<2500){checkAbort();await sleep(5);}
    keyHandler=null;
    var ok=(isT&&resp==='j')||(!isT&&resp==='f');if(ok)correct++;
    trial({task:'nback',phase:practice?'practice':'main',block:blockId,cond:mode+'-back',trial:i+1,stim:seq[i],target:isT?1:0,key:resp||'',correct:ok?1:0,rt:rt==null?'':rt});
  }
  return correct/seq.length;
}
function taskNback(){
  var h='<div class="wrap"><h1>작업기억(2-back)</h1><p class="sub">2-back 블록과 대조 블록(0-back)을 교대로 각 3회. 블록당 12시행(목표 자극 4회, 약 30초), 자극 500 ms + 빈 화면 2,000 ms, 블록 앞뒤와 사이 고정점 20초.</p><div class="card"><p class="muted">응답 키: 같으면 J(오른쪽), 다르면 F(왼쪽).</p><div class="row end mt"><button class="btn sec" id="bk">돌아가기</button><button class="btn" id="go">시작</button></div></div></div>';
  $app.innerHTML=h;document.getElementById('bk').onclick=viewHub;
  var K='<div class="keys"><div class="key"><b>F</b>다르다</div><div class="key"><b>J</b>같다</div></div>';
  document.getElementById('go').onclick=function(){
    enterStage(false);ev('nback','task_start','');
    (async function(){
      await instr('<b>0-back</b>: 숫자 <b>3</b>이 나오면 J, 다른 숫자가 나오면 F를 누릅니다.'+K);
      await nbackRun(nbackSeq(10,3,'0'),'0',0,true);
      var acc=0,rep=0;
      do{
        await instr('<b>2-back</b>: 지금 나온 숫자가 <b>두 번 앞</b>의 숫자와 같으면 J, 다르면 F를 누릅니다.<br><small style="margin-top:8px">예: 4 → 7 → <b>4</b> (같음, J)</small>'+K);
        acc=await nbackRun(nbackSeq(10,3,'2'),'2',0,true);ev('nback','practice_2back_acc',acc);rep++;
      }while(acc<0.6&&rep<2);
      await instr('이제 본 과제를 시작합니다. 각 블록 시작 전에 어떤 과제인지 화면에 안내됩니다.'+K);
      markerCue('nback');ev('nback','main_start','');
      await fixation(20,'nback','pre');
      for(var b=0;b<6;b++){
        var mode=b%2===0?'0':'2';
        stageHTML('<div class="inst"><b>'+(mode==='0'?'0-back: 3이 나오면 J':'2-back: 두 번 앞과 같으면 J')+'</b></div>');await sleep(2000);
        ev('nback','block_start',{block:b+1,cond:mode+'-back'});
        await nbackRun(nbackSeq(12,4,mode),mode,b+1,false);
        ev('nback','block_end',{block:b+1,cond:mode+'-back'});
        await fixation(20,'nback',b<5?'between':'post');
      }
      stageHTML('<div class="inst">수고하셨습니다.</div>');beep(660,.3);await sleep(1500);
      ev('nback','task_end','');finishTask('nback','done');
    })().catch(abortTo('nback'));
  };
}

/* ---------- 5. Cyberball ---------- */
function taskCyber(){
  var C=S.cyberball;C.throws=[];C.check=null;C.debrief=null;C.dataUse=null;
  var h='<div class="wrap"><h1>사회적 배제(Cyberball)</h1><p class="sub">포함 30회 → 배제 30회 던지기를 별도 안내 없이 연속 진행합니다. 포함 조건에서 대상자는 약 3분의 1을 받고, 배제 조건에서는 처음 2회만 받습니다. 이후 조작 확인 문항과 사후설명을 시행합니다.</p><div class="card"><p class="muted">안내 문구: “화면 속 다른 두 참가자와 온라인으로 공을 주고받는 게임입니다. 공을 받으면 던지고 싶은 사람을 클릭해 주십시오.”</p><div class="row end mt"><button class="btn sec" id="bk">돌아가기</button><button class="btn" id="go">시작</button></div></div></div>';
  $app.innerHTML=h;document.getElementById('bk').onclick=viewHub;
  document.getElementById('go').onclick=function(){
    var st=enterStage(false);st.classList.add('cur');ev('cyber','task_start','');
    (async function(){
      stageHTML('<div class="inst">다른 참가자와 연결하고 있습니다…</div>');await sleep(2500+Math.random()*1500);
      await instr('두 명의 참가자와 연결되었습니다.<br>공을 받으면 공을 던질 사람을 마우스로 클릭해 주십시오.<br>게임에서 이기고 지는 것은 없습니다. 게임하는 동안 다른 참가자들을 떠올려 보십시오.');
      markerCue('cyber');
      stageHTML('<div class="cb" id="cb"><div class="pl" id="p1" style="left:4%;top:6%"><div class="av">🙂</div><div class="nm">참가자 A</div></div><div class="pl" id="p2" style="right:4%;top:6%"><div class="av">🙂</div><div class="nm">참가자 B</div></div><div class="pl me" id="p0" style="left:calc(50% - 66px);bottom:2%"><div class="av">🙂</div><div class="nm">나</div></div><div class="ball" id="ball"></div></div>');
      var pos={},cb=document.getElementById('cb'),ball=document.getElementById('ball');
      ['p0','p1','p2'].forEach(function(id){var e=document.getElementById(id),r=e.getBoundingClientRect(),c=cb.getBoundingClientRect();pos[id]={x:r.left-c.left+r.width/2-15,y:r.top-c.top+80};});
      function place(id){ball.style.left=pos[id].x+'px';ball.style.top=pos[id].y+'px';}
      ball.style.transition='none';place('p1');await sleep(50);ball.style.transition='';
      var holder='p1',n=0,phase='inclusion',excluded=0;
      ev('cyber','phase_start','inclusion');
      while(n<60){
        checkAbort();
        if(n===30){phase='exclusion';ev('cyber','phase_start','exclusion');}
        var to;
        if(holder==='p0'){
          to=await new Promise(function(res){['p1','p2'].forEach(function(id){var e=document.getElementById(id);e.classList.add('can');e.onclick=function(){['p1','p2'].forEach(function(x){var q=document.getElementById(x);q.classList.remove('can');q.onclick=null;});res(id);};});var iv=setInterval(function(){if(abortFlag){clearInterval(iv);res(null);}},100);});
          checkAbort();
        }else{
          await sleep(700+Math.random()*1800);checkAbort();
          var other=holder==='p1'?'p2':'p1';
          if(phase==='inclusion'){to=Math.random()<0.5?'p0':other;}
          else{to=(excluded<2)?'p0':other; if(to==='p0')excluded++;}
        }
        C.throws.push({n:n+1,phase:phase,from:holder,to:to,t_iso:isoNow(),t_epoch:Date.now()});
        trial({task:'cyber',phase:phase,trial:n+1,from:holder,to:to});
        place(to);await sleep(950);holder=to;n++;
      }
      ev('cyber','game_end','');
      var recv=C.throws.filter(function(t){return t.to==='p0';});
      ev('cyber','received',{inclusion:recv.filter(function(t){return t.phase==='inclusion';}).length,exclusion:recv.filter(function(t){return t.phase==='exclusion';}).length});
      // 조작 확인
      var ans={pct:null,ignored:null,excluded:null};
      stageHTML('<div class="inst" style="font-size:20px;text-align:left;max-width:720px">'+
        '<b>게임에 대한 질문입니다.</b><h3 style="margin-top:22px">① 전체 던지기 중 내가 공을 받은 비율은 대략 몇 %였습니까? (0~100)</h3><input type="number" id="pct" min="0" max="100" style="max-width:200px">'+
        '<h3 style="margin-top:20px">② 나는 무시당했다.</h3><div class="lik" data-q="ignored">'+likBtns()+'</div>'+
        '<h3 style="margin-top:20px">③ 나는 배제되었다.</h3><div class="lik" data-q="excluded">'+likBtns()+'</div>'+
        '<div id="w"></div><div class="row end mt"><button class="btn" id="ok">제출</button></div></div>');
      [].forEach.call(stageEl.querySelectorAll('.lik'),function(g){[].forEach.call(g.querySelectorAll('button'),function(b){b.onclick=function(){[].forEach.call(g.querySelectorAll('button'),function(x){x.classList.remove('on');});b.classList.add('on');ans[g.dataset.q]=parseInt(b.dataset.v,10);};});});
      await new Promise(function(res){document.getElementById('ok').onclick=function(){var p=parseFloat(document.getElementById('pct').value);if(!(p>=0&&p<=100)||ans.ignored==null||ans.excluded==null){document.getElementById('w').innerHTML='<div class="warn">세 문항 모두 응답해 주십시오.</div>';return;}ans.pct=p;res();};});
      C.check=ans;ev('cyber','manipulation_check',ans);trial({task:'cyber',phase:'check',pct:ans.pct,ignored:ans.ignored,excluded:ans.excluded});
      exitStage();
      // 사후설명(측정자 화면)
      var h='<div class="wrap"><h1>사후설명</h1><p class="sub">아래 사후설명문을 읽어 드리고 질문에 답한 뒤, 이 과제 자료의 사용 여부를 대상자가 선택하게 합니다. 불쾌감이 남아 있으면 회복될 때까지 휴식합니다.</p><div class="card note" style="font-size:15px;line-height:1.75">방금 하신 공 주고받기 게임에서 다른 두 참가자는 실제 사람이 아니라 컴퓨터 프로그램이었습니다. 게임의 후반부에 공을 적게 받도록 미리 정해져 있었으며, 이는 귀하의 행동이나 특성과 전혀 관계가 없습니다. 모든 참여자가 같은 방식으로 게임을 합니다. 이 과제는 사회적으로 소외되는 상황에서 뇌 혈류와 심박이 어떻게 반응하는지 알아보기 위한 것이며, 결과를 정확히 얻기 위해 시작 전에는 이 내용을 말씀드리지 못했습니다. 혹시 불쾌하셨다면 양해 부탁드립니다. 이 과제의 자료를 연구에 사용하는 것을 원하지 않으시면 지금 말씀해 주십시오. 그 경우 이 과제의 자료만 파기하며, 다른 참여에는 아무런 영향이 없습니다. 이 내용은 아직 참여하지 않은 분들께 알려지지 않도록 협조 부탁드립니다.</div>'+
        '<div class="card"><label class="row"><input type="checkbox" id="done"> 사후설명을 완료하고 질문에 답함</label><div class="row mt"><label class="row"><input type="radio" name="use" value="agree"> 이 과제 자료 사용에 동의함</label><label class="row"><input type="radio" name="use" value="destroy"> 이 과제 자료 파기를 원함</label></div><div id="w"></div><div class="row end mt"><button class="btn" id="ok">기록</button></div></div></div>';
      $app.innerHTML=h;
      document.getElementById('ok').onclick=function(){
        var u=document.querySelector('input[name=use]:checked');
        if(!document.getElementById('done').checked||!u){document.getElementById('w').innerHTML='<div class="warn">사후설명 완료와 자료 사용 여부를 확인해 주십시오.</div>';return;}
        C.debrief=isoNow();C.dataUse=u.value;ev('cyber','debrief',{dataUse:u.value});
        if(u.value==='destroy'){C.throws=[];C.check=null;S.trials=S.trials.filter(function(t){return t.task!=='cyber';});ev('cyber','data_destroyed','participant request');}
        finishTask('cyber','done',u.value==='destroy'?'자료 파기 요청':'');
      };
    })().catch(abortTo('cyber'));
  };
}
function likBtns(){return ['1 전혀 아니다','2','3','4','5 매우 그렇다'].map(function(t,i){return '<button data-v="'+(i+1)+'">'+t+'</button>';}).join('');}

/* ---------- 6. 표준 동작 ---------- */
function taskMotion(){
  var SP=S.meta.group==='SP';
  var sets=SP?[{nm:'체간 굴곡',inst:'앉은 자세에서 몸통을 앞으로 숙였다가 돌아옵니다.'},{nm:'체간 회전(좌우 교대)',inst:'앉은 자세에서 몸통을 한쪽으로 돌렸다가 돌아오고, 다음에는 반대쪽으로 돌립니다.'}]
            :[{nm:'양팔 들어올리기 1세트',inst:'앉은 자세에서 양팔을 앞쪽으로 머리 위까지 들어 올렸다가 내립니다.'},{nm:'양팔 들어올리기 2세트',inst:'앉은 자세에서 양팔을 앞쪽으로 머리 위까지 들어 올렸다가 내립니다.'}];
  S.motion.sets=[];
  ev('motion','task_start',SP?'SP':'FM');
  var pre=null;
  step0();
  function hdr(t){return '<div class="wrap"><div class="top"><div class="brand">'+esc(S.meta.pid)+' · 표준 동작 · '+(SP?'만성 척추통증군':'섬유근통군')+'</div><button class="btn sm red" id="stop">즉시 중단</button></div><h1>'+t+'</h1>';}
  function bindStop(){document.getElementById('stop').onclick=function(){clearInterval(window.__mt);reasonDialog('동작 중단 사유',function(r){finishTask('motion','stop',r);});};}
  function nrsCard(title){return '<div class="card"><h3>'+title+'</h3><div class="nrs">'+[0,1,2,3,4,5,6,7,8,9,10].map(function(n){return '<button data-n="'+n+'">'+n+'</button>';}).join('')+'</div></div>';}
  function onNRS(cb){[].forEach.call(document.querySelectorAll('.nrs button'),function(b){b.onclick=function(){cb(parseInt(b.dataset.n,10));};});}
  function step0(){
    $app.innerHTML=hdr('과제 시작 전 통증')+'<p class="sub">통증이 없는 범위에서 편안히 갈 수 있는 끝까지 움직이게 하고, 통증이 커지면 즉시 멈추도록 안내합니다. 동작 중 fNIRS 캡이 밀리지 않도록 머리 움직임을 최소화합니다.</p>'+nrsCard('현재 통증 NRS(0~10)')+'</div>';
    bindStop();onNRS(function(n){pre=n;ev('motion','nrs_pre',n);trial({task:'motion',phase:'pre',trial:0,value:n});markerCue('motion');runSet(0);});
  }
  function runSet(i){
    if(i>=sets.length){ev('motion','task_end','');return finishTask('motion','done');}
    var st=sets[i];
    $app.innerHTML=hdr((i+1)+'세트: '+st.nm)+'<div class="card" style="text-align:center"><p class="muted">'+st.inst+'</p><div class="big" id="ph">준비</div><div class="mid" id="rp">0 / 5</div><p class="muted">메트로놈: 높은 음 동작 2초, 낮은 음 복귀 2초</p><div class="row mt" style="justify-content:center"><button class="btn" id="go">시작</button></div></div></div>';
    bindStop();
    document.getElementById('go').onclick=function(){
      this.disabled=true;var rec={set:i+1,name:st.nm,start_iso:isoNow(),start_epoch:Date.now()};ev('motion','set_start',{set:i+1,name:st.nm});
      var t0=Date.now(),lastHalf=-1;
      clearInterval(window.__mt);window.__mt=setInterval(function(){
        var el=(Date.now()-t0)/1000,half=Math.floor(el/2);
        if(half!==lastHalf&&half<10){lastHalf=half;var mv=half%2===0;beep(mv?988:587,.12);document.getElementById('ph').textContent=mv?'동작':'복귀';document.getElementById('rp').textContent=(Math.floor(half/2)+1)+' / 5';}
        if(el>=20){clearInterval(window.__mt);rec.end_iso=isoNow();rec.end_epoch=Date.now();ev('motion','set_end',{set:i+1});afterSet(i,rec);}
      },50);
    };
  }
  function afterSet(i,rec){
    $app.innerHTML=hdr((i+1)+'세트 직후')+nrsCard('세트 직후 통증 NRS(0~10)')+'</div>';bindStop();
    onNRS(function(n){rec.nrs=n;S.motion.sets.push(rec);ev('motion','nrs_post',{set:i+1,nrs:n});trial({task:'motion',phase:'post',trial:i+1,value:n,name:rec.name});
      if(i===sets.length-1)return runSet(i+1);
      $app.innerHTML=hdr('휴식')+'<div class="card" style="text-align:center"><div class="muted">다음 세트까지</div><div class="big" id="cd">30</div><div class="row mt" style="justify-content:center"><button class="btn sec" id="nx" disabled>다음 세트</button></div></div></div>';bindStop();
      var t0=Date.now();clearInterval(window.__mt);window.__mt=setInterval(function(){var r=Math.max(0,30-Math.floor((Date.now()-t0)/1000));document.getElementById('cd').textContent=r;if(r===0){clearInterval(window.__mt);beep(880,.15);var b=document.getElementById('nx');b.disabled=false;b.className='btn';}},250);
      document.getElementById('nx').onclick=function(){runSet(i+1);};
    });
  }
}

/* ---------- 종료·전송 ---------- */
function summary(){
  var m=S.meta,o={};
  function acc(task,cond){var t=S.trials.filter(function(x){return x.task===task&&x.phase==='main'&&x.cond===cond;});if(!t.length)return {acc:'',rt:''};var c=t.filter(function(x){return x.correct===1;});var rts=c.map(function(x){return x.rt;}).filter(function(x){return x!=='';});return {acc:Math.round(c.length/t.length*1000)/1000,rt:rts.length?Math.round(rts.reduce(function(a,b){return a+b;},0)/rts.length*10)/10:''};}
  var sp=acc('stroop','pain'),sn=acc('stroop','neutral'),n0=acc('nback','0-back'),n2=acc('nback','2-back');
  o.pid=m.pid;o.group=m.group;o.wave=m.wave;o.site=m.site;o.op1=m.op1;o.op2=m.op2;o.hand=m.hand;o.start=m.start;o.end=isoNow();o.version=m.version;o.sessionKey=m.sessionKey;
  TASKS.forEach(function(t){var s=S.status[t.id];o['status_'+t.id]=s?s.state+(s.reason?' ('+s.reason+')':''):'미시행';});
  o.ppt1=(S.pressure.ppt[0]||{}).kg;o.ppt2=(S.pressure.ppt[1]||{}).kg;o.ppt3=(S.pressure.ppt[2]||{}).kg;o.ppt_mean=S.pressure.pptMean;o.target_kg=S.pressure.target?S.pressure.target.kg:'';
  S.pressure.blocks.forEach(function(b){o['press_nrs'+b.block]=b.nrs;});
  o.stroop_pain_acc=sp.acc;o.stroop_pain_rt=sp.rt;o.stroop_neu_acc=sn.acc;o.stroop_neu_rt=sn.rt;o.stroop_interference=(sp.rt!==''&&sn.rt!=='')?Math.round((sp.rt-sn.rt)*10)/10:'';
  o.nback0_acc=n0.acc;o.nback0_rt=n0.rt;o.nback2_acc=n2.acc;o.nback2_rt=n2.rt;
  var c=S.cyberball.check||{};o.cb_pct=c.pct;o.cb_ignored=c.ignored;o.cb_excluded=c.excluded;o.cb_datause=S.cyberball.dataUse||'';
  o.motion_pre=(S.trials.filter(function(t){return t.task==='motion'&&t.phase==='pre';})[0]||{}).value;
  S.motion.sets.forEach(function(s){o['motion_set'+s.set+'_nrs']=s.nrs;});
  o.sync=JSON.stringify(S.sync);
  return o;
}
function toCSV(rows){if(!rows.length)return '';var keys=[];rows.forEach(function(r){Object.keys(r).forEach(function(k){if(keys.indexOf(k)<0)keys.push(k);});});var q=function(v){v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};return '﻿'+keys.join(',')+'\n'+rows.map(function(r){return keys.map(function(k){return q(r[k]);}).join(',');}).join('\n');}
function download(name,text,type){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:type||'text/csv'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){a.remove();},500);}
function payload(){var sm=summary();return {key:CFG.key,kind:'task_session',summary:sm,trials:S.trials.map(function(t){var o={pid:S.meta.pid,group:S.meta.group,wave:S.meta.wave,site:S.meta.site,sessionKey:S.meta.sessionKey};for(var k in t)o[k]=t[k];return o;}),events:S.events.map(function(e){var o={pid:S.meta.pid,group:S.meta.group,wave:S.meta.wave,site:S.meta.site,sessionKey:S.meta.sessionKey};for(var k in e)o[k]=e[k];return o;})};}
function post(p){
  if(!CFG.endpoint)return Promise.reject(new Error('no endpoint'));
  return fetch(CFG.endpoint,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(p)});
}
function flushQueue(){var q=lsGet(LS_QUEUE,[]);if(!q.length||!CFG.endpoint)return Promise.resolve();var rest=[];return q.reduce(function(pr,p){return pr.then(function(){return post(p).catch(function(){rest.push(p);});});},Promise.resolve()).then(function(){lsSet(LS_QUEUE,rest);});}
function viewFinish(){
  var notDone=TASKS.filter(function(t){return !S.status[t.id];}).map(function(t){return t.nm;});
  var h='<div class="wrap"><h1>세션 종료</h1><p class="sub">'+esc(S.meta.pid)+' · '+esc(S.meta.wave)+'</p>'+(notDone.length?'<div class="warn">아직 시행하지 않은 과제: '+notDone.join(', ')+'. 종료하면 미시행으로 기록됩니다.</div>':'')+
    '<div class="card"><p class="muted">종료 절차: 장비 제거, 피부 상태 확인, 사회적 배제 과제 사후설명 확인, 손목형 활동량계 착용 안내와 반납 예약.</p><div class="row end mt"><button class="btn sec" id="bk">돌아가기</button><button class="btn green" id="ok">종료하고 전송</button></div><div id="msg"></div></div></div>';
  $app.innerHTML=h;document.getElementById('bk').onclick=viewHub;
  document.getElementById('ok').onclick=function(){
    var btn=this;btn.disabled=true;ev('session','end','');
    var p=payload(),base=S.meta.pid+'_'+S.meta.wave+'_'+S.meta.start.slice(0,10);
    download(base+'_summary.csv',toCSV([p.summary]));download(base+'_trials.csv',toCSV(p.trials));download(base+'_events.csv',toCSV(p.events));
    post(p).then(function(){
      localStorage.removeItem(LS_DRAFT);
      document.getElementById('msg').innerHTML='<div class="note">서버로 전송했고, 기기에 백업 CSV 3개를 저장했습니다.</div><div class="row end mt"><button class="btn" id="home">처음으로</button></div>';
      document.getElementById('home').onclick=function(){S=null;viewStart();};
    }).catch(function(){
      var q=lsGet(LS_QUEUE,[]);q.push(p);lsSet(LS_QUEUE,q);localStorage.removeItem(LS_DRAFT);
      document.getElementById('msg').innerHTML='<div class="warn">서버 전송에 실패해 전송 대기 목록에 저장했습니다. 백업 CSV 3개는 기기에 저장했습니다.</div><div class="row end mt"><button class="btn" id="home">처음으로</button></div>';
      document.getElementById('home').onclick=function(){S=null;viewStart();};
    });
  };
}

flushQueue();viewStart();
})();
