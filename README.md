# 쇼핑 리스트 앱

바닐라 JavaScript로 만든 쇼핑 리스트 웹 앱입니다.

## 기능

- 아이템 추가 (버튼 클릭 또는 Enter 키)
- 완료 체크 및 취소선 표시
- 아이템 삭제 / 완료 항목 일괄 삭제
- 전체 / 미완료 / 완료 필터
- 통계 표시 (총 개수, 완료 개수, 남은 개수)
- localStorage에 데이터 자동 저장 (새로고침해도 유지)

## 사용법

`shopping-list.html` 파일을 브라우저에서 열면 바로 실행됩니다.

## 테스트

Playwright 기반 자동 테스트가 포함되어 있습니다.

```bash
npm install playwright
node shopping-list.test.js
```
