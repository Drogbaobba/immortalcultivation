/**
 * UIManager: pure presentation & DOM interaction layer (Version 0.2).
 * Connects GameManager events to HUD, Character sheet (with techniques & mastery),
 * 4-activity Cultivation panel (with efficiency breakdown & expected vs actual resource planning),
 * Life Records (with filter & preserved scroll), and PixelRenderer animations.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  const ACTIVITY_TABS = [
    { id: 'meditate', name: '좌선', hanja: '坐禪' },
    { id: 'body_train', name: '육체 단련', hanja: '鍛體' },
    { id: 'martial_train', name: '무공 연마', hanja: '練武' },
    { id: 'comprehend', name: '오도', hanja: '悟道' }
  ];

  class UIManager {
    constructor(gameManager, pixelRenderer) {
      this.gm = gameManager;
      this.renderer = pixelRenderer;
      this.recordFilter = 'all'; // 'all' | 'milestone'
      this.deathViewTab = 'summary'; // 'summary' | 'all_records'
      this.selectedArchiveKey = null;
      this.archiveViewMode = 'all'; // 'all' | 'highlights'
      this._lastRenderedTab = null;

      // Exploration movement input state (completely decoupled from game time)
      this._keys = { left: false, right: false };
      this._holdMoveDir = 0;

      this.el = this._cacheElements();
      this._bindStaticEvents();
      this._bindGameEvents();
      this._bindExplorationRenderer();
    }

    _cacheElements() {
      const $ = (id) => document.getElementById(id);
      return {
        topHud: $('top-hud'),
        hudName: $('hud-name'),
        hudRealm: $('hud-realm'),
        hudAgeLife: $('hud-age-life'),
        hudStones: $('hud-stones'),
        hudDate: $('hud-date'),
        btnToggleAuto: $('btn-toggle-auto'),
        btnTimeSpeed: $('btn-time-speed'),
        btnQuickSave: $('btn-quick-save'),

        sceneOverlay: $('scene-overlay'),
        sceneLocation: $('scene-location'),
        sceneAutoPill: $('scene-auto-pill'),
        exploreControlsBar: $('explore-controls-bar'),
        btnMoveLeft: $('btn-move-left'),
        btnMoveRight: $('btn-move-right'),
        btnExploreInteract: $('btn-explore-interact'),
        barQi: $('bar-qi'),
        valQi: $('val-qi'),
        barHp: $('bar-hp'),
        valHp: $('val-hp'),
        barMp: $('bar-mp'),
        valMp: $('val-mp'),
        barSp: $('bar-sp'),
        valSp: $('val-sp'),

        titleOverlay: $('title-overlay'),
        btnStartNew: $('btn-start-new'),
        btnContinue: $('btn-continue'),
        titleSaveInfo: $('title-save-info'),

        creationOverlay: $('creation-overlay'),
        btnBackTitle: $('btn-back-title'),
        inputCharName: $('input-char-name'),
        btnRandomName: $('btn-random-name'),
        createRootCard: $('create-root-card'),
        createRootGrade: $('create-root-grade'),
        createRootName: $('create-root-name'),
        createRootHanja: $('create-root-hanja'),
        createRootDesc: $('create-root-desc'),
        createEfficiency: $('create-efficiency'),
        createTalentCard: $('create-talent-card'),
        createTalentName: $('create-talent-name'),
        createTalentHanja: $('create-talent-hanja'),
        createTalentDesc: $('create-talent-desc'),
        createTalentEffect: $('create-talent-effect'),
        createStatsGrid: $('create-stats-grid'),
        createHp: $('create-hp'),
        createMp: $('create-mp'),
        createSp: $('create-sp'),
        createLifespan: $('create-lifespan'),
        createStones: $('create-stones'),
        btnReroll: $('btn-reroll'),
        btnConfirmCreate: $('btn-confirm-create'),

        deathOverlay: $('death-overlay'),
        deathSubtitle: $('death-subtitle'),
        deathSummaryBody: $('death-summary-body'),
        btnDeathExport: $('btn-death-export'),
        btnReincarnate: $('btn-reincarnate'),

        sidePanel: $('side-panel'),
        panelContent: $('panel-content'),
        bottomNav: $('bottom-nav'),
        navButtons: Array.from(document.querySelectorAll('#bottom-nav .nav-btn')),
        toastContainer: $('toast-container'),
        inputImportFile: $('input-import-file')
      };
    }

    _bindStaticEvents() {
      this.el.btnStartNew.addEventListener('click', () => {
        if (this.gm.hasExistingSave()) {
          const ok = global.confirm(
            '기존 저장 데이터가 있습니다. 새로운 수행자를 생성하시겠습니까?\n(기존 기록은 새 캐릭터 입문 시 교체됩니다)'
          );
          if (!ok) return;
        }
        this.gm.beginCharacterCreation();
      });

      this.el.btnContinue.addEventListener('click', () => {
        const res = this.gm.continueSavedGame();
        if (!res.ok) {
          this.showToast(res.error || '불러오기에 실패했습니다.');
        } else if (res.migrated) {
          this.showToast(`기존 ${res.fromVersion} 저장 데이터를 안전하게 백업 후 v0.2로 불러왔습니다.`);
        } else {
          this.showToast('이전 수련 기록을 불러왔습니다.');
        }
      });

      this.el.btnBackTitle.addEventListener('click', () => {
        this.gm.returnFromCreation();
      });

      this.el.btnRandomName.addEventListener('click', () => {
        this.el.inputCharName.value = this.gm.generateRandomName();
      });

      this.el.btnReroll.addEventListener('click', () => {
        this.gm.rerollCandidate();
      });

      this.el.btnConfirmCreate.addEventListener('click', () => {
        const rawName = this.el.inputCharName.value.trim();
        if (!rawName) {
          this.showToast('도호(이름)를 입력하거나 무작위 버튼을 눌러주세요.');
          this.el.inputCharName.focus();
          return;
        }
        this.gm.confirmCharacterCreation(rawName);
        this.showToast(`${rawName} 도우, 선도의 길에 입문하였습니다.`);
      });

      this.el.inputCharName.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          this.el.btnConfirmCreate.click();
        }
      });

      this.el.btnToggleAuto.addEventListener('click', () => {
        const running = this.gm.toggleAutoTime();
        this.showToast(
          running
            ? `자동 시간 진행을 시작했습니다 (${this.gm.time.getSpeed()}일/초).`
            : '자동 시간 진행을 정지했습니다.'
        );
      });

      this.el.btnTimeSpeed.addEventListener('click', () => {
        const speed = this.gm.cycleTimeSpeed();
        this.showToast(`자동 진행 속도를 ${speed}배속(${speed}일/초)으로 변경했습니다.`);
      });

      this.el.btnQuickSave.addEventListener('click', () => {
        const res = this.gm.saveCurrentGame();
        if (res.ok) {
          this.showToast('현재 수련 상태가 저장되었습니다 (v0.2.0).');
        } else {
          this.showToast(res.error || '저장에 실패했습니다.');
        }
      });

      if (this.el.btnDeathExport) {
        this.el.btnDeathExport.addEventListener('click', () => {
          const chName = this.gm.character ? this.gm.character.name : 'seondorok';
          const json = this.gm.exportSaveJson();
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `seondorok_v02_backup_${chName}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          this.showToast('사망 캐릭터와 전체 기록이 포함된 JSON 백업을 내려받았습니다.');
        });
      }

      this.el.btnReincarnate.addEventListener('click', () => {
        this.gm.beginCharacterCreation();
      });

      this.el.navButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const tab = btn.dataset.tab;
          this.gm.setActiveTab(tab);
        });
      });

      this.el.inputImportFile.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const res = this.gm.importSaveJson(String(reader.result || ''));
          if (res.ok) {
            this.showToast('백업 데이터를 성공적으로 복구했습니다.');
          } else {
            this.showToast(res.error || '복구에 실패했습니다.');
          }
          this.el.inputImportFile.value = '';
        };
        reader.readAsText(file);
      });

      // Exploration keyboard controls (ArrowLeft/Right, A/D, E/Space/Enter) — guarded against input focus & non-field states
      const isExplorationFieldActive = () =>
        this.gm.phase === 'playing' &&
        this.gm.activeTab === 'exploration' &&
        this.gm.exploration.viewMode === 'field';

      const isTextInputFocused = () => {
        const el = document.activeElement;
        if (!el) return false;
        const tag = el.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
      };

      global.addEventListener('keydown', (e) => {
        if (!isExplorationFieldActive() || isTextInputFocused()) return;
        const code = e.code;
        if (code === 'ArrowLeft' || code === 'KeyA') {
          this._keys.left = true;
          e.preventDefault();
        } else if (code === 'ArrowRight' || code === 'KeyD') {
          this._keys.right = true;
          e.preventDefault();
        } else if ((code === 'KeyE' || code === 'Space' || code === 'Enter') && !e.repeat) {
          e.preventDefault();
          this._triggerExplorationInteract();
        }
      });

      global.addEventListener('keyup', (e) => {
        const code = e.code;
        if (code === 'ArrowLeft' || code === 'KeyA') this._keys.left = false;
        if (code === 'ArrowRight' || code === 'KeyD') this._keys.right = false;
      });

      global.addEventListener('blur', () => {
        this._keys.left = false;
        this._keys.right = false;
        this._holdMoveDir = 0;
      });

      // On-screen exploration movement & interact buttons (mouse/touch support)
      const bindHold = (btn, dir) => {
        if (!btn) return;
        const startHold = (e) => {
          e.preventDefault();
          this._holdMoveDir = dir;
        };
        const stopHold = () => {
          if (this._holdMoveDir === dir) this._holdMoveDir = 0;
        };
        btn.addEventListener('pointerdown', startHold);
        btn.addEventListener('pointerup', stopHold);
        btn.addEventListener('pointerleave', stopHold);
        btn.addEventListener('pointercancel', stopHold);
        // Single click step fallback
        btn.addEventListener('click', () => {
          if (!isExplorationFieldActive()) return;
          this.gm.updateExplorationMovement(dir, 0.28);
          this._syncExplorePositionIndicators();
        });
      };
      bindHold(this.el.btnMoveLeft, -1);
      bindHold(this.el.btnMoveRight, 1);

      if (this.el.btnExploreInteract) {
        this.el.btnExploreInteract.addEventListener('click', () => {
          this._triggerExplorationInteract();
        });
      }
    }

    _bindExplorationRenderer() {
      this.renderer.setExplorationProvider(() => {
        const exp = this.gm.exploration;
        const data = this.gm.dataLoader.getExplorationData();
        return {
          zone: exp.getCurrentZone(),
          player: exp.player,
          isMoving: exp.isMoving,
          objectStates: exp.objectStates,
          currentTotalDays: this.gm.time.totalDays,
          nearbyObjectId: exp.nearbyObjectId,
          parallaxConfig: data ? data.parallax : null
        };
      });

      this.renderer.setFrameHook((dt) => {
        if (
          this.gm.phase !== 'playing' ||
          this.gm.activeTab !== 'exploration' ||
          this.gm.exploration.viewMode !== 'field'
        ) {
          return;
        }
        let dir = 0;
        if (this._keys.left || this._holdMoveDir < 0) dir -= 1;
        if (this._keys.right || this._holdMoveDir > 0) dir += 1;
        const res = this.gm.updateExplorationMovement(dir, dt);
        if (res.moved) {
          this._syncExplorePositionIndicators();
        }
      });
    }

    _triggerExplorationInteract(objectId = null) {
      const res = this.gm.interactWithExplorationObject(objectId);
      if (!res.ok) {
        if (res.error) this.showToast(res.error);
      } else if (res.summaryText) {
        this.showToast(res.summaryText);
      }
    }

    _bindGameEvents() {
      this.gm.events.on('game:ready', () => {
        this._renderTitleScreen();
        this._renderPhase('title');
      });

      this.gm.events.on('phase:changed', ({ phase }) => {
        this._renderPhase(phase);
      });

      this.gm.events.on('character:candidateRolled', ({ candidate, suggestedName }) => {
        if (suggestedName) {
          this.el.inputCharName.value = suggestedName;
        }
        this._renderCandidate(candidate);
      });

      this.gm.events.on('state:updated', () => {
        this._renderPlayingState();
      });

      this.gm.events.on('ui:tabChanged', ({ tab }) => {
        this._updateNavButtons(tab);
        this._renderSidePanel(tab);
      });

      this.gm.events.on('cultivation:animation', (payload) => {
        this.renderer.setActivityAnimation(payload);
      });

      this.gm.events.on('scene:modeChanged', ({ mode }) => {
        this._keys.left = false;
        this._keys.right = false;
        this._holdMoveDir = 0;
        this.renderer.setSceneMode(mode);
        if (this.el.exploreControlsBar) {
          this.el.exploreControlsBar.classList.toggle('hidden', mode !== 'exploration');
        }
      });

      this.gm.events.on('exploration:nearbyChanged', () => {
        this._updateExploreNearbyUI();
      });

      this.gm.events.on('cultivation:effect', ({ type }) => {
        this.renderer.triggerEffect(type);
      });

      this.gm.events.on('notification', ({ message }) => {
        if (message) this.showToast(message);
      });

      this.gm.events.on('character:died', ({ summary }) => {
        this._renderDeathOverlay(summary);
      });
    }

    _renderPhase(phase) {
      const isTitle = phase === 'title';
      const isCreating = phase === 'creating';
      const isPlaying = phase === 'playing';
      const isDead = phase === 'dead';
      const showMainChrome = isPlaying || isDead;

      this.el.titleOverlay.classList.toggle('hidden', !isTitle);
      this.el.creationOverlay.classList.toggle('hidden', !isCreating);
      this.el.deathOverlay.classList.toggle('hidden', !isDead);
      this.el.topHud.classList.toggle('hidden', !showMainChrome);
      this.el.sceneOverlay.classList.toggle('hidden', !showMainChrome);
      this.el.sidePanel.classList.toggle('hidden', !showMainChrome);
      this.el.bottomNav.classList.toggle('hidden', !showMainChrome);

      if (isTitle) {
        this.renderer.setActivityAnimation({ state: 'idle', mode: 'reset' });
        this._renderTitleScreen();
      }
      if (showMainChrome) {
        this._renderPlayingState();
      }
      if (isDead && this.gm.lastDeathSummary) {
        this._renderDeathOverlay(this.gm.lastDeathSummary);
      }
    }

    _renderTitleScreen() {
      const loaded = this.gm.save.load();
      if (loaded && loaded.data && loaded.data.character && loaded.data.character.isAlive !== false) {
        const ch = loaded.data.character;
        const realm = this.gm.dataLoader.getRealm(ch.realmIndex || 0);
        const realmName = realm ? `${realm.name} ${ch.realmStar || 1}성` : '범인 1성';
        const verTag = loaded.version ? `v${loaded.version}` : 'v0.1.0';
        this.el.btnContinue.classList.remove('hidden');
        this.el.titleSaveInfo.classList.remove('hidden');
        this.el.titleSaveInfo.textContent = `최근 저장 (${verTag}): ${ch.name} (${realmName}, ${ch.ageYears}세)`;
      } else {
        this.el.btnContinue.classList.add('hidden');
        this.el.titleSaveInfo.classList.add('hidden');
      }
    }

    _renderCandidate(c) {
      if (!c) return;

      this.el.createRootName.textContent = c.element.name;
      this.el.createRootName.style.color = c.element.color;
      this.el.createRootHanja.textContent = c.element.hanja;
      this.el.createRootDesc.textContent = `${c.element.description} (${c.grade.description})`;

      this.el.createRootGrade.textContent = `${c.grade.name} (${c.grade.hanja})`;
      this.el.createRootGrade.style.color = c.grade.color;
      this.el.createRootCard.style.borderLeftColor = c.element.color;
      this.el.createEfficiency.textContent = `×${c.efficiency.toFixed(2)}`;

      this.el.createTalentName.textContent = c.talent.name;
      this.el.createTalentName.style.color = c.talent.color;
      this.el.createTalentHanja.textContent = c.talent.hanja;
      this.el.createTalentDesc.textContent = c.talent.description;
      this.el.createTalentEffect.textContent = c.talent.effectsText;
      this.el.createTalentCard.style.borderLeftColor = c.talent.color;

      this.el.createStatsGrid.innerHTML = this._buildStatsGridHtml(c.stats, 22);

      this.el.createHp.textContent = c.maxHp;
      this.el.createMp.textContent = c.maxMp;
      this.el.createSp.textContent = c.maxSp;
      this.el.createLifespan.textContent = `${c.ageYears}/${c.lifespan}세`;
      this.el.createStones.textContent = c.spiritStones;

      this.renderer.setVisualProfile({
        color: c.element.color,
        auraColor: c.element.auraColor,
        auraTier: 1,
        isAutoActive: false
      });
      this.renderer.setActivityAnimation({ state: 'meditate', mode: 'sustain' });
    }

    _renderPlayingState() {
      const ch = this.gm.character;
      if (!ch) return;

      const realmInfo = ch.getRealmInfo(this.gm.dataLoader);
      const rootInfo = ch.getRootInfo(this.gm.dataLoader);
      const reqQi = ch.getRequiredQi(this.gm.dataLoader);
      const date = this.gm.time.getDate();
      const isAuto = this.gm.time.isAutoRunning;
      const speed = this.gm.time.getSpeed();

      this.el.hudName.textContent = ch.name;
      this.el.hudRealm.textContent = realmInfo.label;
      this.el.hudAgeLife.textContent = `${ch.ageYears} / ${ch.lifespan}세`;
      this.el.hudStones.textContent = `${ch.spiritStones.toLocaleString()}`;
      this.el.hudDate.textContent = date.formatted;

      this.el.btnToggleAuto.textContent = isAuto ? '⏸ 정지' : '▶ 자동';
      this.el.btnToggleAuto.classList.toggle('btn-auto-active', isAuto);
      this.el.btnToggleAuto.disabled = !ch.isAlive;
      this.el.btnTimeSpeed.textContent = `${speed}배속`;
      this.el.btnTimeSpeed.disabled = !ch.isAlive;
      this.el.btnQuickSave.disabled = !ch.isAlive;
      this.el.sceneAutoPill.classList.toggle('hidden', !isAuto);
      if (isAuto) {
        this.el.sceneAutoPill.textContent = this.gm.autoMeditate
          ? `자동 좌선 중 (${speed}일/초)`
          : `시간 진행 중 (${speed}일/초)`;
      }

      const isExploreField =
        this.gm.activeTab === 'exploration' && this.gm.exploration.viewMode === 'field';
      if (this.el.exploreControlsBar) {
        this.el.exploreControlsBar.classList.toggle('hidden', !isExploreField || !ch.isAlive);
      }
      if (isExploreField) {
        const reg = this.gm.exploration.getCurrentRegion();
        const zone = this.gm.exploration.getCurrentZone();
        this.el.sceneLocation.textContent = zone
          ? `${reg ? reg.name : ''} · ${zone.name} (영기 ×${(zone.qiDensity || 1).toFixed(1)})`
          : '탐험 현장';
      } else {
        const loc = this.gm.dataLoader.getLocation(ch.locationId);
        this.el.sceneLocation.textContent = `${loc.name} (영기 ×${loc.qiDensity.toFixed(1)})`;
      }

      const qiInfo = this._getQiDisplay(ch, reqQi);
      this.el.barQi.style.width = `${qiInfo.pct}%`;
      this.el.valQi.textContent = qiInfo.barText;
      this._setBar(this.el.barHp, this.el.valHp, ch.hp, ch.maxHp);
      this._setBar(this.el.barMp, this.el.valMp, ch.mp, ch.maxMp);
      this._setBar(this.el.barSp, this.el.valSp, ch.sp, ch.maxSp);

      this.renderer.setVisualProfile({
        color: rootInfo.element ? rootInfo.element.color : '#5fd3bc',
        auraColor: rootInfo.element ? rootInfo.element.auraColor : '#a4f3e2',
        auraTier: realmInfo.realm ? realmInfo.realm.auraTier : 0,
        isAutoActive: isAuto && this.gm.autoMeditate
      });

      this._updateNavButtons(this.gm.activeTab);
      this._renderSidePanel(this.gm.activeTab);
    }

    _renderDeathOverlay(summary) {
      if (!summary) return;
      const fullRecords =
        this.gm.character && Array.isArray(this.gm.character.records)
          ? this.gm.character.records
          : [];
      this.el.deathSubtitle.textContent = `${summary.name} · ${summary.realmLabel} · 향년 ${summary.ageYears}세 (${summary.status})`;

      const highlightsHtml =
        summary.highlights && summary.highlights.length
          ? summary.highlights
              .map(
                (h) => `
                <div class="record-entry milestone">
                  <span class="record-date">${this._escape(h.date)}</span>
                  <div>${this._escape(h.text)}</div>
                </div>
              `
              )
              .join('')
          : '<p class="destiny-desc">기록된 주요 발자취가 없습니다.</p>';

      const fullRecordsHtml = fullRecords.length
        ? fullRecords
            .map((r) => {
              const isMilestone = r.type === 'milestone';
              return `
                <article class="record-entry ${isMilestone ? 'milestone' : ''}">
                  <div class="record-entry-head">
                    <span class="record-date">${this._escape(r.date)}</span>
                    <span class="record-badge ${isMilestone ? 'badge-milestone' : ''}">${isMilestone ? '주요' : '수련'}</span>
                  </div>
                  <div class="record-body">${this._escape(r.text)}</div>
                </article>
              `;
            })
            .join('')
        : '<p class="destiny-desc">보존된 일지가 없습니다.</p>';

      const summarySectionHtml = `
        <div class="info-kv-list">
          <div class="info-kv"><span>최종 경지</span><strong class="accent-gold">${this._escape(summary.realmLabel)}</strong></div>
          <div class="info-kv"><span>영근 / 천부</span><strong>${this._escape(summary.rootLabel)} · ${this._escape(summary.talentName)}</strong></div>
          <div class="info-kv"><span>수명</span><strong>${summary.ageYears}세 / ${summary.lifespan}세</strong></div>
          <div class="info-kv"><span>좌선 / 단련 / 무공 / 오도</span><strong>${summary.totalMeditationDays} / ${summary.totalBodyDays} / ${summary.totalMartialDays || 0} / ${summary.totalComprehendDays || 0}일</strong></div>
          <div class="info-kv"><span>경지 돌파 횟수</span><strong class="accent-jade">${summary.breakthroughCount}회 (대경지 ${summary.realmBreakthroughCount}회)</strong></div>
          <div class="info-kv"><span>마지막 선력</span><strong>${this._escape(summary.finalDate)}</strong></div>
        </div>
        <span class="section-label" style="margin-top:4px;">생전 주요 행적 (요약)</span>
        <div class="record-list">${highlightsHtml}</div>
      `;

      const fullRecordsSectionHtml = `
        <span class="section-label">보존된 전체 인생 기록 (${fullRecords.length}건)</span>
        <div id="death-full-records-scroll" class="record-scroll-area death-full-records">
          <div class="record-list">${fullRecordsHtml}</div>
        </div>
      `;

      this.el.deathSummaryBody.innerHTML = `
        <div class="death-view-tabs" role="tablist" aria-label="좌화 기록 보기 전환">
          <button class="death-tab-btn ${this.deathViewTab === 'summary' ? 'active' : ''}" data-death-tab="summary" type="button">생애 요약</button>
          <button class="death-tab-btn ${this.deathViewTab === 'all_records' ? 'active' : ''}" data-death-tab="all_records" type="button">전체 인생 기록 (${fullRecords.length}건)</button>
        </div>
        ${this.deathViewTab === 'all_records' ? fullRecordsSectionHtml : summarySectionHtml}
      `;

      this.el.deathSummaryBody.querySelectorAll('.death-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.deathViewTab = btn.dataset.deathTab === 'all_records' ? 'all_records' : 'summary';
          this._renderDeathOverlay(summary);
        });
      });
    }

    _getQiDisplay(ch, reqQi) {
      const current = Math.floor(ch.qi);
      const required = Math.max(1, Math.floor(reqQi));
      const ready = current >= required;
      const overflow = Math.max(0, current - required);
      const pct = ready ? 100 : Math.min(99, Math.floor((current / required) * 100));
      const shown = ready ? required : current;
      const overflowText = overflow > 0 ? ` (+${overflow.toLocaleString()})` : '';
      return {
        current,
        required,
        ready,
        overflow,
        pct,
        barText: `${shown.toLocaleString()} / ${required.toLocaleString()}${overflowText}`,
        detailText: `${shown.toLocaleString()} / ${required.toLocaleString()}${overflowText}`
      };
    }

    _setBar(barEl, textEl, current, max) {
      const pct = max > 0 ? Math.min(100, Math.max(0, (current / max) * 100)) : 0;
      barEl.style.width = `${pct.toFixed(1)}%`;
      textEl.textContent = `${Math.floor(current).toLocaleString()} / ${Math.floor(max).toLocaleString()}`;
    }

    _updateNavButtons(activeTab) {
      this.el.navButtons.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === activeTab);
      });
    }

    _renderSidePanel(tab) {
      const ch = this.gm.character;
      if (!ch) return;

      const sameTab = this._lastRenderedTab === tab;
      const prevPanelScroll = sameTab ? this.el.panelContent.scrollTop : 0;
      const prevCurrentRecEl = sameTab ? document.getElementById('current-records-scroll') : null;
      const prevArchiveRecEl = sameTab ? document.getElementById('archive-records-scroll') : null;
      const prevArchiveDetailEl = sameTab ? document.getElementById('archive-detail-scroll') : null;
      const prevCurrentScroll = prevCurrentRecEl ? prevCurrentRecEl.scrollTop : 0;
      const prevArchiveScroll = prevArchiveRecEl ? prevArchiveRecEl.scrollTop : 0;
      const prevArchiveDetailScroll = prevArchiveDetailEl ? prevArchiveDetailEl.scrollTop : 0;

      switch (tab) {
        case 'character':
          this._renderCharacterTab(ch);
          break;
        case 'cultivation':
          this._renderCultivationTab(ch);
          break;
        case 'combat':
          this._renderPlannedTab(
            '戰',
            '전투 (턴제 무공 · 술법 대결)',
            '일반 공격, 무공, 술법, 방어, 회피, 영약 사용, 도주 및 지능형 요수 AI 시스템이 향후 버전에 추가됩니다.',
            '향후 버전 (v0.3+) 구현 예정'
          );
          break;
        case 'exploration':
          this._renderExplorationTab(ch);
          break;
        case 'inventory':
          this._renderPlannedTab(
            '囊',
            '소지품 (영약 · 법보 · 연단)',
            '건곤낭에 보관된 영약, 법보 및 연단 재료를 관리하는 시스템이 향후 버전에 추가됩니다.',
            '향후 버전 (v0.3+) 구현 예정'
          );
          break;
        case 'records':
          this._renderRecordsTab(ch);
          break;
        default:
          this._renderCharacterTab(ch);
      }

      this._lastRenderedTab = tab;

      if (sameTab) {
        this.el.panelContent.scrollTop = prevPanelScroll;
        const nextCurrentRecEl = document.getElementById('current-records-scroll');
        const nextArchiveRecEl = document.getElementById('archive-records-scroll');
        const nextArchiveDetailEl = document.getElementById('archive-detail-scroll');
        if (nextCurrentRecEl) nextCurrentRecEl.scrollTop = prevCurrentScroll;
        if (nextArchiveRecEl) nextArchiveRecEl.scrollTop = prevArchiveScroll;
        if (nextArchiveDetailEl) nextArchiveDetailEl.scrollTop = prevArchiveDetailScroll;
      } else {
        this.el.panelContent.scrollTop = 0;
      }
    }

    // ---------- Cultivation Tab (v0.2: 4 Activities + 4 Periods + Breakdown + Partial Resource Plan) ----------

    _renderCultivationTab(ch) {
      const realmInfo = ch.getRealmInfo(this.gm.dataLoader);
      const bt = this.gm.breakthrough.getPreview(ch);
      const qiInfo = this._getQiDisplay(ch, bt.requiredQi);
      const qiPct = bt.qiPercent;

      const selectedActivity = this.gm.selectedActivity;
      const periodOptions = this.gm.dataLoader.getPeriodOptions();
      const days = this.gm.selectedPeriodDays;
      const periodLabel = IC.GameManager.formatDays(days);

      const plan = this.gm.cultivation.planActivity(ch, selectedActivity, days);
      const eff = plan.efficiency || this.gm.cultivation.calculateEfficiency(ch, selectedActivity);

      const bonusChips = [];
      if (bt.lifespanGain > 0) bonusChips.push(`수명 +${bt.lifespanGain}년`);
      if (bt.statBonuses) {
        Object.keys(bt.statBonuses).forEach((key) => {
          const val = bt.statBonuses[key];
          if (val > 0 && IC.Character.STAT_META[key]) {
            bonusChips.push(`${IC.Character.STAT_META[key].name} +${val}`);
          }
        });
      }

      const btBtnLabel = bt.isAtMaxRealmCap
        ? '도겁기 9성 극한 도달'
        : bt.isMajorRealm
        ? `대경지 돌파 (${bt.nextLabel})`
        : `성급 승급 (${bt.nextLabel})`;

      const activityBtnsHtml = ACTIVITY_TABS.map(
        (act) => `
          <button
            class="activity-tab-btn ${act.id === selectedActivity ? 'active' : ''}"
            data-activity="${act.id}"
            type="button"
          >
            <span class="act-hanja">${act.hanja}</span>
            <span>${act.name}</span>
          </button>
        `
      ).join('');

      const periodBtnsHtml = periodOptions
        .map(
          (opt) => `
          <button
            class="period-btn ${opt.days === days ? 'active' : ''}"
            data-days="${opt.days}"
            type="button"
          >${opt.label}</button>
        `
        )
        .join('');

      const lastSummary = this.gm.lastActionSummary;
      const lastSummaryHtml = lastSummary
        ? `
          <div class="action-result-box ${lastSummary.tone || ''}">
            <span class="record-date">${this._escape(lastSummary.date)} · ${this._escape(lastSummary.title)}</span>
            <div>${this._escape(lastSummary.detail)}</div>
            ${
              lastSummary.metaLines && lastSummary.metaLines.length
                ? lastSummary.metaLines
                    .map((line) => `<div class="action-meta-line">${this._escape(line)}</div>`)
                    .join('')
                : ''
            }
          </div>
        `
        : '';

      const activeCardHtml = this._buildActivityDetailCard(ch, selectedActivity, days, periodLabel, plan, eff);

      this.el.panelContent.innerHTML = `
        <div class="panel-header">
          <h2 class="panel-title">수련 (修煉)</h2>
          <span class="panel-subtitle">${this._escape(realmInfo.label)}</span>
        </div>

        ${lastSummaryHtml}

        <!-- 경지 및 돌파 카드 -->
        <div class="info-box gold-frame">
          <div class="box-title-row">
            <span class="section-label">경지 및 돌파</span>
            <span class="destiny-hanja">${this._escape(realmInfo.hanja)} · ${ch.realmStar}성</span>
          </div>
          <div class="exp-row">
            <div class="exp-row-head">
              <span>영기 축적 (${qiPct}%)${bt.canAttempt ? '<span class="qi-ready-tag">돌파 가능</span>' : ''}</span>
              <strong class="accent-jade">${this._escape(qiInfo.detailText)}</strong>
            </div>
            <div class="vital-track">
              <div class="vital-fill fill-qi" style="width: ${qiPct}%"></div>
            </div>
          </div>
          <div class="info-kv-list">
            <div class="info-kv"><span>다음 목표</span><strong class="accent-gold">${this._escape(bt.nextLabel)}</strong></div>
            ${
              bt.isAtMaxRealmCap
                ? ''
                : `<div class="info-kv"><span>예상 돌파 성공률</span><strong>${bt.successPercent}%</strong></div>`
            }
          </div>
          ${
            bonusChips.length
              ? `<div class="bonus-chips">${bonusChips.map((c) => `<span class="bonus-chip">${this._escape(c)}</span>`).join('')}</div>`
              : ''
          }
          <button
            id="btn-breakthrough"
            class="btn-gold cult-action-btn ${bt.canAttempt ? 'btn-breakthrough-ready' : ''}"
            type="button"
            ${bt.canAttempt && ch.isAlive ? '' : 'disabled'}
          >${this._escape(btBtnLabel)}</button>
        </div>

        <!-- 4대 수련 활동 & 기간 선택 -->
        <div class="info-box">
          <div class="box-title-row">
            <span class="section-label">수련 활동 선택</span>
            <span class="panel-subtitle">기간: ${this._escape(periodLabel)}</span>
          </div>
          <div class="activity-selector">${activityBtnsHtml}</div>
          <div class="period-selector period-4">${periodBtnsHtml}</div>
        </div>

        ${activeCardHtml}
      `;

      // Bind dynamic cultivation events
      this.el.panelContent.querySelectorAll('.activity-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.gm.setSelectedActivity(btn.dataset.activity);
        });
      });

      this.el.panelContent.querySelectorAll('.period-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pickedDays = Number(btn.dataset.days) || 10;
          this.gm.setSelectedPeriod(pickedDays);
        });
      });

      const btBtn = document.getElementById('btn-breakthrough');
      if (btBtn) {
        btBtn.addEventListener('click', () => {
          const res = this.gm.attemptBreakthrough();
          if (!res.ok) this.showToast(res.error);
          else if (res.summaryText) this.showToast(res.summaryText);
        });
      }

      const runBtn = document.getElementById('btn-run-activity');
      if (runBtn) {
        runBtn.addEventListener('click', () => {
          const res = this.gm.performActivity(selectedActivity, days);
          if (!res.ok) this.showToast(res.error);
          else if (res.summaryText) this.showToast(res.summaryText);
        });
      }

      const restBtn = document.getElementById('btn-rest');
      if (restBtn) {
        restBtn.addEventListener('click', () => {
          const res = this.gm.performRest(10);
          if (!res.ok) this.showToast(res.error);
          else if (res.summaryText) this.showToast(res.summaryText);
        });
      }

      const autoChk = document.getElementById('chk-auto-meditate');
      if (autoChk) {
        autoChk.addEventListener('change', () => {
          this.gm.setAutoMeditate(autoChk.checked);
        });
      }
    }

    _buildActivityDetailCard(ch, activityType, days, periodLabel, plan, eff) {
      const actMeta = ACTIVITY_TABS.find((a) => a.id === activityType) || ACTIVITY_TABS[0];
      const exp = plan.expectedGrowth || {};
      const actBase = plan.actualBaseGrowth || {};

      let progressHtml = '';
      let expectedLines = '';

      if (activityType === 'meditate') {
        const eqInt = ch.getEquippedInternal();
        const def = eqInt ? this.gm.dataLoader.getInternalTechnique(eqInt.id) : null;
        const stage = eqInt ? this.gm.dataLoader.getMasteryStage(eqInt.level) : null;
        const pct = stage && stage.requiredExp ? Math.min(100, Math.floor((eqInt.exp / stage.requiredExp) * 100)) : 100;
        const expText = stage && stage.requiredExp ? `${eqInt.exp} / ${stage.requiredExp}` : '화경 달성';

        progressHtml = `
          <div class="exp-row">
            <div class="exp-row-head">
              <span>장착 심법: ${this._escape(def ? def.name : '-')} (${this._escape(stage ? stage.name : '')})</span>
              <strong>${expText}</strong>
            </div>
            <div class="vital-track"><div class="vital-fill fill-qi" style="width: ${pct}%"></div></div>
          </div>
        `;
        expectedLines = `
          <div class="info-kv"><span>${this._escape(periodLabel)} 예상 성장</span><strong class="accent-jade">영기 +${(exp.qi || 0).toLocaleString()} · 심법 숙련 +${(exp.internalExp || 0).toLocaleString()}</strong></div>
          <div class="info-kv"><span>예상 자원 소모</span><strong>없음 (기혈·진기·체력 회복)</strong></div>
        `;
      } else if (activityType === 'body_train') {
        const bp = this.gm.cultivation.getBodyProgressInfo(ch);
        const strPct = Math.min(100, Math.floor((bp.strengthExp / bp.strengthNeed) * 100));
        const conPct = Math.min(100, Math.floor((bp.constitutionExp / bp.constitutionNeed) * 100));
        progressHtml = `
          <div class="exp-row">
            <div class="exp-row-head"><span>근력 숙련 (현재 ${ch.stats.strength})</span><strong>${bp.strengthExp} / ${bp.strengthNeed}</strong></div>
            <div class="vital-track"><div class="vital-fill fill-sp" style="width: ${strPct}%"></div></div>
          </div>
          <div class="exp-row">
            <div class="exp-row-head"><span>체질 숙련 (현재 ${ch.stats.constitution})</span><strong>${bp.constitutionExp} / ${bp.constitutionNeed}</strong></div>
            <div class="vital-track"><div class="vital-fill fill-hp" style="width: ${conPct}%"></div></div>
          </div>
        `;
        expectedLines = `
          <div class="info-kv"><span>${this._escape(periodLabel)} 예상 성장</span><strong class="accent-gold">근골 숙련 +${(exp.bodyExp || 0).toLocaleString()} · 보조 영기 +${(exp.passiveQi || 0).toLocaleString()}</strong></div>
          <div class="info-kv"><span>예상 자원 소모</span><strong>SP -${plan.expectedSpCost}</strong></div>
        `;
      } else if (activityType === 'martial_train') {
        const eqMar = ch.getEquippedMartial();
        const def = eqMar ? this.gm.dataLoader.getMartialTechnique(eqMar.id) : null;
        const stage = eqMar ? this.gm.dataLoader.getMasteryStage(eqMar.level) : null;
        const pct = stage && stage.requiredExp ? Math.min(100, Math.floor((eqMar.exp / stage.requiredExp) * 100)) : 100;
        const expText = stage && stage.requiredExp ? `${eqMar.exp} / ${stage.requiredExp}` : '화경 달성';
        const pMeta = def && IC.Character.STAT_META[def.primaryStat] ? IC.Character.STAT_META[def.primaryStat].name : '근력';
        const sMeta = def && IC.Character.STAT_META[def.secondaryStat] ? IC.Character.STAT_META[def.secondaryStat].name : '신식';

        progressHtml = `
          <div class="exp-row">
            <div class="exp-row-head">
              <span>장착 무공: ${this._escape(def ? def.name : '-')} (${this._escape(stage ? stage.name : '')})</span>
              <strong>${expText}</strong>
            </div>
            <div class="vital-track"><div class="vital-fill fill-mp" style="width: ${pct}%"></div></div>
          </div>
        `;
        expectedLines = `
          <div class="info-kv"><span>${this._escape(periodLabel)} 예상 성장</span><strong class="accent-jade">무공 숙련 +${(exp.martialExp || 0).toLocaleString()} · ${pMeta}/${sMeta} 숙련 +${(exp.statExp || 0).toLocaleString()}</strong></div>
          <div class="info-kv"><span>예상 자원 소모</span><strong>SP -${plan.expectedSpCost}, MP -${plan.expectedMpCost}</strong></div>
        `;
      } else if (activityType === 'comprehend') {
        const cp = this.gm.cultivation.getComprehendProgressInfo(ch);
        const compPct = Math.min(100, Math.floor((cp.comprehensionExp / cp.comprehensionNeed) * 100));
        const mindPct = Math.min(100, Math.floor((cp.mindsetExp / cp.mindsetNeed) * 100));
        progressHtml = `
          <div class="exp-row">
            <div class="exp-row-head"><span>오성 숙련 (현재 ${ch.stats.comprehension})</span><strong>${cp.comprehensionExp} / ${cp.comprehensionNeed}</strong></div>
            <div class="vital-track"><div class="vital-fill fill-qi" style="width: ${compPct}%"></div></div>
          </div>
          <div class="exp-row">
            <div class="exp-row-head"><span>심경 숙련 (현재 ${ch.stats.mindset})</span><strong>${cp.mindsetExp} / ${cp.mindsetNeed}</strong></div>
            <div class="vital-track"><div class="vital-fill fill-mp" style="width: ${mindPct}%"></div></div>
          </div>
        `;
        expectedLines = `
          <div class="info-kv"><span>${this._escape(periodLabel)} 예상 성장</span><strong class="accent-jade">오성 +${(exp.comprehensionExp || 0).toLocaleString()} · 심경 +${(exp.mindsetExp || 0).toLocaleString()} · 대오 기회</strong></div>
          <div class="info-kv"><span>예상 자원 소모</span><strong>MP -${plan.expectedMpCost}, SP -${plan.expectedSpCost}</strong></div>
        `;
      }

      // Partial-period resource or lifespan warning notice
      let noticeHtml = '';
      if (!plan.canRun && plan.blockedReason === 'resource') {
        noticeHtml = `<div class="plan-notice danger">${this._escape(plan.error)}</div>`;
      } else if (plan.willDieDuringSession) {
        noticeHtml = `<div class="plan-notice danger">주의: 잔여 수명(${plan.remainingLifespanDays}일)이 선택 기간보다 적어 ${plan.actualDays}일 진행 후 수명이 다합니다.</div>`;
      } else if (plan.stoppedByResource) {
        const actualCostParts = [];
        if (plan.actualSpCost > 0) actualCostParts.push(`SP -${plan.actualSpCost}`);
        if (plan.actualMpCost > 0) actualCostParts.push(`MP -${plan.actualMpCost}`);
        noticeHtml = `
          <div class="plan-notice warning">
            <strong>부분 진행 예고:</strong> ${this._escape(plan.resourceShortageReason)}<br />
            실제 진행: <strong>${plan.actualDays}일</strong> · 실제 소모: <strong>${actualCostParts.join(', ') || '없음'}</strong>
          </div>
        `;
      }

      const breakdownChips = (eff.breakdown || [])
        .map(
          (b) => `
          <span class="eff-chip" title="${this._escape(b.detail || '')}">
            ${this._escape(b.label)} <strong>${this._escape(b.text)}</strong>
          </span>
        `
        )
        .join('');

      const runBtnLabel =
        plan.canRun && plan.actualDays < days
          ? `${actMeta.name} 부분 진행 (${plan.actualDays}일)`
          : `${actMeta.name} 시작 (${periodLabel})`;

      const autoMedToggleHtml =
        activityType === 'meditate'
          ? `
            <label class="toggle-row">
              <input id="chk-auto-meditate" type="checkbox" ${this.gm.autoMeditate ? 'checked' : ''} />
              <span>상단 자동 시간 진행 시 좌선 수련 유지</span>
            </label>
          `
          : '';

      // Avoid unused warning while keeping actBase accessible for future debug
      void actBase;

      return `
        <div class="info-box">
          <div class="box-title-row">
            <span class="section-label">${actMeta.name} (${actMeta.hanja})</span>
            <span class="accent-jade" style="font-size:12px;font-weight:700;">총 효율 ×${eff.totalMultiplier.toFixed(2)}</span>
          </div>

          ${progressHtml}

          <div class="info-kv-list">
            ${expectedLines}
          </div>

          <div class="eff-breakdown">
            <span class="eff-breakdown-title">효율 구성 (Breakdown)</span>
            <div class="eff-chip-list">${breakdownChips}</div>
          </div>

          ${noticeHtml}

          <div class="cult-btn-pair">
            <button
              id="btn-run-activity"
              class="${activityType === 'meditate' || activityType === 'comprehend' ? 'btn-jade' : 'btn-gold'} btn-md"
              type="button"
              ${ch.isAlive && plan.canRun ? '' : 'disabled'}
            >${this._escape(runBtnLabel)}</button>
            <button id="btn-rest" class="btn-ink btn-md" type="button" ${ch.isAlive ? '' : 'disabled'}>
              조식 휴양 (10일)
            </button>
          </div>

          ${autoMedToggleHtml}
        </div>
      `;
    }

    // ---------- Character Tab (v0.2: includes Owned Internals & Martials + Mastery & Equip) ----------

    _renderCharacterTab(ch) {
      const realmInfo = ch.getRealmInfo(this.gm.dataLoader);
      const rootInfo = ch.getRootInfo(this.gm.dataLoader);
      const talent = ch.getTalentInfo(this.gm.dataLoader);
      const reqQi = ch.getRequiredQi(this.gm.dataLoader);
      const qiInfo = this._getQiDisplay(ch, reqQi);
      const medEff = this.gm.cultivation.calculateEfficiency(ch, 'meditate');
      const maxStatScale = Math.max(25, ...Object.values(ch.stats));

      const internalsHtml = ch.techniques.internals
        .map((entry) => {
          const def = this.gm.dataLoader.getInternalTechnique(entry.id);
          if (!def) return '';
          const stage = this.gm.dataLoader.getMasteryStage(entry.level);
          const isEquipped = ch.techniques.activeInternalId === entry.id;
          const pct = stage.requiredExp ? Math.min(100, Math.floor((entry.exp / stage.requiredExp) * 100)) : 100;
          const expLabel = stage.requiredExp ? `${entry.exp} / ${stage.requiredExp}` : '화경';
          const isMatch =
            rootInfo.element && def.elementId !== 'neutral' && def.elementId === rootInfo.element.id;
          const bonusPct = Math.round(((def.baseMultiplier || 1) * (1 + (stage.efficiencyBonus || 0)) - 1) * 100);

          return `
            <div class="tech-card ${isEquipped ? 'equipped' : ''}">
              <div class="tech-card-head">
                <div>
                  <strong class="tech-name">${this._escape(def.name)}</strong>
                  <span class="tech-stage-pill">${this._escape(stage.name)}</span>
                  ${isMatch ? '<span class="tech-affinity-pill">영근 친화 +15%</span>' : ''}
                </div>
                ${
                  isEquipped
                    ? '<span class="tech-equipped-tag">장착 중</span>'
                    : `<button class="btn-ink btn-xs btn-equip-internal" data-id="${this._escape(entry.id)}" type="button" ${ch.isAlive ? '' : 'disabled'}>장착</button>`
                }
              </div>
              <div class="exp-row">
                <div class="exp-row-head">
                  <span>효율 보정 +${bonusPct}%</span>
                  <strong>${expLabel}</strong>
                </div>
                <div class="vital-track"><div class="vital-fill fill-qi" style="width: ${pct}%"></div></div>
              </div>
            </div>
          `;
        })
        .join('');

      const martialsHtml = ch.techniques.martials
        .map((entry) => {
          const def = this.gm.dataLoader.getMartialTechnique(entry.id);
          if (!def) return '';
          const stage = this.gm.dataLoader.getMasteryStage(entry.level);
          const isEquipped = ch.techniques.activeMartialId === entry.id;
          const pct = stage.requiredExp ? Math.min(100, Math.floor((entry.exp / stage.requiredExp) * 100)) : 100;
          const expLabel = stage.requiredExp ? `${entry.exp} / ${stage.requiredExp}` : '화경';
          const pName = IC.Character.STAT_META[def.primaryStat] ? IC.Character.STAT_META[def.primaryStat].name : '';
          const sName = IC.Character.STAT_META[def.secondaryStat] ? IC.Character.STAT_META[def.secondaryStat].name : '';
          const bonusPct = Math.round(((def.baseMultiplier || 1) * (1 + (stage.efficiencyBonus || 0)) - 1) * 100);

          return `
            <div class="tech-card ${isEquipped ? 'equipped' : ''}">
              <div class="tech-card-head">
                <div>
                  <strong class="tech-name">${this._escape(def.name)}</strong>
                  <span class="tech-stage-pill">${this._escape(stage.name)}</span>
                  <span class="destiny-hanja">${pName}·${sName}</span>
                </div>
                ${
                  isEquipped
                    ? '<span class="tech-equipped-tag">장착 중</span>'
                    : `<button class="btn-ink btn-xs btn-equip-martial" data-id="${this._escape(entry.id)}" type="button" ${ch.isAlive ? '' : 'disabled'}>장착</button>`
                }
              </div>
              <div class="exp-row">
                <div class="exp-row-head">
                  <span>연마 보정 +${bonusPct}%</span>
                  <strong>${expLabel}</strong>
                </div>
                <div class="vital-track"><div class="vital-fill fill-mp" style="width: ${pct}%"></div></div>
              </div>
            </div>
          `;
        })
        .join('');

      this.el.panelContent.innerHTML = `
        <div class="panel-header">
          <h2 class="panel-title">수행자 정보</h2>
          <span class="panel-subtitle">${this._escape(realmInfo.hanja)} · ${ch.realmStar}성</span>
        </div>

        <div class="info-box gold-frame">
          <span class="section-label">경지 및 기본 상태</span>
          <div class="info-kv-list">
            <div class="info-kv"><span>도호</span><strong>${this._escape(ch.name)}</strong></div>
            <div class="info-kv"><span>현재 경지</span><strong class="accent-gold">${this._escape(realmInfo.label)}</strong></div>
            <div class="info-kv"><span>영기 진척도</span><strong class="accent-jade">${this._escape(qiInfo.detailText)} (${qiInfo.pct}%)${qiInfo.ready ? '<span class="qi-ready-tag">충만</span>' : ''}</strong></div>
            <div class="info-kv"><span>나이 / 수명</span><strong>${ch.ageYears}세 / ${ch.lifespan}세 (잔여 ${ch.getRemainingLifespan()}년 · ${ch.getRemainingLifespanDays().toLocaleString()}일)</strong></div>
            <div class="info-kv"><span>기혈 / 진기 / 체력</span><strong>${ch.hp}/${ch.maxHp} · ${ch.mp}/${ch.maxMp} · ${ch.sp}/${ch.maxSp}</strong></div>
            <div class="info-kv"><span>보유 영석</span><strong class="accent-gold">${ch.spiritStones.toLocaleString()} 영석</strong></div>
            <div class="info-kv"><span>좌선 종합 효율</span><strong class="accent-jade">×${medEff.totalMultiplier.toFixed(2)}</strong></div>
          </div>
          <p class="destiny-desc">${this._escape(realmInfo.realm ? realmInfo.realm.description : '')}</p>
        </div>

        <div class="destiny-card" style="border-left-color: ${rootInfo.element ? rootInfo.element.color : '#5fd3bc'}">
          <div class="destiny-card-head">
            <span class="destiny-label">영근 (靈根)</span>
            <span class="grade-pill" style="color: ${rootInfo.grade ? rootInfo.grade.color : '#fff'}">
              ${this._escape(rootInfo.grade ? `${rootInfo.grade.name} (${rootInfo.grade.hanja})` : '')}
            </span>
          </div>
          <div class="destiny-main-row">
            <strong class="destiny-name" style="color: ${rootInfo.element ? rootInfo.element.color : '#fff'}">
              ${this._escape(rootInfo.element ? rootInfo.element.name : '')}
            </strong>
            <span class="destiny-hanja">${this._escape(rootInfo.element ? rootInfo.element.hanja : '')}</span>
          </div>
          <p class="destiny-desc">${this._escape(rootInfo.element ? rootInfo.element.description : '')}</p>
        </div>

        <div class="destiny-card" style="border-left-color: ${talent ? talent.color : '#d4a853'}">
          <div class="destiny-card-head">
            <span class="destiny-label">천부 (天賦)</span>
            <span class="destiny-hanja">${this._escape(talent ? talent.hanja : '')}</span>
          </div>
          <div class="destiny-main-row">
            <strong class="destiny-name" style="color: ${talent ? talent.color : '#fff'}">${this._escape(talent ? talent.name : '')}</strong>
          </div>
          <p class="destiny-desc">${this._escape(talent ? talent.description : '')}</p>
          <div class="effect-highlight">${this._escape(talent ? talent.effectsText : '')}</div>
        </div>

        <!-- 보유 심법 & 무공 숙련도 -->
        <div class="info-box">
          <span class="section-label">보유 심법 (장착 심법만 수련 효과 적용)</span>
          <div class="tech-list">${internalsHtml}</div>
          <span class="section-label" style="margin-top:6px;">보유 무공 (장착 무공만 연마 효과 적용)</span>
          <div class="tech-list">${martialsHtml}</div>
        </div>

        <div class="info-box">
          <span class="section-label">8대 핵심 능력치</span>
          <div class="stats-grid">${this._buildStatsGridHtml(ch.stats, maxStatScale)}</div>
        </div>

        <div class="info-box">
          <span class="section-label">보유 탐험 전리품 (${ch.items.length}종)</span>
          ${
            ch.items.length
              ? `<div class="loot-chip-list">${ch.items
                  .map((it) => `<span class="loot-chip">${this._escape(it.name)} ×${it.qty}</span>`)
                  .join('')}</div>`
              : '<p class="destiny-desc">아직 획득한 영초나 보물이 없습니다. 탐험 탭에서 지역을 탐색해 보세요.</p>'
          }
        </div>

        <div class="info-box">
          <span class="section-label">저장 및 데이터 관리 (v0.2.0)</span>
          <div class="action-btn-row">
            <button id="btn-panel-save" class="btn-jade btn-sm" type="button">수동 저장</button>
            <button id="btn-export-save" class="btn-ink btn-sm" type="button">백업 내보내기 (JSON)</button>
            <button id="btn-import-save" class="btn-ink btn-sm" type="button">백업 복구</button>
            <button id="btn-new-life" class="btn-danger btn-sm" type="button">귀은 후 새 수행</button>
          </div>
        </div>
      `;

      // Bind equip buttons
      this.el.panelContent.querySelectorAll('.btn-equip-internal').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.id;
          if (this.gm.equipInternal(id)) {
            const def = this.gm.dataLoader.getInternalTechnique(id);
            this.showToast(`[${def ? def.name : id}] 심법을 장착했습니다.`);
          }
        });
      });

      this.el.panelContent.querySelectorAll('.btn-equip-martial').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.id;
          if (this.gm.equipMartial(id)) {
            const def = this.gm.dataLoader.getMartialTechnique(id);
            this.showToast(`[${def ? def.name : id}] 무공을 장착했습니다.`);
          }
        });
      });

      const saveBtn = document.getElementById('btn-panel-save');
      const exportBtn = document.getElementById('btn-export-save');
      const importBtn = document.getElementById('btn-import-save');
      const newLifeBtn = document.getElementById('btn-new-life');

      if (saveBtn) {
        saveBtn.addEventListener('click', () => {
          const res = this.gm.saveCurrentGame();
          this.showToast(res.ok ? '현재 수련 상태가 저장되었습니다 (v0.2.0).' : res.error);
        });
      }

      if (exportBtn) {
        exportBtn.addEventListener('click', () => {
          const json = this.gm.exportSaveJson();
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `seondorok_v02_backup_${ch.name}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          this.showToast('v0.2 백업 JSON 파일을 내려받았습니다.');
        });
      }

      if (importBtn) {
        importBtn.addEventListener('click', () => {
          this.el.inputImportFile.click();
        });
      }

      if (newLifeBtn) {
        newLifeBtn.addEventListener('click', () => {
          const ok = global.confirm(
            `${ch.name} 도우의 현재 수행을 인생 기록에 남기고 새로운 수행자로 시작하시겠습니까?`
          );
          if (!ok) return;
          this.gm.archiveAndStartNew();
          this.showToast('이전 생의 기록이 선도록에 보존되었습니다.');
        });
      }
    }

    _getArchiveEntryKey(entry, idx) {
      return entry && entry.id ? entry.id : `legacy_${idx}_${entry.name || ''}_${entry.finalDate || ''}`;
    }

    _renderRecordsTab(ch) {
      const archives = this.gm.getLifeRecords();
      const filteredRecords =
        this.recordFilter === 'milestone'
          ? ch.records.filter((r) => r.type === 'milestone')
          : ch.records;

      const currentLogsHtml = filteredRecords.length
        ? filteredRecords
            .map((r) => {
              const isMilestone = r.type === 'milestone';
              return `
              <article class="record-entry ${isMilestone ? 'milestone' : ''}">
                <div class="record-entry-head">
                  <span class="record-date">${this._escape(r.date)}</span>
                  <span class="record-badge ${isMilestone ? 'badge-milestone' : ''}">${isMilestone ? '주요' : '수련'}</span>
                </div>
                <div class="record-body">${this._escape(r.text)}</div>
              </article>
            `;
            })
            .join('')
        : '<p class="destiny-desc">표시할 기록이 없습니다.</p>';

      let selectedArchive = null;

      const archiveHtml = archives.length
        ? archives
            .map((a, idx) => {
              const key = this._getArchiveEntryKey(a, idx);
              const isSelected = this.selectedArchiveKey === key;
              if (isSelected) selectedArchive = a;
              const fullCount = Array.isArray(a.records) ? a.records.length : 0;
              const hlCount = Array.isArray(a.highlights) ? a.highlights.length : 0;
              const btnText = isSelected
                ? '닫기'
                : fullCount > 0
                ? `전체 기록 (${fullCount}건)`
                : `주요 요약 (${hlCount}건)`;

              return `
              <article class="record-entry archive-item ${isSelected ? 'selected' : ''}">
                <div class="record-entry-head">
                  <span class="record-date">${this._escape(a.finalDate || '')}</span>
                  <span class="record-badge">${this._escape(a.status || '기록')}</span>
                </div>
                <div class="record-body">
                  <strong>${this._escape(a.name)}</strong> — <span class="accent-gold">${this._escape(a.realmLabel)}</span> (${a.ageYears}/${a.lifespan}세)
                </div>
                <div class="archive-item-footer">
                  <span class="record-submeta">${this._escape(a.rootLabel)} · ${this._escape(a.talentName)}${
                    typeof a.breakthroughCount === 'number' ? ` · 돌파 ${a.breakthroughCount}회` : ''
                  }</span>
                  <button class="btn-ink btn-xs btn-view-archive" data-archive-key="${this._escape(key)}" type="button">${this._escape(btnText)}</button>
                </div>
              </article>
            `;
            })
            .join('')
        : '<p class="destiny-desc">보존된 이전 생의 기록이 아직 없습니다.</p>';

      let selectedArchiveDetailHtml = '';
      if (selectedArchive) {
        const hasFull = Array.isArray(selectedArchive.records) && selectedArchive.records.length > 0;
        const highlights = Array.isArray(selectedArchive.highlights) ? selectedArchive.highlights : [];
        const fullList = hasFull ? selectedArchive.records : highlights;
        const activeList = this.archiveViewMode === 'highlights' ? highlights : fullList;

        const detailEntriesHtml = activeList.length
          ? activeList
              .map((r) => {
                const isMilestone = r.type === 'milestone' || this.archiveViewMode === 'highlights';
                return `
                  <article class="record-entry ${isMilestone ? 'milestone' : ''}">
                    <div class="record-entry-head">
                      <span class="record-date">${this._escape(r.date)}</span>
                      <span class="record-badge ${isMilestone ? 'badge-milestone' : ''}">${isMilestone ? '주요' : '수련'}</span>
                    </div>
                    <div class="record-body">${this._escape(r.text)}</div>
                  </article>
                `;
              })
              .join('')
          : '<p class="destiny-desc">보존된 세부 기록이 없습니다.</p>';

        selectedArchiveDetailHtml = `
          <div class="info-box archive-detail-box">
            <div class="record-header-row">
              <span class="section-label">${this._escape(selectedArchive.name)} · 생애 기록 열람</span>
              <div class="record-filter-group">
                <button class="record-filter-btn archive-mode-btn ${this.archiveViewMode === 'all' ? 'active' : ''}" data-archive-mode="all" type="button">
                  전체 (${fullList.length}건)
                </button>
                <button class="record-filter-btn archive-mode-btn ${this.archiveViewMode === 'highlights' ? 'active' : ''}" data-archive-mode="highlights" type="button">
                  주요 요약 (${highlights.length}건)
                </button>
              </div>
            </div>
            ${
              !hasFull
                ? '<div class="panel-subtitle">구버전 아카이브 항목으로 주요 행적 요약만 보관되어 있습니다.</div>'
                : ''
            }
            <div id="archive-detail-scroll" class="record-scroll-area archive-detail-scroll">
              <div class="record-list">${detailEntriesHtml}</div>
            </div>
          </div>
        `;
      }

      this.el.panelContent.innerHTML = `
        <div class="panel-header">
          <h2 class="panel-title">인생 기록 (仙道錄)</h2>
          <span class="panel-subtitle">현생 ${ch.records.length}건 · 역대 ${archives.length}명</span>
        </div>

        <div class="info-box gold-frame">
          <div class="record-header-row">
            <span class="section-label">현생 일지 — ${this._escape(ch.name)} (${filteredRecords.length}건)</span>
            <div class="record-filter-group" role="group" aria-label="기록 필터">
              <button class="record-filter-btn ${this.recordFilter === 'all' ? 'active' : ''}" data-filter="all" type="button">전체</button>
              <button class="record-filter-btn ${this.recordFilter === 'milestone' ? 'active' : ''}" data-filter="milestone" type="button">주요만</button>
            </div>
          </div>
          <div id="current-records-scroll" class="record-scroll-area">
            <div class="record-list">${currentLogsHtml}</div>
          </div>
        </div>

        <div class="info-box">
          <div class="record-header-row">
            <span class="section-label">역대 수행자 기록 (${archives.length}명)</span>
          </div>
          <div id="archive-records-scroll" class="record-scroll-area archive-scroll">
            <div class="record-list">${archiveHtml}</div>
          </div>
        </div>

        ${selectedArchiveDetailHtml}
      `;

      this.el.panelContent.querySelectorAll('.record-filter-btn[data-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.recordFilter = btn.dataset.filter === 'milestone' ? 'milestone' : 'all';
          this._renderRecordsTab(ch);
        });
      });

      this.el.panelContent.querySelectorAll('.btn-view-archive').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.archiveKey;
          if (this.selectedArchiveKey === key) {
            this.selectedArchiveKey = null;
          } else {
            this.selectedArchiveKey = key;
            this.archiveViewMode = 'all';
          }
          this._renderRecordsTab(ch);
        });
      });

      this.el.panelContent.querySelectorAll('.archive-mode-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.archiveViewMode = btn.dataset.archiveMode === 'highlights' ? 'highlights' : 'all';
          this._renderRecordsTab(ch);
        });
      });
    }

    // ---------- Exploration Tab (v0.3: Hybrid Map + Field View) ----------

    _renderExplorationTab(ch) {
      const exp = this.gm.exploration;
      if (exp.viewMode === 'field' && exp.getCurrentZone()) {
        this._renderExplorationFieldView(ch);
      } else {
        this._renderExplorationMapView(ch);
      }
    }

    _renderExplorationMapView(ch) {
      const exp = this.gm.exploration;
      const regions = this.gm.dataLoader.getExplorationRegions();
      const selectedRegion = exp.getCurrentRegion() || regions[0];
      const incapacitated = ch.isIncapacitated();

      const regionBtnsHtml = regions
        .map((reg) => {
          const check = exp.checkRegionUnlock(ch, reg);
          const isActive = selectedRegion && reg.id === selectedRegion.id;
          return `
            <button
              class="region-tab-btn ${isActive ? 'active' : ''} ${check.unlocked ? '' : 'locked'}"
              data-region-id="${this._escape(reg.id)}"
              type="button"
            >
              <span class="act-hanja">${this._escape(reg.hanja)}</span>
              <span>${this._escape(reg.name)}${check.unlocked ? '' : ' 🔒'}</span>
            </button>
          `;
        })
        .join('');

      const regCheck = selectedRegion ? exp.checkRegionUnlock(ch, selectedRegion) : { unlocked: false, reasons: [] };
      const typeNames = { herb: '영초', chest: '보물', ruin: '유적', monster: '요수' };

      const zonesHtml =
        selectedRegion && Array.isArray(selectedRegion.zones)
          ? selectedRegion.zones
              .map((zone) => {
                const check = exp.checkZoneUnlock(ch, zone, selectedRegion);
                const visited = exp.visitedZones.includes(zone.id);
                const isLastSavedZone = exp.currentZoneId === zone.id;
                const objTypes = Array.from(
                  new Set((zone.objects || []).map((o) => typeNames[o.type] || o.type))
                ).join(' · ');

                const enterBtnLabel = isLastSavedZone
                  ? `이어서 탐험 (위치 ${Math.round(exp.player.worldX)})`
                  : '탐험 현장 진입';

                return `
                  <div class="zone-card ${check.unlocked ? '' : 'locked'}">
                    <div class="zone-card-head">
                      <div>
                        <strong class="zone-name">${this._escape(zone.name)}</strong>
                        <span class="destiny-hanja">${this._escape(zone.hanja || '')}</span>
                      </div>
                      <span class="tech-stage-pill">${visited ? '방문 완료' : '미방문'} · 영기 ×${(zone.qiDensity || 1).toFixed(1)}</span>
                    </div>
                    <p class="destiny-desc">${this._escape(zone.description || '')}</p>
                    <div class="panel-subtitle">발견 요소: ${this._escape(objTypes || '없음')}</div>
                    ${
                      !check.unlocked
                        ? `<div class="zone-lock-reason">잠금 사유: ${this._escape(check.reasons.join(' / '))}</div>`
                        : ''
                    }
                    <button
                      class="btn-jade btn-sm btn-enter-zone"
                      data-zone-id="${this._escape(zone.id)}"
                      type="button"
                      ${check.unlocked && ch.isAlive && !incapacitated ? '' : 'disabled'}
                    >${this._escape(check.unlocked ? enterBtnLabel : '입장 불가')}</button>
                  </div>
                `;
              })
              .join('')
          : '';

      const incapNoticeHtml = incapacitated
        ? `
          <div class="plan-notice danger">
            <strong>중상 · 탐험 불능 (기혈 고갈):</strong> 현재 HP가 0이어서 탐험 현장에 진입할 수 없습니다. 수련처에서 조식 휴양으로 기혈을 회복하세요.
            <div style="margin-top:6px;">
              <button id="btn-go-sanctuary-rest" class="btn-gold btn-xs" type="button">수련처로 이동해 휴양</button>
            </div>
          </div>
        `
        : '';

      this.el.panelContent.innerHTML = `
        <div class="panel-header">
          <h2 class="panel-title">탐험 지도 (探險地圖)</h2>
          <span class="panel-subtitle">누적 상호작용 ${exp.totalInteractions}회</span>
        </div>

        ${incapNoticeHtml}

        <div class="info-box gold-frame">
          <span class="section-label">탐험 지역 선택 (3대 지역)</span>
          <div class="region-selector">${regionBtnsHtml}</div>
          ${
            selectedRegion
              ? `
                <p class="destiny-desc">${this._escape(selectedRegion.description)}</p>
                ${
                  !regCheck.unlocked
                    ? `<div class="zone-lock-reason">지역 진입 조건: ${this._escape(regCheck.reasons.join(' / '))}</div>`
                    : ''
                }
              `
              : ''
          }
        </div>

        <div class="info-box">
          <span class="section-label">${this._escape(selectedRegion ? `${selectedRegion.name} 세부 장소` : '세부 장소')}</span>
          <div class="zone-list">${zonesHtml}</div>
        </div>
      `;

      this.el.panelContent.querySelectorAll('.region-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.gm.selectExplorationRegion(btn.dataset.regionId);
        });
      });

      this.el.panelContent.querySelectorAll('.btn-enter-zone').forEach((btn) => {
        btn.addEventListener('click', () => {
          const res = this.gm.enterExplorationZone(btn.dataset.zoneId);
          if (!res.ok) {
            this.showToast(res.error);
          } else {
            this.showToast(`[${res.region.name} · ${res.zone.name}]에 진입했습니다. 방향키 또는 A/D로 이동하세요.`);
          }
        });
      });

      const restLinkBtn = document.getElementById('btn-go-sanctuary-rest');
      if (restLinkBtn) {
        restLinkBtn.addEventListener('click', () => {
          this.gm.returnToSanctuary();
        });
      }
    }

    _renderExplorationFieldView(ch) {
      const exp = this.gm.exploration;
      const region = exp.getCurrentRegion();
      const zone = exp.getCurrentZone();
      if (!zone) {
        this._renderExplorationMapView(ch);
        return;
      }

      const bounds = zone.bounds || { minX: 56, maxX: (zone.zoneWidth || 540) - 56 };
      const span = Math.max(1, bounds.maxX - bounds.minX);
      const toPct = (x) => Math.max(4, Math.min(96, 4 + ((x - bounds.minX) / span) * 92));
      const playerPct = toPct(exp.player.worldX);
      const currentDay = this.gm.time.totalDays;

      const objMarkersHtml = (zone.objects || [])
        .map((obj) => {
          const st = exp.getObjectStatus(obj, currentDay);
          return `<span class="explore-minimap-obj obj-${obj.type} ${st.available ? '' : 'obj-done'}" style="left:${toPct(obj.x).toFixed(1)}%" title="${this._escape(obj.name)}"></span>`;
        })
        .join('');

      const objListHtml = (zone.objects || [])
        .map((obj) => {
          const st = exp.getObjectStatus(obj, currentDay);
          const isNear = exp.nearbyObjectId === obj.id;
          return `
            <div class="explore-obj-row ${isNear ? 'nearby' : ''}" data-obj-row-id="${this._escape(obj.id)}">
              <span><strong>${this._escape(obj.name)}</strong> <small class="destiny-hanja">(위치 ${obj.x})</small></span>
              <span class="${st.available ? 'accent-jade' : 'panel-subtitle'}">${this._escape(st.statusText)}</span>
            </div>
          `;
        })
        .join('');

      const lastSum = exp.lastInteractionSummary;
      const lastSummaryHtml = lastSum
        ? `
          <div class="action-result-box ${lastSum.tone || ''}">
            <span class="record-date">${this._escape(lastSum.date)} · ${this._escape(lastSum.title)}</span>
            <div>${this._escape(lastSum.detail)}</div>
          </div>
        `
        : '';

      this.el.panelContent.innerHTML = `
        <div class="panel-header">
          <div>
            <h2 class="panel-title">${this._escape(zone.name)}</h2>
            <span class="panel-subtitle">${this._escape(region ? region.name : '')} · 이동 시 시간 소모 0일</span>
          </div>
          <div class="action-btn-row">
            <button id="btn-back-map" class="btn-ink btn-xs" type="button">지도</button>
            <button id="btn-back-sanctuary" class="btn-ink btn-xs" type="button">수련처</button>
          </div>
        </div>

        ${lastSummaryHtml}

        <div class="info-box gold-frame">
          <div class="box-title-row">
            <span class="section-label">구역 위치 (←/→ 또는 A/D 이동 · E 상호작용)</span>
            <span id="explore-pos-label" class="hud-value" style="font-size:11px;">X: ${Math.round(exp.player.worldX)}</span>
          </div>
          <div class="explore-minimap" aria-label="탐험 구역 미니맵">
            <div class="explore-minimap-track"></div>
            ${objMarkersHtml}
            <span id="explore-pos-dot" class="explore-minimap-player" style="left:${playerPct.toFixed(1)}%"></span>
          </div>
        </div>

        <div id="explore-nearby-slot" class="info-box">
          ${this._buildNearbyCardHtml(ch)}
        </div>

        <div class="info-box">
          <span class="section-label">구역 내 오브젝트 현황</span>
          <div class="explore-obj-list">${objListHtml}</div>
        </div>
      `;

      const backMapBtn = document.getElementById('btn-back-map');
      if (backMapBtn) {
        backMapBtn.addEventListener('click', () => {
          this.gm.returnToExplorationMap();
        });
      }

      const backSancBtn = document.getElementById('btn-back-sanctuary');
      if (backSancBtn) {
        backSancBtn.addEventListener('click', () => {
          this.gm.returnToSanctuary();
        });
      }

      this._bindNearbyInteractButton();
      this._syncExploreInteractBar();
    }

    _buildNearbyCardHtml(ch) {
      const exp = this.gm.exploration;
      const obj = exp.getNearbyObject();
      if (!obj) {
        return `
          <span class="section-label">근접 오브젝트</span>
          <p class="destiny-desc">좌우로 이동해 영초, 보물상자, 유적, 요수 근처에 다가가면 상호작용할 수 있습니다.</p>
        `;
      }

      const st = exp.getObjectStatus(obj, this.gm.time.totalDays);
      const typeLabels = { herb: '영초', chest: '보물상자', ruin: '유적', monster: '요수' };
      const costStr = `${obj.timeCostDays || 0}일 소요 · SP -${obj.spCost || 0}`;

      return `
        <div class="box-title-row">
          <span class="section-label">근접 오브젝트 · ${typeLabels[obj.type] || obj.type}</span>
          <span class="${st.available ? 'accent-jade' : 'panel-subtitle'}" style="font-size:11px;font-weight:700;">${this._escape(st.statusText)}</span>
        </div>
        <strong class="zone-name">${this._escape(obj.name)}</strong>
        <p class="destiny-desc">${this._escape(obj.description || '')}</p>
        <div class="panel-subtitle">예상 소모: ${this._escape(costStr)}</div>
        <button
          id="btn-panel-interact"
          class="btn-gold btn-sm"
          data-obj-id="${this._escape(obj.id)}"
          type="button"
          ${st.available && ch.isAlive && !ch.isIncapacitated() ? '' : 'disabled'}
        >${st.available ? `${this._escape(obj.name)} 상호작용 (E)` : this._escape(st.statusText)}</button>
      `;
    }

    _bindNearbyInteractButton() {
      const btn = document.getElementById('btn-panel-interact');
      if (btn) {
        btn.addEventListener('click', () => {
          this._triggerExplorationInteract(btn.dataset.objId);
        });
      }
    }

    _syncExplorePositionIndicators() {
      const exp = this.gm.exploration;
      const zone = exp.getCurrentZone();
      if (!zone) return;
      const bounds = zone.bounds || { minX: 56, maxX: (zone.zoneWidth || 540) - 56 };
      const span = Math.max(1, bounds.maxX - bounds.minX);
      const pct = Math.max(4, Math.min(96, 4 + ((exp.player.worldX - bounds.minX) / span) * 92));

      const dot = document.getElementById('explore-pos-dot');
      if (dot) dot.style.left = `${pct.toFixed(1)}%`;

      const label = document.getElementById('explore-pos-label');
      if (label) label.textContent = `X: ${Math.round(exp.player.worldX)}`;
    }

    _syncExploreInteractBar() {
      const btn = this.el.btnExploreInteract;
      if (!btn) return;
      const ch = this.gm.character;
      const exp = this.gm.exploration;
      const obj = exp.getNearbyObject();
      if (!obj || !ch || !ch.isAlive || ch.isIncapacitated()) {
        btn.disabled = true;
        btn.textContent = '상호작용 (E)';
        return;
      }
      const st = exp.getObjectStatus(obj, this.gm.time.totalDays);
      btn.disabled = !st.available;
      btn.textContent = st.available ? `조사: ${obj.name} (E)` : st.statusText;
    }

    _updateExploreNearbyUI() {
      const ch = this.gm.character;
      if (!ch || this.gm.activeTab !== 'exploration' || this.gm.exploration.viewMode !== 'field') return;

      const slot = document.getElementById('explore-nearby-slot');
      if (slot) {
        slot.innerHTML = this._buildNearbyCardHtml(ch);
        this._bindNearbyInteractButton();
      }

      const nearbyId = this.gm.exploration.nearbyObjectId;
      this.el.panelContent.querySelectorAll('.explore-obj-row').forEach((row) => {
        row.classList.toggle('nearby', row.dataset.objRowId === nearbyId);
      });

      this._syncExploreInteractBar();
    }

    _renderPlannedTab(hanja, title, description, badge) {
      this.el.panelContent.innerHTML = `
        <div class="panel-header">
          <h2 class="panel-title">${this._escape(title)}</h2>
        </div>
        <div class="locked-card">
          <div class="locked-seal">${this._escape(hanja)}</div>
          <h3 class="locked-title">${this._escape(title)}</h3>
          <p class="locked-desc">${this._escape(description)}</p>
          <span class="roadmap-tag">${this._escape(badge)}</span>
        </div>
      `;
    }

    _buildStatsGridHtml(stats, maxScale) {
      return IC.Character.STAT_KEYS.map((key) => {
        const meta = IC.Character.STAT_META[key];
        const value = stats[key] || 0;
        const pct = Math.min(100, Math.round((value / maxScale) * 100));
        return `
          <div class="stat-item" title="${this._escape(meta.desc)}">
            <div class="stat-item-top">
              <span class="stat-item-name">${meta.name} <small class="destiny-hanja">${meta.hanja}</small></span>
              <span class="stat-item-val">${value}</span>
            </div>
            <div class="stat-bar-track">
              <div class="stat-bar-fill" style="width: ${pct}%"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    showToast(message) {
      const node = document.createElement('div');
      node.className = 'toast';
      node.textContent = message;
      this.el.toastContainer.appendChild(node);
      global.setTimeout(() => {
        node.remove();
      }, 3000);
    }

    _escape(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
  }

  IC.UIManager = UIManager;
})(window);
