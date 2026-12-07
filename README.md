# BPS-PPIS 표준 과제 · 본 코호트 설문

광주보건대학교 AI스포츠테크연구센터 · 한국연구재단 기본연구A(RS-2026-25591593)

- `index.html` : 표준 과제 6종(안정, 압력 통증 자극, 정서 스트룹, 2-back, Cyberball, 표준 동작). 부속 문서(파일 10) 표준 과제 프로토콜 ver 1.0을 따른다.
- `cohort-survey/` : 본 코호트 태블릿 전자설문. 진단군(가명ID 접두어)과 주된 통증 부위에 따라 K-ODI·RMDQ·NDI-K·FIQR을 분기한다.
- `gas/Code.gs` : 자료 수집용 Apps Script. 과제 자료는 summary·trials·events 시트, 설문은 cohort_survey 시트에 저장된다.

모든 자료는 가명ID로만 저장한다. 서버 전송이 실패하면 기기에 대기 목록으로 보관했다가 다시 전송하며, 과제 세션은 종료 시 백업 CSV 3개를 기기에 저장한다.
