# 선도록 (仙道錄 · Immortal Cultivation)

동양 선협 세계관을 기반으로 한 **2D 픽셀 아트 수련 시뮬레이션 RPG**입니다.  
별도의 게임 엔진이나 프론트엔드 프레임워크 없이 **HTML5, CSS3, Vanilla JavaScript, Canvas 2D, JSON**만으로 구현되었으며, 외부 서버 없이 로컬에서 바로 실행할 수 있습니다.

---

## 실행 방법

1. **로컬 직접 실행 (서버 불필요)**: `index.html` 파일을 브라우저(Chrome, Edge 등)에서 직접 엽니다.
2. **로컬 개발 서버 실행 (선택)**:
   ```bash
   npx serve .
   # 또는
   python -m http.server 8000
   ```
   - `http://` 환경에서는 `data/*.json` 파일을 동적으로 `fetch()`하여 로드합니다.
   - `file://` 직접 실행 환경에서는 `data/localData.js` 폴백을 자동 사용하여 CORS 오류 없이 동일하게 동작합니다.

---

## 프로젝트 구조 (VERSION 0.3)

```
ImmortalCultivation/
├── index.html                        # 메인 HTML 및 반응형 UI 셸
├── style.css                         # 동양 선협 픽셀·수묵 스타일시트
├── README.md                         # 프로젝트 안내 및 버전별 진행 현황
├── data/
│   ├── realms.json                   # 10대 경지(범인~도겁기) × 1~9성 데이터
│   ├── roots.json                    # 오행 영근(금/목/수/화/토) 및 5등급(하품~선품)
│   ├── talents.json                  # 5종 선천 천부 데이터
│   ├── techniques.json               # 심법(내공)·무공 정의 및 5단계 숙련도 테이블
│   ├── cultivation_config.json       # 수련 기간, 장소 영기 농도, 효율·자원 소모 설정
│   ├── exploration.json              # 3대 지역(청운촌·영수산·고대 비경), 6개 장소, 해금 조건, 독립 오브젝트
│   └── localData.js                  # file:// 직접 실행용 JSON 폴백
└── js/
    ├── main.js                       # 진입점
    ├── game.js                       # Game 퍼사드 (로직·렌더러·UI 연결)
    ├── core/
    │   ├── EventManager.js           # Pub/Sub 이벤트 버스
    │   ├── DataLoader.js             # JSON / 로컬 폴백 데이터 로더
    │   ├── TimeManager.js            # 게임 내부 선력 달력(30일/월, 360일/년), 자동 진행
    │   ├── SaveManager.js            # LocalStorage v0.2.0 스키마 저장, v0.1.0 안전 마이그레이션·백업
    │   └── GameManager.js            # 게임 상태, 수련·탐험 조율, 단일 시간 경과 경로, 영구 사망
    ├── character/
    │   ├── Character.js              # 캐릭터 모델, 8대 능력치, 심법·무공, 탐험 전리품, 탐험 중상(HP 0) 분리
    │   └── CharacterGenerator.js     # 도호, 영근·등급, 천부, 초기 심법·무공 및 능력치 생성
    ├── cultivation/
    │   ├── MeditationManager.js      # 좌선 수련(결정론적 영기 축적 + 심법 숙련 + 깨달음)
    │   ├── CultivationManager.js     # 통합 효율 Breakdown, 가능 기간 부분 진행 플래너, 4대 수련 실행
    │   └── BreakthroughManager.js    # 1~9성 성급 승급 및 대경지 돌파
    ├── exploration/
    │   └── ExplorationManager.js     # 지도/현장 전환, 해금 검증, 횡스크롤 이동(0일), 원자적 오브젝트 상호작용
    ├── systems/
    │   └── LifeRecordManager.js      # 중복 방지 현생 일지 및 역대 수행자 전체 기록 보존
    └── ui/
        ├── ExplorationRenderer.js    # 3레이어 패럴랙스 배경(원경/중경/전경) 및 독립 오브젝트 렌더링
        ├── PixelRenderer.js          # 수련처 보존 + 탐험 씬 위임 + CultivatorSprite(수련 5상태 + 탐험 3상태)
        └── UIManager.js              # HUD, 캐릭터, 4대 수련, 지도+현장 탐험 UI, 기록 열람
```

---

## 완료된 기능

### VERSION 0.1
- [x] 무프레임워크·로컬 직접 실행(`file://`) 기반 프로젝트 아키텍처
- [x] `realms.json`, `roots.json`, `talents.json` 데이터 분리
- [x] Canvas 2D 픽셀 아트 선협 배경 및 독립 `CultivatorSprite` 좌선 애니메이션
- [x] 캐릭터 생성 (도호, 랜덤 오행 영근·등급, 5종 천부, 8대 능력치, HP/MP/SP/수명)
- [x] 게임 내부 선력 달력(30일/월, 360일/년), 자동 진행(`1x/3x/10x`) 및 기간 선택
- [x] 좌선 수련, 육체 단련, 1~9성 성급 승급 및 대경지 돌파(수명 증가 포함)
- [x] 수명 소진/HP 0 영구 사망 처리, 인생 기록 필터(`전체/주요만`)·스크롤 유지, JSON 백업/복구

