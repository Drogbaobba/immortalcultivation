/**
 * UIManager: pure presentation & DOM interaction layer.
 * Subscribes to GameManager events and translates user actions into GameManager calls.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  const PERIOD_OPTIONS = [
    { days: 1, label: '1일' },
    { days: 10, label: '10일' },
    { days: 30, label: '1개월' },
    { days: 180, label: '6개월' },
    { days: 360, label: '1년' }
  ];

  class UIManager {
    constructor(gameManager, pixelRenderer) {
      this.gm = gameManager;
      this.renderer = pixelRenderer;
      this.recordFilter = 'all'; // 'all' | 'milestone'
      this._lastRenderedTab = null;
      this.el = this._cacheElements();
      this._bindStaticEvents();
      this._bindGameEvents();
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
        } else {
          this.showToast('이전 수련 기록을 불러왔습니다.');
        }
      });

      this.el.btnBackTitle.addEventListener('click', () => {
        this.gm.phase = 'title';
        this._renderPhase('title');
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
          this.showToast('현재 수련 상태가 저장되었습니다.');
        } else {
          this.showToast(res.error || '저장에 실패했습니다.');
        }
      });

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
        this.el.btnContinue.classList.remove('hidden');
        this.el.titleSaveInfo.classList.remove('hidden');
        this.el.titleSaveInfo.textContent = `최근 저장: ${ch.name} (${realmName}, ${ch.ageYears}세)`;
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

      // Top HUD
      this.el.hudName.textContent = ch.name;
      this.el.hudRealm.textContent = realmInfo.label;
      this.el.hudAgeLife.textContent = `${ch.ageYears} / ${ch.lifespan}세`;
      this.el.hudStones.textContent = `${ch.spiritStones.toLocaleString()}`;
      this.el.hudDate.textContent = date.formatted;

      // Auto time controls
      this.el.btnToggleAuto.textContent = isAuto ? '⏸ 정지' : '▶ 자동';
      this.el.btnToggleAuto.classList.toggle('btn-auto-active', isAuto);
      this.el.btnToggleAuto.disabled = !ch.isAlive;
      this.el.btnTimeSpeed.textContent = `${speed}배속`;
      this.el.btnTimeSpeed.disabled = !ch.isAlive;
      this.el.sceneAutoPill.classList.toggle('hidden', !isAuto);
      if (isAuto) {
        this.el.sceneAutoPill.textContent = this.gm.autoMeditate
          ? `자동 좌선 중 (${speed}일/초)`
          : `시간 진행 중 (${speed}일/초)`;
      }

      // Scene overlay
      this.el.sceneLocation.textContent = ch.location;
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

      this.el.deathSummaryBody.innerHTML = `
        <div class="info-kv-list">
          <div class="info-kv"><span>최종 경지</span><strong class="accent-gold">${this._escape(summary.realmLabel)}</strong></div>
          <div class="info-kv"><span>영근 / 천부</span><strong>${this._escape(summary.rootLabel)} · ${this._escape(summary.talentName)}</strong></div>
          <div class="info-kv"><span>수명</span><strong>${summary.ageYears}세 / ${summary.lifespan}세</strong></div>
          <div class="info-kv"><span>누적 좌선 / 육체 단련</span><strong>${summary.totalMeditationDays}일 / ${summary.totalBodyDays}일</strong></div>
          <div class="info-kv"><span>경지 돌파 횟수</span><strong class="accent-jade">${summary.breakthroughCount}회 (대경지 ${summary.realmBreakthroughCount}회)</strong></div>
          <div class="info-kv"><span>마지막 선력</span><strong>${this._escape(summary.finalDate)}</strong></div>
        </div>
        <span class="section-label" style="margin-top:4px;">생전 주요 행적</span>
        <div class="record-list">${highlightsHtml}</div>
      `;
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
      const prevCurrentScroll = prevCurrentRecEl ? prevCurrentRecEl.scrollTop : 0;
      const prevArchiveScroll = prevArchiveRecEl ? prevArchiveRecEl.scrollTop : 0;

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
            '일반 공격, 무공, 술법, 방어, 회피, 영약 사용, 도주 및 지능형 요수 AI와 영구 사망 시스템이 이후 버전에 추가됩니다.',
            '향후 버전 (v0.2+) 구현 예정'
          );
          break;
        case 'exploration':
          this._renderPlannedTab(
            '探',
            '탐험 (비경 탐색 · 기연)',
            '선산, 고대 유적, 요수 서식지를 탐험하며 영약과 법보, 뜻밖의 기연을 만나는 시스템이 이후 버전에 추가됩니다.',
            '향후 버전 (v0.2+) 구현 예정'
          );
          break;
        case 'inventory':
          this._renderPlannedTab(
            '囊',
            '소지품 (영약 · 법보 · 비급)',
            '건곤낭에 보관된 영약, 법보, 심법·무공 비급 및 연단 재료를 관리하는 시스템이 이후 버전에 추가됩니다.',
            '향후 버전 (v0.2+) 구현 예정'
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
        if (nextCurrentRecEl) nextCurrentRecEl.scrollTop = prevCurrentScroll;
        if (nextArchiveRecEl) nextArchiveRecEl.scrollTop = prevArchiveScroll;
      } else {
        this.el.panelContent.scrollTop = 0;
      }
    }

    _renderCultivationTab(ch) {
      const realmInfo = ch.getRealmInfo(this.gm.dataLoader);
      const bt = this.gm.breakthrough.getPreview(ch);
      const days = this.gm.selectedPeriodDays;
      const periodLabel = IC.GameManager.formatDays(days);

      const estQi = this.gm.meditation.estimateGain(ch, days);
      const dailyQi = Math.round(this.gm.meditation.getDailyQiRate(ch));
      const medEff = ch.getCultivationEfficiency(this.gm.dataLoader);

      const bodyProgress = this.gm.cultivation.getBodyProgressInfo(ch);
      const bodyEst = this.gm.cultivation.estimateBodyGain(ch, days);
      const strPct = Math.min(100, Math.floor((bodyProgress.strengthExp / bodyProgress.strengthNeed) * 100));
      const conPct = Math.min(100, Math.floor((bodyProgress.constitutionExp / bodyProgress.constitutionNeed) * 100));
      const qiInfo = this._getQiDisplay(ch, bt.requiredQi);
      const qiPct = bt.qiPercent;

      const bonusChips = [];
      if (bt.lifespanGain > 0) {
        bonusChips.push(`수명 +${bt.lifespanGain}년`);
      }
      if (bt.statBonuses) {
        Object.keys(bt.statBonuses).forEach((key) => {
          const val = bt.statBonuses[key];
          if (val > 0 && IC.Character.STAT_META[key]) {
            bonusChips.push(`${IC.Character.STAT_META[key].name} +${val}`);
          }
        });
      }

      const periodBtnsHtml = PERIOD_OPTIONS.map(
        (opt) => `
          <button
            class="period-btn ${opt.days === days ? 'active' : ''}"
            data-days="${opt.days}"
            type="button"
          >${opt.label}</button>
        `
      ).join('');

      const btBtnLabel = bt.isAtMaxRealmCap
        ? '도겁기 9성 극한 도달'
        : bt.isMajorRealm
        ? `대경지 돌파 (${bt.nextLabel})`
        : `성급 승급 (${bt.nextLabel})`;

      const lastSummary = this.gm.lastActionSummary;
      const lastSummaryHtml = lastSummary
        ? `
          <div class="action-result-box ${lastSummary.tone || ''}">
            <span class="record-date">${this._escape(lastSummary.date)} · ${this._escape(lastSummary.title)}</span>
            <div>${this._escape(lastSummary.detail)}</div>
          </div>
        `
        : '';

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

        <!-- 기간 선택 바 -->
        <div class="info-box">
          <div class="box-title-row">
            <span class="section-label">수련 기간 선택</span>
            <span class="panel-subtitle">선택: ${this._escape(periodLabel)}</span>
          </div>
          <div class="period-selector">${periodBtnsHtml}</div>
        </div>

        <!-- 좌선 수련 (영기 축적) -->
        <div class="info-box">
          <div class="box-title-row">
            <span class="section-label">좌선 수련 (영기 축적)</span>
            <span class="accent-jade" style="font-size:12px;font-weight:700;">효율 ×${medEff.toFixed(2)}</span>
          </div>
          <div class="info-kv-list">
            <div class="info-kv"><span>일일 영기 흡수</span><strong>+${dailyQi.toLocaleString()} / 일</strong></div>
            <div class="info-kv"><span>${this._escape(periodLabel)} 예상 획득</span><strong class="accent-jade">+${estQi.toLocaleString()} 영기</strong></div>
          </div>
          <button id="btn-meditate" class="btn-jade cult-action-btn" type="button" ${ch.isAlive ? '' : 'disabled'}>
            좌선 수련 진행 (${this._escape(periodLabel)})
          </button>
          <label class="toggle-row">
            <input id="chk-auto-meditate" type="checkbox" ${this.gm.autoMeditate ? 'checked' : ''} />
            <span>상단 자동 시간 진행 시 좌선 수련 유지</span>
          </label>
        </div>

        <!-- 육체 단련 -->
        <div class="info-box">
          <div class="box-title-row">
            <span class="section-label">육체 단련 (근력 · 체질)</span>
            <span class="accent-gold" style="font-size:12px;font-weight:700;">효율 ×${bodyProgress.efficiency.toFixed(2)}</span>
          </div>
          <div class="exp-row">
            <div class="exp-row-head">
              <span>근력 숙련 (현재 ${ch.stats.strength})</span>
              <strong>${bodyProgress.strengthExp} / ${bodyProgress.strengthNeed}</strong>
            </div>
            <div class="vital-track">
              <div class="vital-fill fill-sp" style="width: ${strPct}%"></div>
            </div>
          </div>
          <div class="exp-row">
            <div class="exp-row-head">
              <span>체질 숙련 (현재 ${ch.stats.constitution})</span>
              <strong>${bodyProgress.constitutionExp} / ${bodyProgress.constitutionNeed}</strong>
            </div>
            <div class="vital-track">
              <div class="vital-fill fill-hp" style="width: ${conPct}%"></div>
            </div>
          </div>
          <div class="info-kv-list">
            <div class="info-kv"><span>${this._escape(periodLabel)} 단련 예상 / 소모</span><strong>숙련 +${bodyEst.expTotal} · SP -${bodyEst.spCost}</strong></div>
          </div>
          <div class="cult-btn-pair">
            <button id="btn-body-train" class="btn-gold btn-md" type="button" ${ch.isAlive ? '' : 'disabled'}>
              육체 단련 (${this._escape(periodLabel)})
            </button>
            <button id="btn-rest" class="btn-ink btn-md" type="button" ${ch.isAlive ? '' : 'disabled'}>
              조식 휴양 (3일)
            </button>
          </div>
        </div>
      `;

      // Bind dynamic cultivation events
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
          if (!res.ok) {
            this.showToast(res.error);
          } else if (res.summaryText) {
            this.showToast(res.summaryText);
          }
        });
      }

      const medBtn = document.getElementById('btn-meditate');
      if (medBtn) {
        medBtn.addEventListener('click', () => {
          const res = this.gm.performMeditation();
          if (!res.ok) {
            this.showToast(res.error);
          } else if (res.summaryText) {
            this.showToast(res.summaryText);
          }
        });
      }

      const autoChk = document.getElementById('chk-auto-meditate');
      if (autoChk) {
        autoChk.addEventListener('change', () => {
          this.gm.setAutoMeditate(autoChk.checked);
        });
      }

      const bodyBtn = document.getElementById('btn-body-train');
      if (bodyBtn) {
        bodyBtn.addEventListener('click', () => {
          const res = this.gm.performBodyTraining();
          if (!res.ok) {
            this.showToast(res.error);
          } else if (res.summaryText) {
            this.showToast(res.summaryText);
          }
        });
      }

      const restBtn = document.getElementById('btn-rest');
      if (restBtn) {
        restBtn.addEventListener('click', () => {
          const res = this.gm.performRest(3);
          if (!res.ok) {
            this.showToast(res.error);
          } else if (res.summaryText) {
            this.showToast(res.summaryText);
          }
        });
      }
    }

    _renderCharacterTab(ch) {
      const realmInfo = ch.getRealmInfo(this.gm.dataLoader);
      const rootInfo = ch.getRootInfo(this.gm.dataLoader);
      const talent = ch.getTalentInfo(this.gm.dataLoader);
      const reqQi = ch.getRequiredQi(this.gm.dataLoader);
      const qiInfo = this._getQiDisplay(ch, reqQi);
      const eff = ch.getCultivationEfficiency(this.gm.dataLoader);

      const maxStatScale = Math.max(25, ...Object.values(ch.stats));

      this.el.panelContent.innerHTML = `
        <div class="panel-header">
          <h2 class="panel-title">수행자 정보</h2>
          <span class="panel-subtitle">${this._escape(realmInfo.hanja)} · ${ch.realmStar}성</span>
        </div>

        <div class="info-box gold-frame">
          <span class="section-label">경지 및 선천 자질</span>
          <div class="info-kv-list">
            <div class="info-kv"><span>도호</span><strong>${this._escape(ch.name)}</strong></div>
            <div class="info-kv"><span>현재 경지</span><strong class="accent-gold">${this._escape(realmInfo.label)}</strong></div>
            <div class="info-kv"><span>영기 진척도</span><strong class="accent-jade">${this._escape(qiInfo.detailText)} (${qiInfo.pct}%)${qiInfo.ready ? '<span class="qi-ready-tag">충만</span>' : ''}</strong></div>
            <div class="info-kv"><span>나이 / 수명</span><strong>${ch.ageYears}세 / ${ch.lifespan}세 (잔여 ${ch.getRemainingLifespan()}년)</strong></div>
            <div class="info-kv"><span>보유 영석</span><strong class="accent-gold">${ch.spiritStones.toLocaleString()} 영석</strong></div>
            <div class="info-kv"><span>수련 효율 배율</span><strong class="accent-jade">×${eff.toFixed(2)}</strong></div>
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

        <div class="info-box">
          <span class="section-label">8대 핵심 능력치</span>
          <div class="stats-grid">${this._buildStatsGridHtml(ch.stats, maxStatScale)}</div>
        </div>

        <div class="info-box">
          <span class="section-label">저장 및 데이터 관리</span>
          <div class="action-btn-row">
            <button id="btn-panel-save" class="btn-jade btn-sm" type="button">수동 저장</button>
            <button id="btn-export-save" class="btn-ink btn-sm" type="button">백업 내보내기 (JSON)</button>
            <button id="btn-import-save" class="btn-ink btn-sm" type="button">백업 복구</button>
            <button id="btn-new-life" class="btn-danger btn-sm" type="button">귀은 후 새 수행</button>
          </div>
        </div>
      `;

      const saveBtn = document.getElementById('btn-panel-save');
      const exportBtn = document.getElementById('btn-export-save');
      const importBtn = document.getElementById('btn-import-save');
      const newLifeBtn = document.getElementById('btn-new-life');

      if (saveBtn) {
        saveBtn.addEventListener('click', () => {
          const res = this.gm.saveCurrentGame();
          this.showToast(res.ok ? '현재 수련 상태가 저장되었습니다.' : res.error);
        });
      }

      if (exportBtn) {
        exportBtn.addEventListener('click', () => {
          const json = this.gm.exportSaveJson();
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `seondorok_backup_${ch.name}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          this.showToast('백업 JSON 파일을 내려받았습니다.');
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

      const archiveHtml = archives.length
        ? archives
            .map(
              (a) => `
              <article class="record-entry">
                <div class="record-entry-head">
                  <span class="record-date">${this._escape(a.finalDate || '')}</span>
                  <span class="record-badge">${this._escape(a.status || '기록')}</span>
                </div>
                <div class="record-body">
                  <strong>${this._escape(a.name)}</strong> — <span class="accent-gold">${this._escape(a.realmLabel)}</span> (${a.ageYears}/${a.lifespan}세)
                </div>
                <div class="record-submeta">${this._escape(a.rootLabel)} · ${this._escape(a.talentName)}${
                  typeof a.breakthroughCount === 'number' ? ` · 돌파 ${a.breakthroughCount}회` : ''
                }</div>
              </article>
            `
            )
            .join('')
        : '<p class="destiny-desc">보존된 이전 생의 기록이 아직 없습니다.</p>';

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
      `;

      this.el.panelContent.querySelectorAll('.record-filter-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.recordFilter = btn.dataset.filter === 'milestone' ? 'milestone' : 'all';
          this._renderRecordsTab(ch);
        });
      });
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
      }, 2800);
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
