# Vercel에서 Google Gemini로 영수증 읽기

Vercel 주소로 연 사이트는 서버 함수(`api/ai.js`)를 거쳐 Google Gemini로 영수증·계획안을 읽어요.
Google API 키는 Vercel 환경변수에만 있고, 사이트를 여는 사람의 브라우저에는 보내지 않아요.

## 환경변수

| 이름 | 필수 | 설명 |
| --- | --- | --- |
| `GOOGLE_API_KEY` | 예 | Google AI Studio(https://aistudio.google.com/apikey)에서 만든 API 키. `GEMINI_API_KEY` 이름도 돼요 |
| `GEMINI_MODEL` | 아니요 | 쓸 모델 이름. 비우면 `gemini-3.8-flash`. 그 이름을 찾지 못하면 `gemini-flash-latest`로 다시 시도해요 |
| `ACCESS_CODE` | 아니요 | 팀 비밀번호. 넣으면 사이트 설정 탭에 같은 비밀번호를 적은 사람만 Gemini를 써요. 공개 주소라면 넣는 것을 권해요 |

## 넣는 방법

1. Vercel 프로젝트 → **Settings** → **Environment Variables**
2. Key에 `GOOGLE_API_KEY`, Value에 키를 넣고 **Save**
3. **Deployments** 탭에서 최신 배포의 **⋯ → Redeploy** (환경변수는 다시 배포해야 적용돼요)

## 읽는 방식 정리

| 여는 곳 | 영수증 읽기 |
| --- | --- |
| claude.ai 공유 링크 | 각자의 Claude 계정(구독) |
| Vercel 주소 | Google Gemini (서버 환경변수의 키) → 실패하면 무료 글자인식 |
| 파일을 내 컴퓨터에서 직접 열기 | Claude API 키(설정) 또는 무료 글자인식 |