### VERSION 0.2
- [x] **심법·무공 숙련도 시스템** (`techniques.json`) — 장착한 심법·무공만 수련 효율과 숙련도 성장에 반영, 5단계(입문~화경) 단계 상승 및 캐릭터 정보 화면 즉시 반영/장착 전환
- [x] **4대 수련 활동 확장** (`cultivation_config.json`) — 좌선(영기+심법 숙련), 육체 단련(근력·체질), 무공 연마(무공 숙련+연관 능력치), 오도(오성·심경 성장 기회)
- [x] **수련 기간 정비 (`10일 / 30일 / 100일 / 1년(360일)`)** 및 **성장 효율 Breakdown** — 영근·등급·영근×심법 친화·천부·경지·장착 숙련도·장소 영기 농도·캐릭터 컨디션 반영, 결정론적 기본 성장과 특별 사건 보너스 분리
- [x] **가능 기간 부분 진행(자원 부족 처리)** — 예상 자원 소모와 실제 진행 일수/소모량 구분 표시, 음수 자원 방지, 1일 미만 가능 시 실행 제한 및 조식 휴양 안내, 조기 종료 사유 기록
- [x] **수련 도중 수명 소진 정밀 처리** — 잔여 수명 일수로 수련 기간 클램핑, 사망 시 완료 회복/추가 보상 차단, 추가 수련 차단 및 인생 기록 영구 보존
- [x] **중복 방지 인생 기록** — 수련 종류·실제 기간·영기/능력치·심법/무공 숙련도 변화·특별 사건 기록
- [x] **저장 시스템 스키마 v0.2.0 & 안전 마이그레이션** — 기존 `0.1.0` 저장 데이터 자동 백업(`immortal_cultivation_save_backup_v0_1_0`) 후 복사본 변환·무결성 검증, v0.1/v0.2 JSON 백업 복구 호환 *(참고: 저장 스키마 버전은 하위 호환 추가 필드 확장 동안 `0.2.0`을 유지하고, 게임 릴리스 버전은 `v0.2.1`로 패치 구분)*
- [x] **좌화(영구 사망) 상태 새로고침 및 환생 후 전체 기록 영구 보존 (릴리스 v0.2.1)** — 사망 시 활성 슬롯에 `isAlive=false`·`phase='dead'`·`deathSummary`·전체 `records[]` 스냅샷 영속 저장, 새로고침 시 `_restoreDeadState()`로 좌화 화면 복원, **`immortal_cultivation_life_records_v1` 역대 수행자 아카이브에도 전체 `records[]` + `highlights` 요약 함께 영구 보존**(환생으로 활성 슬롯이 교체되어도 `기록` 탭 역대 수행자 목록에서 이전 수행자의 전체 인생 기록 열람 및 JSON 백업/복구 보존 가능), 캐릭터 ID 기반 아카이브 중복 방지
- [x] **`CultivatorSprite` 5상태 애니메이션 연동** — `idle`, `meditate`(기존 좌선 유지), `body_train`, `martial_train`, `comprehend` 연결, 완료/중단/사망 시 `idle` 자동 복귀, 게임 시간·성장 계산과 완전 독립

### VERSION 0.3 — 탐험 시스템 (지도 + 풍경 혼합형)
- [x] **3대 지역 × 6개 세부 장소 (`data/exploration.json`)** — `청운촌`(청운촌 어귀·청운 계곡), `영수산`(안개 송림·영맥 절벽), `고대 비경`(선문 회랑·천기 제단) 및 데이터 기반 경지·선행 탐험 해금 조건 + 잠금 사유 표시
- [x] **3레이어 패럴랙스 배경 (`ExplorationRenderer.js`)** — 원경(0.2)·중경(0.5)·전경(1.0)·최전경(1.15) 독립 레이어, 카메라 추적, 추후 PNG 이미지 교체 가능한 에셋 슬롯 구조
- [x] **제한적 횡스크롤 이동 & `CultivatorSprite` 재사용** — 방향키 및 `A/D`(및 화면 터치/클릭 버튼) 좌우 이동, 구역 경계 클램핑, 이동 시 게임 시간 0일 소모, `explore_idle` / `walk` / `interact` 포즈 추가
- [x] **독립 오브젝트 상호작용 & 중복 보상 방지 (`ExplorationManager.js`)** — 영초·요수·보물상자·유적 배치, 단일 경로 상태 검증·즉시 저장으로 새로고침 중복 채집 차단, 쿨다운·1회성·`worldX`/`facing` 저장 및 새로고침 시 안전한 `map` 복원
- [x] **HP 0 탐험 불능과 수명 소진 좌화 분리** — 요수 조우 피해로 HP가 0이 되면 좌화(영구 사망)가 아닌 `중상 · 탐험 불능` 상태로 수련처 퇴각(조식 휴양으로 회복), 탐험 행동 소요 일수(`timeCostDays`)로 수명이 다할 때만 기존 영구 사망·아카이브 시스템 호출

---

## 미완성 / 향후 구현 예정 기능 (VERSION 0.4+)

- [ ] 턴제 전투 및 적 AI (`CombatManager.js`, `EnemyAI.js`, `enemies.json`)
- [ ] 소지품 상세 사용(영약 복용·법보 장착) 및 연단 시스템 (`InventoryManager.js`, `AlchemyManager.js`, `items.json`)
- [ ] 고급 그래픽 확장 (실제 픽셀 아트 배경/스프라이트 PNG 교체, 파츠 레이어 합성, 경지별 복합 오라)
- [ ] 최종 엔딩 (천하제일 / 승천)
