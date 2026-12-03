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

## 프로젝트 구조 (VERSION 0.2)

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
│   └── localData.js                  # file:// 직접 실행용 JSON 폴백
└── js/
    ├── main.js                       # 진입점
    ├── game.js                       # Game 퍼사드 (로직·렌더러·UI 연결)
    ├── core/
    │   ├── EventManager.js           # Pub/Sub 이벤트 버스
    │   ├── DataLoader.js             # JSON / 로컬 폴백 데이터 로더
    │   ├── TimeManager.js            # 게임 내부 선력 달력(30일/월, 360일/년), 자동 진행
    │   ├── SaveManager.js            # LocalStorage v0.2.0 저장, v0.1.0 안전 백업·마이그레이션·검증
    │   └── GameManager.js            # 게임 상태, 4대 수련 조율, 수명/사망, 애니메이션 이벤트
    ├── character/
    │   ├── Character.js              # 캐릭터 모델, 8대 능력치, 보유 심법·무공 숙련도, 중복 방지 일지
    │   └── CharacterGenerator.js     # 도호, 영근·등급, 천부, 초기 심법·무공 및 능력치 생성
    ├── cultivation/
    │   ├── MeditationManager.js      # 좌선 수련(결정론적 영기 축적 + 심법 숙련 + 깨달음)
    │   ├── CultivationManager.js     # 통합 효율 Breakdown, 가능 기간 부분 진행 플래너, 4대 수련 실행
    │   └── BreakthroughManager.js    # 1~9성 성급 승급 및 대경지 돌파
    ├── systems/
    │   └── LifeRecordManager.js      # 중복 방지 현생 일지 및 영구 사망 인생 기록 보존
    └── ui/
        ├── PixelRenderer.js          # Canvas 2D 픽셀 아트 배경 및 CultivatorSprite 5상태 애니메이션
        └── UIManager.js              # HUD, 캐릭터 심법/무공, 4대 수련 UI, 기록 필터·스크롤 유지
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

---

## 미완성 / 향후 구현 예정 기능 (VERSION 0.3+)

- [ ] 턴제 전투 및 적 AI (`CombatManager.js`, `EnemyAI.js`, `enemies.json`)
- [ ] 탐험 및 기연 이벤트 (`ExplorationManager.js`, `events.json`)
- [ ] 소지품, 영약, 법보 및 연단 시스템 (`InventoryManager.js`, `AlchemyManager.js`, `items.json`)
- [ ] 고급 그래픽 확장 (`CharacterController`, 파츠 레이어 합성, 경지별 복합 오라, 다중 이펙트 시스템)
- [ ] 최종 엔딩 (천하제일 / 승천)
