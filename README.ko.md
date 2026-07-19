<div align="center">

# skillx-map

### AI 코딩 어시스턴트 스킬과 플러그인을 위한 통합 관리자

**Claude Code**, **Codex**, **Gemini**에 흩어져 있는 스킬과 플러그인을
하나의 CLI 또는 로컬 웹 UI에서 스캔하고, 살펴보고, 안전하게 정리하세요.

[![npm version](https://img.shields.io/npm/v/skillx-map?logo=npm&color=cb3837&label=skillx-map)](https://www.npmjs.com/package/skillx-map)
[![npm downloads](https://img.shields.io/npm/dm/skillx-map?logo=npm&color=cb3837)](https://www.npmjs.com/package/skillx-map)
[![License: MIT](https://img.shields.io/badge/License-MIT-6366f1.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20-3c873a.svg?logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg?logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-6-646cff.svg?logo=vite&logoColor=white)](https://vite.dev)
[![pnpm workspace](https://img.shields.io/badge/pnpm-workspace-f69220.svg?logo=pnpm&logoColor=white)](https://pnpm.io)

<br/>

[English](README.md) · **한국어**

<br/>

<img src="docs/assets/web-ui.png" alt="skillx-map 웹 UI — 그룹화된 스킬 트리와 상세 정보·마크다운 패널" width="900" />

<sub>로컬 웹 UI: 모든 스킬을 그룹화된 트리로 둘러보고, 메타데이터와 렌더링된 마크다운을 확인하고, 항목을 복구 가능하게 휴지통으로 이동합니다.</sub>

</div>

---

## skillx-map가 필요한 이유

**Claude Code**, **Codex**, **Gemini**에 스킬과 플러그인을 설치하다 보면
숨겨진 폴더(`~/.claude/skills`, `~/.codex/plugins`, `.gemini/config/skills`, …)에
계속 쌓이게 됩니다. 어떤 것은 공유 플러그인 번들을 가리키는 심링크이고,
어떤 것은 중복이며, 어떤 것은 더 이상 존재하지 않는 대상을 가리킵니다. 그러다 보면
간단한 질문 하나에도 답하기 어려워집니다. **내가 실제로 설치한 것은 무엇이고,
어떤 것을 지워도 안전한가?**

skillx-map가 그 답을 줍니다. 알려진 모든 위치를 스캔하고, 각 항목을 분류하고,
문제를 표시하며, 무엇이든 복구 가능한 휴지통으로 옮길 수 있게 해줍니다 —
영구 삭제는 절대 하지 않습니다.

> **로컬 우선, 설계부터 안전하게.** 웹 서버는 오직 `127.0.0.1`에만 바인딩되며
> 모든 삭제는 되돌릴 수 있습니다. skillx-map은 외부로 데이터를 전송하지 않고,
> 영구 삭제도 하지 않습니다.

---

## 주요 기능

- **크로스 플랫폼 스캔** — Claude Code, Codex, Gemini를 한 번에
- **스킬과 플러그인 인식** — 두 항목 유형과 각 스코프(`user` vs `project`)를 이해
- **심링크 그룹 감지** — 공유 플러그인 번들에서 링크된 항목과 독립 설치된 항목을 구분
- **상태 플래그** — `missing-target`, `invalid`, 중복 항목을 표시
- **풍부한 상세 정보** — 항목별 매니페스트, README, 요약을 읽어들임
- **복구 가능한 휴지통** — `trash`는 항목을 `.skillx/trash`로 옮기고, `restore`는
  바이트 단위 그대로 되돌림
- **두 가지 프런트엔드** — 스크립트 가능한 CLI와 로컬 React 웹 UI가 동일한
  코어 엔진 위에서 동작
- **완전한 타입과 테스트** — 의존성 없는 코어, strict TypeScript, Vitest + Playwright

---

## 아키텍처

작고 계층적인 **pnpm 모노레포**입니다. 모든 로직은 의존성 없는 `core`에 있으며,
CLI와 웹 앱은 그 위의 얇은 프런트엔드입니다.

```mermaid
flowchart TD
    subgraph Frontends
      CLI["skillx-map CLI<br/><i>commander</i>"]
      WEB["Web UI<br/><i>React 19 + Vite</i>"]
    end
    subgraph Server
      API["Express API<br/><i>127.0.0.1 only</i>"]
    end
    CORE["@skillx-map/core<br/><i>scan · inspect · trash · restore</i><br/>zero dependencies"]
    subgraph Adapters
      C1["Claude"]
      C2["Codex"]
      C3["Gemini"]
    end
    FS[("Local filesystem<br/>~/.claude · ~/.codex · .gemini")]

    CLI --> CORE
    WEB -->|fetch /api| API --> CORE
    CORE --> C1 & C2 & C3 --> FS
```

### 모노레포 구조

```
skillx-map/
├── packages/
│   ├── core/          # @skillx-map/core — scan/inspect/trash engine (no deps)
│   │   └── src/adapters/   # claude.ts · codex.ts · gemini.ts
│   └── cli/           # skillx-map — commander CLI (bin: skillx-map, skillx)
└── apps/
    └── web/           # @skillx-map/web — Express API + React 19 SPA
```

---

## 빠른 시작

> **Node ≥ 20**이 필요합니다.

배포된 CLI를 전역으로 설치하고 바로 스캔하세요:

```bash
npm i -g skillx-map
skillx-map scan
```

소스에서 직접 실행하고 싶다면? 워크스페이스를 클론하세요(**pnpm 9** 필요):

```bash
# 1. 클론 & 설치
git clone https://github.com/kanziman/skillx-map.git
cd skillx-map
pnpm install

# 2. 모든 패키지 빌드
pnpm -r build

# 3. 워크스페이스에서 바로 CLI 실행
node packages/cli/dist/index.js scan
```

### 웹 UI 실행

```bash
skillx-map web            # 또는: node packages/cli/dist/index.js web
# ▸ skillX web listening on http://127.0.0.1:3000
```

URL을 열어 스킬을 그룹화된 트리로 둘러보고, 각 항목의 마크다운을 읽고,
더 이상 필요 없는 항목을 휴지통으로 옮기세요 — 모두 동일한 코어 엔진 위에서 동작합니다.

---

## CLI 레퍼런스

| 명령어 | 인자 | 설명 |
| --- | --- | --- |
| `scan` | — | 모든 플랫폼을 스캔하고 관리 항목 전체를 JSON 리포트로 출력 |
| `inspect` | `<item-id>` | 한 항목의 전체 상세 정보(매니페스트, README, 요약)를 표시 |
| `trash` | `<item-id>` | 항목을 복구 가능한 휴지통(`.skillx/trash`)으로 이동 |
| `restore` | `<trash-id>` | 이전에 휴지통으로 옮긴 항목을 원래 경로로 복원 |
| `web` | `--port <n>` | 로컬 웹 UI 실행(기본 포트 `3000`) |

항목 ID는 `scan` 출력에서 확인할 수 있습니다. 예시 워크플로:

```bash
skillx-map scan                     # 지우고 싶은 항목의 id 찾기
skillx-map inspect <item-id>        # 지우기 전에 다시 한번 확인
skillx-map trash   <item-id>        # → trashId 출력
skillx-map restore <trash-id>       # 마음이 바뀌었다면? 되돌리기
```

---

## 스캔 동작 방식

각 어댑터는 자신의 플랫폼에 대한 관례적 위치와 **user**(홈) 및 **project**(현재 디렉터리)
스코프를 모두 알고 있습니다:

| 플랫폼 | User 스코프 | Project 스코프 |
| --- | --- | --- |
| **Claude Code** | `~/.claude/skills`, `~/.claude/plugins` | `.claude/skills`, `.claude/plugins` |
| **Codex** | `~/.codex/skills`, `~/.codex/plugins` | `.codex/skills`, `.codex/plugins` |
| **Gemini** | `~/.gemini/config/skills`, `~/.gemini/config/plugins` | `.agents/skills`, `.agents/plugins` |

발견된 모든 항목은 타입이 지정된 `ManagedItem`으로 정규화됩니다:

```ts
type ManagedItem = {
  id: string;
  source: "claude" | "codex" | "gemini";
  type: "skill" | "plugin";
  scope: "global" | "user" | "project" | "unknown";
  status: "active" | "trashed" | "missing-target" | "invalid";
  origin?: "plugin" | "symlink_group" | "independent";
  isSymlink: boolean;
  isDuplicate?: boolean;
  // …name, path, targetPath, summary, manifest, readmePath, updatedAt
};
```

```mermaid
sequenceDiagram
    participant U as You
    participant CLI as skillx-map
    participant Core as core.scan
    participant FS as Filesystem
    U->>CLI: skillx-map scan
    CLI->>Core: scanManagedItems({ cwd, homeDir })
    Core->>FS: walk Claude · Codex · Gemini roots
    FS-->>Core: entries (+ symlink targets)
    Core-->>CLI: { items[], warnings[] }
    CLI-->>U: JSON report
```

---

## 웹 UI

`web` 명령어는 API(`GET /api/scan`, `GET /api/items/:id`,
`POST /api/items/:id/trash`, `GET /api/projects`)를 노출하는 동일한 Express
프로세스에서 싱글 페이지 React 앱을 제공합니다:

- **프로젝트 스위처** — 스캐너를 원하는 프로젝트 디렉터리로 지정
- **그룹 트리** — 항목을 플랫폼 → 그룹 → 항목 순으로 정리하고, 단일 라인
  가이드로 계층을 명확히 표시
- **마크다운 뷰** — 항목의 README/요약을 인라인으로 렌더링
- **경고 패널** — 끊긴 심링크와 유효하지 않은 항목을 표시
- **원클릭 휴지통** — CLI와 동일한 복구 가능 방식으로 처리

---

## 기술 스택

| 계층 | 선택 |
| --- | --- |
| 언어 | TypeScript (strict, ESM) |
| 코어 | 런타임 의존성 없음 |
| CLI | [commander](https://github.com/tj/commander.js) |
| 서버 | [Express 5](https://expressjs.com) (localhost 바인딩) |
| UI | [React 19](https://react.dev) + [Vite 6](https://vite.dev) + react-markdown |
| 툴링 | pnpm workspaces · Vitest (유닛) · Playwright (e2e) |

---

## 개발

```bash
pnpm install          # 워크스페이스 의존성 설치
pnpm -r build         # core → web → cli 순으로 빌드
pnpm test             # Vitest 유닛 테스트
pnpm web:e2e          # Playwright end-to-end (chromium)
pnpm lint             # 워크스페이스 전체 tsc 타입 체크

# 웹 라이브 개발 (Vite 개발 서버 + API 프록시)
pnpm --filter @skillx-map/web dev
```

---

## 안전 참고 사항

- 웹 서버는 **오직** `127.0.0.1`에만 바인딩됩니다 — 로컬 관리 도구이며, 공개적으로
  호스팅할 목적이 아닙니다(휴지통 엔드포인트가 로컬 파일 시스템을 변경합니다).
- `trash`는 **비파괴적**입니다: 항목은 매니페스트와 함께 `.skillx/trash`로 이동되며
  언제든 `restore`할 수 있습니다.

---

## 라이선스

[MIT](LICENSE) © [kanziman](https://github.com/kanziman)
