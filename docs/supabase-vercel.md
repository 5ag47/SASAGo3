# SASAGo3 Supabase·Vercel 설정

Vercel은 Vite 화면과 게임 API를 제공하고, Supabase Auth는 Google 로그인, Supabase Postgres는 게임 기록을 담당합니다. 운영 브랜치는 `integrated_1201`입니다. 새 Supabase 환경은 별도 저장소에서 시작합니다. 기존 Firebase 계정 ID로 연결된 D1 기록을 옮기려면, 계정 매핑을 검증하고 이전 작업을 별도로 진행해야 합니다.

## Supabase와 Google

1. [Supabase 대시보드](https://supabase.com/dashboard)에서 프로젝트를 선택하거나 만듭니다. 새 프로젝트는 Vercel Functions와 가까운 **Northeast Asia (Seoul)** 로 설정할 수 있습니다. [Supabase 리전](https://supabase.com/docs/guides/platform/regions)
2. Supabase SQL Editor에서 [게임 DB 마이그레이션](../supabase/migrations/20261207000000_sasago3_games.sql)을 프로젝트에 한 번 적용합니다. Data API의 노출 스키마에 `public`을 포함합니다. 게임 테이블은 `sasago3` 스키마에 있고, 게임 API의 DB 함수 실행 권한은 `service_role`에만 부여됩니다.
3. [Google Auth Platform](https://console.cloud.google.com/auth/clients)에서 **웹 애플리케이션** OAuth 클라이언트를 설정합니다. 승인된 리디렉션 URI에는 Supabase의 Google 제공업체 설정에 표시되는 콜백 주소 `https://<project-ref>.supabase.co/auth/v1/callback`을 입력합니다. 승인된 JavaScript 원본에는 운영 게임 주소와 로컬 로그인에 쓸 `http://localhost:5173`을 추가합니다. Google 앱이 테스트 모드라면 로그인할 Google 계정을 테스트 사용자로 등록합니다. [Supabase Google 로그인](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
4. Supabase Authentication의 Google 제공업체를 활성화하고 Google Client ID와 Client Secret을 입력합니다. 이 프로젝트에서 사용할 로그인 제공업체는 Google로 설정합니다. 사용하지 않는 이메일·전화 로그인과 다른 소셜 제공업체는 비활성화합니다.
5. Supabase **Authentication → URL Configuration**에서 Site URL을 게임의 운영 주소로 지정합니다. Redirect URLs에는 예를 들어 `https://sasago3.vercel.app/`와 `http://localhost:5173/`을 추가합니다. 게임은 로그인 후 같은 사이트의 루트로 돌아옵니다. [Supabase 리디렉션 안내](https://supabase.com/docs/guides/auth/redirect-urls)

## Vercel

저장소를 Vercel 프로젝트에 연결하고 **Settings → Environments → Production → Branch Tracking**을 `integrated_1201`로 지정합니다. 프로젝트의 루트는 `package.json`이 있는 폴더입니다. [Vercel Git 설정](https://vercel.com/docs/git)

Vercel 프로젝트의 **Production** 환경에 아래 값을 등록합니다.

| 환경 변수 | 값 |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase Project URL. 예를 들어 `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase API Keys의 publishable key |
| `SUPABASE_SECRET_KEY` | Supabase API Keys의 서버용 secret key |
| `PLAYER_ID_SECRET` | 아래 명령으로 생성한 고정 비밀값 |
| `PUBLIC_ORIGIN` | 운영 게임 주소의 정확한 HTTPS origin. 예를 들어 `https://sasago3.vercel.app` |

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

`PLAYER_ID_SECRET`은 저장 ID를 유도하는 데 사용하므로 같은 운영 DB를 쓰는 배포에서 유지합니다. 서버용 비밀값의 이름에는 `VITE_` 접두사를 붙이지 않습니다. `PUBLIC_ORIGIN`에서는 마지막 슬래시를 생략합니다. 미리보기에서 로그인까지 검증할 때는 별도 Supabase 프로젝트와 미리보기 주소를 그 환경에 등록합니다.

Vercel 빌드는 `npm run build:vercel`을 실행합니다. 배포 후 운영 주소의 `/api/health`가 `200`을 반환하는지, Google 로그인 후 새 게임을 열어 진행하고 새로고침해도 기록이 복구되는지 확인합니다. 다른 Google 계정으로 로그인했을 때 각자 자신의 기록을 불러오는지도 확인합니다.

### Vercel에 복제본을 연결한 경우

원본 `5ag47/SASAGo3`의 `integrated_1201`에 푸시되면 [Sync Vercel repository](../.github/workflows/mirror-vercel.yml)가 복제본의 같은 브랜치를 업데이트합니다. Vercel 프로젝트의 **Connected Git Repository**에 복제본을 연결하고 Production의 Branch Tracking을 `integrated_1201`로 지정합니다.

원본 저장소 관리자에게 **Settings → Secrets and variables → Actions**에서 아래 두 항목의 등록을 요청합니다. [GitHub Actions 비밀값 안내](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)

| 종류 | 이름 | 값 |
| --- | --- | --- |
| Repository variable | `VERCEL_MIRROR_REPOSITORY` | Vercel의 Connected Git Repository에 표시되는 복제본의 `owner/name` |
| Repository secret | `VERCEL_MIRROR_TOKEN` | 복제본만 선택한 fine-grained PAT. Repository permissions에서 **Contents**와 **Workflows**에 **Read and write** 권한을 부여합니다. |

두 값을 등록한 뒤 이 워크플로가 포함된 변경을 원본의 `integrated_1201`에 반영합니다. 원본의 **Actions → Sync Vercel repository**와 Vercel의 **Deployments**에서 같은 커밋이 배포되는지 확인합니다. 복제본에만 있는 커밋 때문에 푸시가 거부되면 두 브랜치 이력을 확인하고 차이를 해결한 뒤 재시도합니다.

## 로컬 실행

`.env.local`에 `VITE_SUPABASE_URL`과 `VITE_SUPABASE_PUBLISHABLE_KEY`를 설정하고 `npm run dev:secure`를 실행합니다. 접속 주소는 `http://localhost:5173/`입니다. Google 로그인은 Supabase 프로젝트를 사용하고, 로컬 게임 기록은 `.local/game-supabase.sqlite`에 저장됩니다. 로그인 없이 플레이하려면 `npm run play`를 실행합니다.

<!-- GitHub mirror sync smoke test. -->
