# 모꼬지 목장 관리 웹페이지

목원 20~25명이 쓰는 PWA(설치형 웹앱). React + TypeScript + Vite + Tailwind CSS, Supabase, GitHub Pages.

## 처음 한 번 — 내 컴퓨터에서 실행하기

필요한 것: [Node.js](https://nodejs.org) **22 LTS 이상**, Git

```bash
npm install
cp .env.example .env      # Windows PowerShell: copy .env.example .env
# .env 를 열어 Supabase 주소와 anon(publishable) 키를 넣기
npm run dev
```

브라우저에서 `http://localhost:5173/Moggoji/` 를 엽니다.

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 (저장하면 바로 반영) |
| `npm run build` | 타입 검사 + 배포용 빌드 (`dist/`) |
| `npm run preview` | 빌드 결과를 내 컴퓨터에서 미리 보기 (PWA 확인용) |

## 배포

`main` 브랜치에 push 하면 `.github/workflows/deploy.yml` 이 자동으로 빌드해서
`https://ksimba9060.github.io/Moggoji/` 에 올립니다. (주소 끝 `Moggoji` 는 대소문자를 구분합니다)

GitHub 저장소 **Settings > Secrets and variables > Actions** 의 Variables 탭(또는 Secrets 탭)에 아래 두 값을 등록해야 합니다.

| 이름 | 값 |
|---|---|
| `VITE_SUPABASE_URL` | Supabase Project URL |
| `VITE_SUPABASE_ANON_KEY` | anon(publishable) 키 |

## 보안 원칙

- 저장소는 **공개**입니다. `service_role`/secret 키, 구글 서비스 계정 키는 **절대 커밋하지 않습니다.**
  - Edge Function 비밀값 → Supabase 대시보드 **Edge Functions > Secrets**
  - GitHub Actions 비밀값 → 저장소 **Settings > Secrets and variables > Actions > Secrets**
- 프론트엔드에는 anon(publishable) 키만 들어갑니다. 이 키는 공개돼도 되고, 데이터 보호는 **모든 테이블의 RLS**가 맡습니다.
- `.env` 는 `.gitignore` 에 들어 있어 Git에 올라가지 않습니다.

## 로고·아이콘

- `public/logo/mokkoji-logo.svg` — 디자인 캔버스 '로고 원본(배경 없음)' 아트보드에서 추출
- `public/icons/` — '프로필 이미지' 아트보드 기준 PWA 아이콘 (192, 512, maskable 512, apple-touch 180)
- 로고를 바꾸면 같은 파일 이름으로 덮어쓰기만 하면 됩니다.

## 개발 단계

기획서 13장 순서대로 진행합니다.

- [x] 1단계: 기반 (레이아웃, PWA, 자동 배포)
- [x] 2단계: 로그인과 권한 (테이블·RLS, 직접 등록 + 가입 코드, PIN 로그인·변경, 목원 관리)
- [x] 3단계: 기도제목 (주별 작성·수정, 지난 주 보기, 내 기도제목 모아 보기, 리더용 미작성자)
- [x] 4단계: 일정과 사진첩 (일정 등록·상세, 사진 압축 업로드, 일정별 앨범, 저장 공간 표시)
- [x] 5단계: 사랑방과 심방 일지 (편성 복사·현재 편성 지정·목원 배치, 리더 전용 심방 기록)
- [~] 6단계: 자동화
  - [x] 기도제목 이미지 카드 (리더: 그 주일 전체 기도제목 → 1080×1350 카드 여러 장 → 카톡 공유/저장)
  - [ ] 구글 독스 자동 기록 (문서 링크 받은 뒤 진행)

DB와 로그인 구조는 [`supabase/README.md`](supabase/README.md)를 보세요.
