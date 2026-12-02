# 톡궁합 설계 메모 (MVP)

## 화면 라우팅

| 경로 | 화면 | 비고 |
|---|---|---|
| `/` | SCREEN 01–02 메인 + 관계 유형 선택 | 관계 유형을 쿼리로 넘김 `?type=couple` |
| `/upload` | SCREEN 03 파일 업로드 | 브라우저에서 1차 검사(확장자·용량) 후 서버 업로드 |
| `/participants?id=` | SCREEN 04–05 참여자 확인 + 분석 안내/동의 | 동의 기록 후 분석 요청 |
| `/analyzing?id=` | SCREEN 06 진행 | `GET /api/analysis/:id` 의 실제 `progressStep` 만 표시 |
| `/report/[id]` | SCREEN 07, 09 미리보기/전체 리포트 | 결제 여부에 따라 잠금 |
| `/payment?id=` | SCREEN 08 결제 | 금액은 서버 상품표에서 결정 |

결과 접근은 `analysisId` + 추측 불가 토큰(쿠키)로 검사하고, 토큰은 해시만 DB에 저장한다.

## 처리 흐름과 모듈

```
업로드 바이트 ─ core/parser/encoding      (UTF-8/BOM/UTF-16/CP949)
             ─ core/parser/kakao-parser  (PC·모바일 형식 → ParsedChat)
             ─ core/parser/validator     (파일·대화량·참여자 선택 검사)
             ─ core/parser/filter        (참여자·기간 필터)
             ─ core/privacy/masking      (전화·이메일·주민번호·카드·계좌·링크 마스킹)
             ─ core/analysis/*           (통계 → 점수 → 캐릭터, 결정적 계산)   ← 다음 단계
             ─ core/ai/*                 (최소 데이터만 전송, JSON 스키마 검증) ← 다음 단계
             ─ core/report/*             (미리보기/유료 리포트 조립)
```

## 데이터 보관 원칙

- 원본 TXT와 메시지 원문은 DB에 저장하지 않는다. 파싱은 요청 메모리 안에서 끝낸다.
- 분석에 필요한 통계·마스킹된 발췌만 AI로 보낸다.
- `participants.original_name` 은 분석 완료 후 null 처리한다.
- `analyses.expires_at` 이 지나면 리포트까지 삭제(정기 작업).
