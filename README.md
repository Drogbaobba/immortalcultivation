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

## 프로젝트 구조 (VERSION 0.1 완성)

```
ImmortalCultivation/
├── index.html                        # 메인 HTML 및 반응형 UI 셸
├── style.css                         # 동양 선협 픽셀·수묵 스타일시트
├── README.md                         # 프로젝트 안내 및 진행 현황
├── data/
│   ├── realms.json                   # 10대 경지(범인~도겁기) × 1~9성 데이터
│   ├── roots.json                    # 오행 영근(금/목/수/화/토) 및 5등급(하품~선품)
│   ├── talents.json                  # 5종 선천 천부 데이터
│   └── localData.js                  # file:// 직접 실행용 JSON 폴백
└── js/
    ├── main.js                       # 진입점
    ├── game.js                       # Game 퍼사드 (로직·렌더러·UI 연결)
    ├── core/
    │   ├── EventManager.js           # Pub/Sub 이벤트 버스
    │   ├── DataLoader.js             # JSON / 로컬 폴백 데이터 로더
    │   ├── TimeManager.js            # 게임 내부 선력 달력, 자동 진행(배속/정지), 기간 이동
    │   ├── SaveManager.js            # LocalStorage 저장·불러오기·JSON 백업/복구
    │   └── GameManager.js            # 게임 상태 및 생명주기 관리
    ├── character/
    │   ├── Character.js              # 캐릭터 모델, 8대 능력치, HP/MP/SP, 경지/수명, 수련 숙련도
    │   └── CharacterGenerator.js     # 도호, 영근·등급, 천부, 초기 능력치 랜덤 생성
    ├── cultivation/
    │   ├── MeditationManager.js      # 기간 선택형 좌선 수련 및 영기 축적(깨달음 보너스 포함)
    │   ├── CultivationManager.js     # 육체 단련(근력·체질 성장) 및 조식 휴양
    │   └── BreakthroughManager.js    # 1~9성 성급 승급 및 대경지 돌파(성공률·수명·능력치 보너스)
    ├── systems/
    │   └── LifeRecordManager.js      # 현생 일지 기록 및 영구 사망/귀은 인생 기록 보존
    └── ui/
        ├── PixelRenderer.js          # Canvas 2D 픽셀 아트 선협 배경, 수행자 및 수련/돌파 이펙트
        └── UIManager.js              # HUD, 시간 제어, 캐릭터 생성, 수련/기록 패널, 영면 모달
```

---

## 완료된 기능 (VERSION 0.1 완료)

### 1단계 — 기반 및 캐릭터 생성
- [x] 기본 프로젝트 구조 설계 (로직 / 데이터 / UI 분리, 프레임워크 미사용)
- [x] `realms.json`, `roots.json`, `talents.json` 데이터 분리 및 `file://` 로컬 실행 호환
- [x] Canvas 2D 픽셀 아트 선협 배경(산수화, 보름달, 원경 정자, 구름, 초가집, 고송, 석등, 영기 입자) 및 수행자 스프라이트 + 영근 속성 오라
- [x] 타이틀 화면 (새 수행 시작 / 기존 저장 이어하기 미리보기)
- [x] 캐릭터 생성 시스템 (도호, 랜덤 오행 영근·등급, 5종 천부, 8대 능력치, HP/MP/SP/수명/초기 영석)
- [x] 메인 화면 구성 (상단 HUD, 중앙 캔버스·상태바, 우측/하단 상세 패널, 하단 6대 메뉴 바)
- [x] LocalStorage 자동/수동 저장, 불러오기, JSON 백업 내보내기 및 복구

### 2단계 — 시간 진행, 수련, 돌파 및 영구 사망
- [x] 게임 내부 선력 달력(`TimeManager.js`): 자동 시간 진행(`▶ 자동` / `⏸ 정지`, `1배속 / 3배속 / 10배속`) 및 직접 기간 선택(`1일 / 10일 / 1개월 / 6개월 / 1년`)
- [x] 기간 선택형 **좌선 수련** 및 **영기 축적** (`MeditationManager.js`) — 자동 진행 시 좌선 유지 옵션, 오성·기연 기반 깨달음 보너스
- [x] **육체 단련** 및 **조식 휴양** (`CultivationManager.js`) — 근력/체질 숙련도 누적 성장 및 HP/SP 파생 능력치 실시간 반영
- [x] **경지 및 1~9성 돌파** (`BreakthroughManager.js`) — 성급 승급 및 대경지 돌파(예상 성공률·능력치·수명 증가량 표시, 돌파 실패 반동, 캔버스 빛기둥 이펙트)
- [x] **수명 관리 및 영구 사망** (`LifeRecordManager.js`) — 수명 소진 또는 HP 0 도달 시 영구 사망 처리(저장 슬롯 삭제), 인생 요약 오버레이 및 `기록` 탭 영구 보관

---

## 미완성 / 향후 구현 예정 기능 (VERSION 0.2+)

- [ ] 심법·무공·호흡법·오도 시스템 (`techniques.json`)
- [ ] 턴제 전투 및 적 AI (`CombatManager.js`, `EnemyAI.js`, `enemies.json`)
- [ ] 탐험 및 기연 이벤트 (`ExplorationManager.js`, `events.json`)
- [ ] 소지품, 영약, 법보 및 연단 시스템 (`InventoryManager.js`, `AlchemyManager.js`, `items.json`)
- [ ] 최종 엔딩 (천하제일 / 승천)
