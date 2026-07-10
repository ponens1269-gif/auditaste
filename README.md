# 중요: 기존 프로젝트 업데이트

이미 `database.sql`을 실행한 Supabase 프로젝트라면 `nickname-update.sql`도 SQL Editor에서 한 번 실행하세요. 이 파일은 닉네임 중복 방지와 **중복 확인** 버튼에 필요한 함수를 추가합니다.

`Invalid path specified in request URL`이 나오면 `config.local.json`의 `supabaseUrl`을 확인하세요. 값은 반드시 아래처럼 프로젝트 기본 주소까지만 들어가야 합니다.

```json
{
  "supabaseUrl": "https://프로젝트ID.supabase.co",
  "supabasePublishableKey": "sb_publishable_..."
}
```

`/auth/v1`, `/rest/v1`, `/dashboard` 또는 다른 경로를 뒤에 붙이지 마세요. 수정 후 서버를 종료했다가 다시 실행하세요.

---

# Auditaste 다중 사용자 버전

이 프로젝트는 기존 브라우저 `localStorage` 저장 방식을 제거하고, Supabase 계정·데이터베이스에 별점, 리뷰, 보관함과 곡 평가를 저장합니다.

## 포함된 기능

- 이메일 회원가입·로그인·로그아웃
- 사용자별 앨범 별점, 곡 별점, 리뷰, 보관함 동기화
- 여러 기기에서 같은 계정 데이터 사용
- 모든 사용자의 공개 앨범 리뷰를 보여주는 커뮤니티 화면
- 앨범 상세 화면에서 다른 사용자 리뷰 확인
- 한글 아티스트 별칭 검색과 아티스트 디스코그래피
- MusicBrainz 요청 서버 큐와 프록시 메모리 캐시
- Render 배포 설정
- 왼쪽 상단 브랜드 마크 `T` → `A`
- 기존 `localStorage` 평가 기록을 첫 로그인 때 계정으로 이전

## 1. Supabase 프로젝트 만들기

1. Supabase에서 새 프로젝트를 만듭니다.
2. Dashboard의 **SQL Editor**를 엽니다.
3. 이 폴더의 `database.sql` 내용을 전부 복사해 실행합니다.
4. **Project Settings 또는 Connect 화면**에서 다음 값을 확인합니다.
   - Project URL
   - Publishable key

`service_role`이나 secret key는 브라우저 프로젝트에 넣지 마세요.

## 2. 로컬 연결 설정

1. `config.local.example.json`을 복사합니다.
2. 복사한 파일 이름을 `config.local.json`으로 바꿉니다.
3. 실제 값을 입력합니다.

```json
{
  "supabaseUrl": "https://프로젝트ID.supabase.co",
  "supabasePublishableKey": "실제 Publishable key"
}
```

`config.local.json`은 `.gitignore`에 포함되어 GitHub에 올라가지 않습니다.

## 3. 로컬 실행

이 폴더에서 `start-auditaste.bat`를 실행하거나 VS Code 터미널에서 다음 명령을 사용합니다.

```powershell
& "C:\node\node.exe" .\server.js
```

브라우저에서 아래 주소를 엽니다.

```text
http://localhost:3000
```

`index.html` 파일을 직접 더블클릭하지 마세요. `/api/config`와 `/api/proxy`가 필요하므로 반드시 Node 서버로 접속해야 합니다.

## 4. 이메일 인증 설정

Supabase Dashboard의 **Authentication**에서 이메일 로그인을 사용합니다.

- 이메일 확인을 켜두면 가입 후 확인 이메일을 눌러야 로그인됩니다.
- 초기 테스트만 빠르게 하려면 이메일 확인 설정을 임시로 끌 수 있습니다.
- 실제 공개 서비스에서는 이메일 확인을 켜는 편이 안전합니다.

## 5. Render 배포

1. 프로젝트 전체를 GitHub 저장소에 올립니다.
2. Render에서 **New > Blueprint**를 선택하고 저장소를 연결합니다.
3. `render.yaml`을 감지하면 Web Service가 생성됩니다.
4. 환경 변수에 아래 두 값을 입력합니다.
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`
5. 배포가 끝나면 Render 주소로 접속합니다.

직접 Web Service를 만들 경우:

- Build Command: `npm install`
- Start Command: `npm start`

## 6. Supabase 인증 URL 설정

배포 후 Supabase Dashboard의 Authentication URL 설정에서:

- Site URL: Render에서 받은 실제 주소
- Redirect URLs: 로컬 테스트 주소와 Render 주소

예:

```text
http://localhost:3000/**
https://내서비스.onrender.com/**
```

## 데이터 공개 범위

- 프로필 닉네임: 공개 조회
- 공개 리뷰: 모두 조회 가능
- 앨범·곡 별점 원본: 본인만 조회·수정
- 보관함: 본인만 조회·수정
- 리뷰 수정·삭제: 작성자 본인만 가능

보안은 `database.sql`의 Row Level Security 정책이 담당합니다.
