// BPS-PPIS 표준 과제 자료 수집 (Apps Script 웹앱)
// 배포: 실행 사용자 = 나, 액세스 권한 = 모든 사용자
var KEY = 'bpsppis-task-2026';
var SHEET_NAME = 'BPS-PPIS_표준과제_자료';

function getBook_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('BOOK_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) {} }
  var ss = SpreadsheetApp.create(SHEET_NAME);
  props.setProperty('BOOK_ID', ss.getId());
  ['summary', 'trials', 'events'].forEach(function (n, i) {
    var sh = i === 0 ? ss.getSheets()[0].setName(n) : ss.insertSheet(n);
    sh.setFrozenRows(1);
  });
  return ss;
}

function setup() {
  var ss = getBook_();
  writeCodebook_(ss, 'codebook_tasks', TASK_CODEBOOK);
  Logger.log('자료 시트: ' + ss.getUrl());
}

function appendRows_(sh, rows) {
  if (!rows || !rows.length) return;
  var lastCol = sh.getLastColumn();
  var header = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0].filter(String) : [];
  rows.forEach(function (r) { Object.keys(r).forEach(function (k) { if (header.indexOf(k) < 0) header.push(k); }); });
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
  var data = rows.map(function (r) {
    return header.map(function (k) { var v = r[k]; return v === undefined || v === null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v); });
  });
  sh.getRange(sh.getLastRow() + 1, 1, data.length, header.length).setValues(data);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var p = JSON.parse(e.postData.contents);
    if (p.key !== KEY) return out_({ ok: false, error: 'key' });
    var ss = getBook_();
    if (p.kind === 'cohort_survey') {
      var sh2 = ss.getSheetByName('cohort_survey') || ss.insertSheet('cohort_survey');
      sh2.setFrozenRows(1);
      var row = p.row || {};
      row.received = new Date();
      var hdr2 = sh2.getLastColumn() ? sh2.getRange(1, 1, 1, sh2.getLastColumn()).getValues()[0] : [];
      var kc = hdr2.indexOf('responseKey');
      if (kc >= 0 && sh2.getLastRow() > 1) {
        var ks = sh2.getRange(2, kc + 1, sh2.getLastRow() - 1, 1).getValues().map(function (r) { return r[0]; });
        if (ks.indexOf(row.responseKey) >= 0) return out_({ ok: true, duplicate: true });
      }
      appendRows_(sh2, [row]);
      writeCodebook_(ss, 'codebook_cohort_survey', p.codebook);
      return out_({ ok: true });
    }
    var sm = p.summary || {};
    sm.received = new Date();
    var shS = ss.getSheetByName('summary');
    // 같은 세션이 다시 전송되면 중복 저장하지 않는다
    var keyCol = shS.getLastColumn() ? shS.getRange(1, 1, 1, shS.getLastColumn()).getValues()[0].indexOf('sessionKey') : -1;
    if (keyCol >= 0 && shS.getLastRow() > 1) {
      var keys = shS.getRange(2, keyCol + 1, shS.getLastRow() - 1, 1).getValues().map(function (r) { return r[0]; });
      if (keys.indexOf(sm.sessionKey) >= 0) return out_({ ok: true, duplicate: true });
    }
    appendRows_(shS, [sm]);
    appendRows_(ss.getSheetByName('trials'), p.trials || []);
    appendRows_(ss.getSheetByName('events'), p.events || []);
    return out_({ ok: true });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function writeCodebook_(ss, name, rows) {
  if (!rows || !rows.length) return;
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() > 1) return;
  sh.clear();
  appendRows_(sh, rows);
  sh.setFrozenRows(1);
}

var TASK_CODEBOOK = [
  { sheet: 'summary', variable: 'pid / group / wave / site', label: '가명ID, 진단군(SP·FM), 측정 회차(S1·F6·F12), 측정 거점', values: '세션당 1행(넓은 형식)' },
  { sheet: 'summary', variable: 'status_<과제>', label: '과제 시행 상태', values: 'done=완료, skip=생략, stop=중단(괄호 안 사유), 미시행' },
  { sheet: 'summary', variable: 'ppt1~ppt3, ppt_mean', label: '압통역치(kg/cm², 탐침 1 cm²)', values: '10=상한 도달' },
  { sheet: 'summary', variable: 'target_kg, press_nrs1~4', label: '자극 목표 압력(kg), 블록별 통증 NRS', values: '0~10' },
  { sheet: 'summary', variable: 'stroop_pain_acc/rt, stroop_neu_acc/rt, stroop_interference', label: '스트룹 조건별 정답률·정반응 평균 RT(ms), 간섭 = 통증 RT − 중립 RT', values: '' },
  { sheet: 'summary', variable: 'nback0_acc/rt, nback2_acc/rt', label: '0-back·2-back 정답률, 정반응 평균 RT(ms)', values: '' },
  { sheet: 'summary', variable: 'cb_pct, cb_ignored, cb_excluded, cb_datause', label: 'Cyberball 조작 확인(받은 비율 %, 무시·배제 1~5), 자료 사용 동의', values: 'agree / destroy' },
  { sheet: 'summary', variable: 'motion_pre, motion_set1_nrs, motion_set2_nrs', label: '표준 동작 전·세트 직후 통증 NRS', values: '0~10' },
  { sheet: 'trials', variable: 'task, phase, block, cond, trial', label: '시행 단위 긴 형식(시행당 1행)', values: 'phase: practice/main/ppt/block/inclusion/exclusion/check/pre/post' },
  { sheet: 'trials', variable: 'correct, rt, key, target, stim, word, color', label: '정반응(1/0), 반응시간(ms, 무응답 공란), 누른 키, 목표 자극 여부', values: '' },
  { sheet: 'events', variable: 't_epoch, t_perf, task, event, detail', label: '이벤트 시각(Unix ms, 페이지 기준 ms) — fNIRS·HRV·호흡 신호와 시간 맞춤에 사용', values: '' }
];

function doGet() {
  return out_({ ok: true, service: 'BPS-PPIS task collector' });
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
