# BPS-PPIS

광주보건대학교 NMS Lab(Novel Medical Science Lab) · 한국연구재단 기본연구(RS-2026-25591593)

- `index.html` : 단계별 시작 화면
- 1단계 통증 생물심리사회 평가 설문 : Apps Script 웹앱(별도 프로젝트, 기존 링크·QR 유지)
- `short-form/` : 1단계 통합 단축형 평가도구(문항 확정 전, `questions.js`에 입력)
- `cohort-survey/` : 2단계 본 코호트 태블릿 설문. 진단군(가명ID 접두어)과 주된 통증 부위에 따라 K-ODI·RMDQ·NDI-K·FIQR 분기
- `tasks/` : 2단계 표준 과제 6종(안정, 압력 통증 자극, 정서 스트룹, 2-back, Cyberball, 표준 동작)
- `gas/Code.gs` : 자료 수집 Apps Script. 시트 summary(세션당 1행), trials(시행당 1행), events(이벤트 시각), cohort_survey(1인 1행), codebook 시트

모든 자료는 가명ID 또는 응답 코드로만 저장한다. 전송 실패 시 기기에 보관했다가 다시 전송하며, 과제 세션은 종료 시 백업 CSV 3개를 기기에 저장한다.
