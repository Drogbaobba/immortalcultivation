/**
 * GameManager: central coordinator of game state, character lifecycle, time progression,
 * 4 cultivation activities, partial-period resource handling, mid-session lifespan death,
 * breakthroughs, animation state signals, and safe v0.2 persistence.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  class GameManager {
    constructor() {
      this.events = new IC.EventManager();
      this.dataLoader = new IC.DataLoader();
      this.time = new IC.TimeManager(this.events);
      this.save = new IC.SaveManager();
      this.generator = new IC.CharacterGenerator(this.dataLoader);

      this.lifeRecords = new IC.LifeRecordManager(this.save, this.dataLoader);
      this.meditation = new IC.MeditationManager(this.dataLoader);
      this.cultivation = new IC.CultivationManager(this.dataLoader, this.meditation);
      this.breakthrough = new IC.BreakthroughManager(this.dataLoader);
      this.exploration = new IC.ExplorationManager(this.dataLoader);

      this.character = null;
      this.candidate = null;
      this.phase = 'loading'; // 'loading' | 'title' | 'creating' | 'playing' | 'dead'
      this.activeTab = 'character';

      this.selectedActivity = 'meditate'; // 'meditate' | 'body_train' | 'martial_train' | 'comprehend'
      this.selectedPeriodDays = 10;
      this.autoMeditate = true;
      this.lastActionSummary = null;
      this.lastDeathSummary = null;
      this._autoSaveCounter = 0;

      this._bindTimeEvents();
    }

    _bindTimeEvents() {
      this.events.on('time:advanced', ({ days, date, source }) => {
        if (source !== 'auto') return;
        if (this.phase !== 'playing' || !this.character || !this.character.isAlive) {
          this.time.stopAuto();
          return;
        }

        const remainingDays = this.character.getRemainingLifespanDays();
        const effectiveDays = Math.min(days, remainingDays);
        const willDie = remainingDays <= days;

        if (effectiveDays > 0) {
          if (this.autoMeditate) {
            const eff = this.cultivation.calculateEfficiency(this.character, 'meditate');
            const medResult = this.meditation.meditate(this.character, effectiveDays, {
              isAuto: true,
              willDieDuringSession: willDie,
              efficiencyMultiplier: eff.totalMultiplier
            });
            if (!willDie && medResult.newlyReady) {
              this.lifeRecords.log(
                this.character,
                date.formatted,
                '단전의 영기가 충만해져 돌파의 기미가 열렸다.',
                'milestone',
                `qi_ready_${this.character.realmIndex}_${this.character.realmStar}`
              );
              this.events.emit('notification', {
                message: '영기가 충만하여 경지 돌파가 가능합니다!'
              });
            }
            if (!willDie && medResult.masteryResult && medResult.masteryResult.levelsGained > 0) {
              const stageName = medResult.masteryResult.newStage.name;
              const msg = `[${medResult.techniqueName}] 심법 숙련이 [${stageName}] 단계에 도달하였다!`;
              this.lifeRecords.log(
                this.character,
                date.formatted,
                msg,
                'milestone',
                `internal_stage_${this.character.techniques.activeInternalId}_${medResult.masteryResult.newStage.level}`
              );
              this.events.emit('notification', { message: msg });
            }
          } else if (!willDie) {
            this.character.restoreVitals({
              hp: Math.round(this.character.maxHp * 0.02 * effectiveDays),
              mp: Math.round(this.character.maxMp * 0.03 * effectiveDays),
              sp: Math.round(this.character.maxSp * 0.04 * effectiveDays)
            });
          }
        }

        const alive = this.character.addAgeDays(effectiveDays);
        if (!alive || willDie) {
          this._handlePermanentDeath('수명 소진 (좌화)');
          return;
        }

        this._autoSaveCounter += 1;
        if (this._autoSaveCounter >= 10) {
          this._autoSaveCounter = 0;
          this.saveCurrentGame({ silent: true });
        }

        this.events.emit('state:updated', this.getSnapshot());
      });
    }

    async init() {
      await this.dataLoader.loadAll();

      // If the active save slot holds a deceased cultivator, restore the permanent death screen directly
      const preview = this.save.load();
      if (
        preview &&
        preview.data &&
        preview.data.character &&
        (preview.data.character.isAlive === false || preview.data.phase === 'dead')
      ) {
        const res = this.save.loadAndMigrate(this.dataLoader);
        if (res.ok && res.envelope) {
          this._restoreDeadState(res.envelope);
          return;
        }
      }

      this.phase = 'title';
      this.events.emit('game:ready', {
        hasSave: this.save.hasSave(),
        loadedFrom: this.dataLoader.loadedFrom
      });
    }

    _restoreDeadState(envelope) {
      this.time.stopAuto();
      this.character = IC.Character.deserialize(envelope.data.character);
      this.character.isAlive = false;
      this.time.deserialize(envelope.data.time);
      this.exploration.deserialize(envelope.data.explorationState);

      const dateText = this.time.getDate().formatted;
      const reason = this.character.deathReason || '수명 소진 (좌화)';

      // Ensure archive contains this deceased character once (ID-based dedup protects against duplicates)
      if (!this.save.hasLifeRecord({ id: this.character.id, name: this.character.name, finalDate: dateText, ageYears: this.character.ageYears })) {
        this.lifeRecords.archiveCharacter(this.character, dateText, reason);
      } else {
        this.character.archived = true;
      }

      this.lastDeathSummary =
        envelope.data.deathSummary ||
        this.lifeRecords.buildSummary(this.character, dateText, reason);
      this.lastActionSummary = null;
      this.phase = 'dead';
      this.activeTab = 'records';

      this.events.emit('cultivation:animation', { state: 'idle', mode: 'reset' });
      this.events.emit('character:died', {
        summary: this.lastDeathSummary,
        records: this.character.records
      });
      this.events.emit('phase:changed', { phase: this.phase });
      this.events.emit('state:updated', this.getSnapshot());
    }

    returnFromCreation() {
      const preview = this.save.load();
      if (
        preview &&
        preview.data &&
        preview.data.character &&
        (preview.data.character.isAlive === false || preview.data.phase === 'dead')
      ) {
        this._restoreDeadState(preview);
        return;
      }
      this.phase = 'title';
      this.events.emit('phase:changed', { phase: this.phase });
    }

    hasExistingSave() {
      return this.save.hasSave();
    }

    beginCharacterCreation() {
      this.time.stopAuto();
      this.events.emit('cultivation:animation', { state: 'idle', mode: 'reset' });
      this.lastDeathSummary = null;
      this.lastActionSummary = null;
      this.candidate = this.generator.rollCandidate();
      this.phase = 'creating';
      this.events.emit('character:candidateRolled', {
        candidate: this.candidate,
        suggestedName: this.generator.generateRandomName()
      });
      this.events.emit('phase:changed', { phase: this.phase });
    }

    rerollCandidate() {
      this.candidate = this.generator.rollCandidate();
      this.events.emit('character:candidateRolled', {
        candidate: this.candidate
      });
      return this.candidate;
    }

    generateRandomName() {
      return this.generator.generateRandomName();
    }

    confirmCharacterCreation(name) {
      if (!this.candidate) {
        this.candidate = this.generator.rollCandidate();
      }
      this.time.reset();
      this.exploration.reset();
      const dateText = this.time.getDate().formatted;
      this.character = this.generator.createCharacter(name, this.candidate, dateText);
      this.candidate = null;
      this.selectedActivity = 'meditate';
      this.selectedPeriodDays = 10;
      this.lastActionSummary = null;
      this.lastDeathSummary = null;
      this.phase = 'playing';
      this.activeTab = 'character';

      this.saveCurrentGame();
      this.events.emit('scene:modeChanged', { mode: 'sanctuary' });
      this.events.emit('cultivation:animation', { state: 'idle', mode: 'reset' });
      this.events.emit('character:created', { character: this.character });
      this.events.emit('phase:changed', { phase: this.phase });
      this.events.emit('state:updated', this.getSnapshot());
    }

    continueSavedGame() {
      const res = this.save.loadAndMigrate(this.dataLoader);
      if (!res.ok) {
        return { ok: false, error: res.error || '불러올 저장 데이터가 없습니다.' };
      }

      const loaded = res.envelope;
      this.character = IC.Character.deserialize(loaded.data.character);
      this.time.deserialize(loaded.data.time);
      this.exploration.deserialize(loaded.data.explorationState);

      // Restore cultivation UI state safely
      const validPeriods = this.dataLoader.getPeriodOptions().map((p) => p.days);
      const savedCult = loaded.data.cultivationState || {};
      this.selectedPeriodDays = validPeriods.includes(savedCult.selectedPeriodDays)
        ? savedCult.selectedPeriodDays
        : validPeriods[0] || 10;
      this.autoMeditate = typeof savedCult.autoMeditate === 'boolean' ? savedCult.autoMeditate : true;
      this.selectedActivity = 'meditate';

      this.lastActionSummary = null;
      this.lastDeathSummary = null;

      if (!this.character.isAlive || loaded.data.phase === 'dead') {
        this._restoreDeadState(loaded);
        return { ok: true, restoredDead: true, migrated: res.migrated, fromVersion: res.fromVersion };
      }

      this.phase = 'playing';
      this.activeTab = 'character';

      this.events.emit('cultivation:animation', { state: 'idle', mode: 'reset' });
      this.events.emit('game:loaded', {
        character: this.character,
        savedAt: loaded.savedAt,
        migrated: res.migrated
      });
      this.events.emit('phase:changed', { phase: this.phase });
      this.events.emit('state:updated', this.getSnapshot());
      return { ok: true, migrated: res.migrated, fromVersion: res.fromVersion };
    }

    saveCurrentGame(options = {}) {
      if (!this.character || !this.character.isAlive) {
        return { ok: false, error: '저장할 생존 캐릭터가 없습니다.' };
      }
      const result = this.save.save({
        phase: 'playing',
        character: this.character.serialize(),
        time: this.time.serialize(),
        cultivationState: {
          selectedPeriodDays: this.selectedPeriodDays,
          autoMeditate: this.autoMeditate
        },
        explorationState: this.exploration.serialize()
      });
      if (result.ok && !options.silent) {
        this.events.emit('game:saved', { savedAt: result.savedAt });
      }
      return result;
    }

    archiveAndStartNew() {
      this.time.stopAuto();
      this.events.emit('cultivation:animation', { state: 'idle', mode: 'reset' });
      if (this.character) {
        this.lifeRecords.archiveCharacter(this.character, this.time.getDate().formatted, '중도 귀은');
      }
      this.save.clearSave();
      this.character = null;
      this.beginCharacterCreation();
    }

    // ---------- Time & Selection Controls ----------

    toggleAutoTime() {
      if (this.phase !== 'playing' || !this.character || !this.character.isAlive) return false;
      if (this.exploration.viewMode === 'field') {
        this.events.emit('notification', { message: '탐험 현장에서는 자동 시간 진행을 사용할 수 없습니다.' });
        return false;
      }
      const running = this.time.toggleAuto();
      if (running && this.autoMeditate) {
        this.events.emit('cultivation:animation', { state: 'meditate', mode: 'sustain' });
      } else {
        this.events.emit('cultivation:animation', { state: 'idle', mode: 'reset' });
      }
      if (!running) {
        this.saveCurrentGame({ silent: true });
      }
      this.events.emit('state:updated', this.getSnapshot());
      return running;
    }

    cycleTimeSpeed() {
      if (this.phase !== 'playing' || !this.character || !this.character.isAlive) {
        return this.time.getSpeed();
      }
      const speed = this.time.cycleSpeed();
      this.events.emit('state:updated', this.getSnapshot());
      return speed;
    }

    setAutoMeditate(enabled) {
      this.autoMeditate = Boolean(enabled);
      if (this.time.isAutoRunning) {
        this.events.emit('cultivation:animation', {
          state: this.autoMeditate ? 'meditate' : 'idle',
          mode: this.autoMeditate ? 'sustain' : 'reset'
        });
      }
      this.saveCurrentGame({ silent: true });
      this.events.emit('state:updated', this.getSnapshot());
    }

    setSelectedPeriod(days) {
      const valid = this.dataLoader.getPeriodOptions().map((p) => p.days);
      this.selectedPeriodDays = valid.includes(days) ? days : valid[0] || 10;
      this.events.emit('state:updated', this.getSnapshot());
    }

    setSelectedActivity(activityType) {
      const allowed = ['meditate', 'body_train', 'martial_train', 'comprehend'];
      if (!allowed.includes(activityType)) return;
      this.selectedActivity = activityType;
      this.events.emit('state:updated', this.getSnapshot());
    }

    equipInternal(id) {
      if (!this.character || !this.character.isAlive) return false;
      const changed = this.character.equipInternal(id);
      if (changed) {
        this.saveCurrentGame({ silent: true });
        this.events.emit('state:updated', this.getSnapshot());
      }
      return changed;
    }

    equipMartial(id) {
      if (!this.character || !this.character.isAlive) return false;
      const changed = this.character.equipMartial(id);
      if (changed) {
        this.saveCurrentGame({ silent: true });
        this.events.emit('state:updated', this.getSnapshot());
      }
      return changed;
    }

    // ---------- Unified 4-Activity Cultivation Execution ----------

    performActivity(activityType = this.selectedActivity, requestedDays = this.selectedPeriodDays) {
      if (this.phase !== 'playing' || !this.character || !this.character.isAlive) {
        return { ok: false, error: '사망했거나 수련할 수 없는 상태입니다.' };
      }

      const plan = this.cultivation.planActivity(this.character, activityType, requestedDays);
      if (!plan.canRun) {
        if (plan.blockedReason === 'dead') {
          this._handlePermanentDeath('수명 소진 (좌화)');
        }
        return { ok: false, error: plan.error, plan };
      }

      // Execute deterministic logic + resource consumption strictly for plan.actualDays
      const result = this.cultivation.executePlannedActivity(this.character, plan);
      if (!result.ok) {
        return result;
      }

      // Advance in-game calendar & character age strictly via canonical helper (Rule D)
      const { date, alive } = this._advanceManualDays(plan.actualDays);

      // Build clear summary distinguishing requested vs actual period/resources & base vs bonus
      const summary = this._buildActivitySummary(result, date.formatted);
      this.lastActionSummary = summary;

      // Record into deduplicated Life Records
      this.lifeRecords.log(
        this.character,
        date.formatted,
        summary.recordText,
        summary.tone === 'milestone' ? 'milestone' : 'normal',
        `${activityType}_${plan.actualDays}_${this.time.totalDays}`
      );

      // Trigger independent visual animation & transient effect (never affects game math)
      if (!alive || plan.willDieDuringSession) {
        this._handlePermanentDeath(
          `${plan.activityConfig.name} 도중 수명 소진 (좌화)`
        );
        return { ...result, summaryText: summary.detail, died: true };
      }

      const animState = plan.activityConfig.animationState || activityType;
      this.events.emit('cultivation:animation', {
        state: animState,
        mode: 'oneshot',
        durationMs: 1800,
        returnTo: this.time.isAutoRunning && this.autoMeditate ? 'meditate' : 'idle'
      });
      this.events.emit('cultivation:effect', {
        type: activityType === 'body_train' ? 'body' : activityType === 'meditate' ? 'meditation' : activityType
      });

      this.saveCurrentGame({ silent: true });
      this.events.emit('state:updated', this.getSnapshot());
      return { ...result, summaryText: summary.detail };
    }

    performMeditation(days = this.selectedPeriodDays) {
      return this.performActivity('meditate', days);
    }

    performBodyTraining(days = this.selectedPeriodDays) {
      return this.performActivity('body_train', days);
    }

    performRest(days = 10) {
      if (this.phase !== 'playing' || !this.character || !this.character.isAlive) {
        return { ok: false, error: '현재 휴양할 수 없습니다.' };
      }

      const result = this.cultivation.rest(this.character, days);
      if (!result.ok) {
        if (!this.character.isAlive || this.character.getRemainingLifespanDays() <= 0) {
          this._handlePermanentDeath('수명 소진 (좌화)');
        }
        return result;
      }

      const { date, alive } = this._advanceManualDays(result.days);

      const periodLabel = GameManager.formatDays(result.days);
      const summaryText = result.willDieDuringSession
        ? `${periodLabel} 조식 휴양 도중 수명이 다하였다.`
        : `${periodLabel} 조식 휴양 · HP +${result.hpRecovered}, MP +${result.mpRecovered}, SP +${result.spRecovered}`;

      this.lastActionSummary = {
        date: date.formatted,
        title: '조식 휴양',
        detail: summaryText,
        metaLines: [],
        tone: 'normal'
      };

      if (!alive || result.willDieDuringSession) {
        this._handlePermanentDeath('조식 휴양 도중 수명 소진 (좌화)');
        return { ...result, summaryText, died: true };
      }

      this.events.emit('cultivation:animation', {
        state: 'idle',
        mode: 'reset'
      });
      this.saveCurrentGame({ silent: true });
      this.events.emit('state:updated', this.getSnapshot());
      return { ...result, summaryText };
    }

    _buildActivitySummary(res, dateText) {
      const plan = res.plan;
      const actName = plan.activityConfig.name;
      const reqLabel = GameManager.formatDays(plan.requestedDays);
      const actLabel = GameManager.formatDays(plan.actualDays);
      const periodText =
        plan.actualDays < plan.requestedDays ? `${actLabel} 진행 (요청 ${reqLabel})` : `${actLabel}`;

      const parts = [];
      let isMilestone = false;

      if (res.type === 'meditate') {
        if (res.capped && res.qiGained === 0) {
          parts.push('영기 한계 도달(돌파 필요)');
        } else {
          const bonusTxt = res.bonusQi > 0 ? ` [기본 +${res.baseQi.toLocaleString()}, 깨달음 +${res.bonusQi.toLocaleString()}]` : '';
          parts.push(`영기 +${res.qiGained.toLocaleString()}${bonusTxt}`);
        }
        if (res.masteryResult && res.masteryResult.expGained > 0) {
          parts.push(`${res.techniqueName} 숙련 +${res.masteryResult.expGained}`);
        }
        if (res.masteryResult && res.masteryResult.levelsGained > 0) {
          parts.push(`${res.techniqueName} [${res.masteryResult.newStage.name}] 승급!`);
          isMilestone = true;
        }
        if (res.hadInsight || res.newlyReady) isMilestone = true;
      } else if (res.type === 'body_train') {
        const sg = res.statGains || {};
        if (sg.strength > 0) { parts.push(`근력 +${sg.strength}`); isMilestone = true; }
        if (sg.constitution > 0) { parts.push(`체질 +${sg.constitution}`); isMilestone = true; }
        if (sg.mindset > 0) { parts.push(`심경 +${sg.mindset}`); isMilestone = true; }
        if (!sg.strength && !sg.constitution) parts.push(`근골 숙련 +${res.expGain}`);
        if (res.qiGained > 0) parts.push(`영기 +${res.qiGained}`);
      } else if (res.type === 'martial_train') {
        if (res.masteryResult && res.masteryResult.expGained > 0) {
          parts.push(`${res.techniqueName} 숙련 +${res.masteryResult.expGained}`);
        }
        if (res.masteryResult && res.masteryResult.levelsGained > 0) {
          parts.push(`${res.techniqueName} [${res.masteryResult.newStage.name}] 승급!`);
          isMilestone = true;
        }
        const sg = res.statGains || {};
        Object.keys(sg).forEach((k) => {
          if (sg[k] > 0 && IC.Character.STAT_META[k]) {
            parts.push(`${IC.Character.STAT_META[k].name} +${sg[k]}`);
            isMilestone = true;
          }
        });
        if (res.qiGained > 0) parts.push(`영기 +${res.qiGained}`);
      } else if (res.type === 'comprehend') {
        const sg = res.statGains || {};
        if (sg.comprehension > 0) { parts.push(`오성 +${sg.comprehension}`); isMilestone = true; }
        if (sg.mindset > 0) { parts.push(`심경 +${sg.mindset}`); isMilestone = true; }
        if (!sg.comprehension && !sg.mindset) {
          parts.push(`오성 숙련 +${res.baseCompExp + res.bonusCompExp}, 심경 숙련 +${res.baseMindExp + res.bonusMindExp}`);
        }
        if (res.qiGained > 0) parts.push(`영기 +${res.qiGained}`);
      }

      if (res.specialEvent) {
        isMilestone = true;
      }

      const costParts = [];
      if (res.spConsumed > 0) costParts.push(`SP -${res.spConsumed}`);
      if (res.mpConsumed > 0) costParts.push(`MP -${res.mpConsumed}`);
      const costText = costParts.length ? ` (${costParts.join(', ')})` : '';

      const detail = `${actName} ${periodText} · ${parts.join(', ')}${costText}`;
      const metaLines = [];
      if (plan.stoppedByResource && plan.resourceShortageReason) {
        metaLines.push(`조기 종료: ${plan.resourceShortageReason}`);
      }
      if (plan.willDieDuringSession) {
        metaLines.push(`수련 도중 수명 소진으로 ${actLabel} 경과 시점에 종료`);
      }
      if (res.specialEvent) {
        metaLines.push(`특별 사건: ${res.specialEvent}`);
      }

      const recordExtra = metaLines.length ? ` | ${metaLines.join(' · ')}` : '';
      return {
        date: dateText,
        title: `${actName} 결과`,
        detail,
        metaLines,
        recordText: `${detail}${recordExtra}`,
        tone: plan.stoppedByResource ? 'warning' : isMilestone ? 'milestone' : 'normal'
      };
    }

    attemptBreakthrough() {
      if (this.phase !== 'playing' || !this.character || !this.character.isAlive) {
        return { ok: false, error: '현재 경지 돌파를 시도할 수 없습니다.' };
      }

      const result = this.breakthrough.attempt(this.character);
      if (!result.ok) {
        return result;
      }

      const dateText = this.time.getDate().formatted;

      if (result.succeeded) {
        const lifeText = result.lifespanGain > 0 ? ` 수명 +${result.lifespanGain}년!` : '';
        const summaryText = result.isMajorRealm
          ? `대경지 돌파 성공! [${result.newLabel}]에 진입하였다!${lifeText}`
          : `성급 승급 성공! [${result.newLabel}]에 도달하였다.`;

        this.lastActionSummary = {
          date: dateText,
          title: result.isMajorRealm ? '대경지 돌파 성공' : '성급 승급 성공',
          detail: summaryText,
          metaLines: [],
          tone: 'milestone'
        };

        this.lifeRecords.log(
          this.character,
          dateText,
          summaryText,
          'milestone',
          `bt_ok_${this.character.realmIndex}_${this.character.realmStar}`
        );
        this.events.emit('cultivation:effect', {
          type: result.isMajorRealm ? 'major_breakthrough' : 'breakthrough'
        });

        this.saveCurrentGame({ silent: true });
        this.events.emit('state:updated', this.getSnapshot());
        return { ...result, summaryText };
      }

      const summaryText = `[${result.targetLabel}] 돌파 실패 · 영기 -${result.qiLost.toLocaleString()}, 반동 내상 HP -${result.hpDamage}`;
      this.lastActionSummary = {
        date: dateText,
        title: '돌파 실패',
        detail: summaryText,
        metaLines: [],
        tone: 'danger'
      };

      this.lifeRecords.log(
        this.character,
        dateText,
        summaryText,
        'normal',
        `bt_fail_${this.time.totalDays}_${result.qiLost}`
      );
      this.events.emit('cultivation:effect', { type: 'breakthrough_fail' });

      if (result.died || !this.character.isAlive) {
        this._handlePermanentDeath('경지 돌파 반동 (주화입마)');
        return { ...result, summaryText, died: true };
      }

      this.saveCurrentGame({ silent: true });
      this.events.emit('state:updated', this.getSnapshot());
      return { ...result, summaryText };
    }

    _handlePermanentDeath(reasonOverride = null) {
      this.time.stopAuto();
      this.events.emit('cultivation:animation', { state: 'idle', mode: 'reset' });
      if (!this.character) return;

      const dateText = this.time.getDate().formatted;
      const reason = reasonOverride || this.character.deathReason || '수명 소진 (좌화)';
      this.character.isAlive = false;
      this.character.deathReason = reason;

      this.lifeRecords.log(
        this.character,
        dateText,
        `${this.character.name}, 향년 ${this.character.ageYears}세로 ${reason}하여 선도의 여정을 마감했다.`,
        'milestone',
        `death_${this.character.id}`
      );

      this.lastDeathSummary = this.lifeRecords.archiveCharacter(this.character, dateText, reason);
      this.character.archived = true;
      this.phase = 'dead';
      this.activeTab = 'records';

      // Persist read-only dead snapshot (with full records & deathSummary) instead of clearing the slot
      this.save.save({
        phase: 'dead',
        character: this.character.serialize(),
        time: this.time.serialize(),
        cultivationState: {
          selectedPeriodDays: this.selectedPeriodDays,
          autoMeditate: false
        },
        explorationState: this.exploration.serialize(),
        deathSummary: this.lastDeathSummary
      });

      this.events.emit('scene:modeChanged', { mode: 'sanctuary' });

      this.events.emit('character:died', {
        summary: this.lastDeathSummary,
        records: this.character.records
      });
      this.events.emit('phase:changed', { phase: this.phase });
      this.events.emit('state:updated', this.getSnapshot());
    }

    // ---------- Canonical Manual Time Advance Helper (Rule D: single age/calendar path) ----------

    _advanceManualDays(days) {
      const delta = Math.max(0, Math.floor(days));
      if (delta <= 0) {
        return { date: this.time.getDate(), alive: this.character ? this.character.isAlive : false };
      }
      const date = this.time.advanceDays(delta, { source: 'manual' });
      const alive = this.character ? this.character.addAgeDays(delta) : false;
      return { date, alive };
    }

    // ---------- Exploration Controls (v0.3) ----------

    selectExplorationRegion(regionId) {
      if (!this.exploration.selectRegion(regionId)) return false;
      this.saveCurrentGame({ silent: true });
      this.events.emit('state:updated', this.getSnapshot());
      return true;
    }

    enterExplorationZone(zoneId) {
      if (this.phase !== 'playing' || !this.character || !this.character.isAlive) {
        return { ok: false, error: '현재 탐험에 나설 수 없습니다.' };
      }
      const res = this.exploration.enterZone(this.character, zoneId);
      if (!res.ok) {
        return res;
      }

      // Stop auto-meditation cleanly when entering the exploration field
      this.time.stopAuto();
      this.activeTab = 'exploration';

      if (res.firstVisit) {
        const dateText = this.time.getDate().formatted;
        this.lifeRecords.log(
          this.character,
          dateText,
          `[${res.region.name} · ${res.zone.name}]에 처음으로 발을 들였다.`,
          'milestone',
          `explore_visit_${res.zone.id}`
        );
      }

      this.saveCurrentGame({ silent: true });
      this.events.emit('scene:modeChanged', {
        mode: 'exploration',
        region: res.region,
        zone: res.zone
      });
      this.events.emit('state:updated', this.getSnapshot());
      return res;
    }

    returnToExplorationMap() {
      if (this.exploration.viewMode === 'field') {
        this.exploration.exitToMap();
        this.saveCurrentGame({ silent: true });
      }
      this.events.emit('scene:modeChanged', { mode: 'sanctuary' });
      this.events.emit('state:updated', this.getSnapshot());
    }

    returnToSanctuary() {
      if (this.exploration.viewMode === 'field') {
        this.exploration.exitToMap();
        this.saveCurrentGame({ silent: true });
      }
      this.activeTab = 'cultivation';
      this.events.emit('scene:modeChanged', { mode: 'sanctuary' });
      this.events.emit('ui:tabChanged', { tab: this.activeTab });
      this.events.emit('state:updated', this.getSnapshot());
    }

    updateExplorationMovement(dir, dt) {
      if (
        this.phase !== 'playing' ||
        this.activeTab !== 'exploration' ||
        this.exploration.viewMode !== 'field' ||
        !this.character ||
        !this.character.isAlive
      ) {
        this.exploration.isMoving = false;
        return { moved: false, nearbyChanged: false, nearbyObject: null };
      }

      const res = this.exploration.updateMovement(dir, dt);
      if (res.nearbyChanged) {
        this.events.emit('exploration:nearbyChanged', {
          nearbyObject: res.nearbyObject
        });
      }
      return res;
    }

    interactWithExplorationObject(objectId = null) {
      if (this.phase !== 'playing' || !this.character || !this.character.isAlive) {
        return { ok: false, error: '현재 상호작용할 수 없습니다.' };
      }

      const targetId = objectId || this.exploration.nearbyObjectId;
      if (!targetId) {
        return { ok: false, error: '주변에 상호작용할 대상이 없습니다.' };
      }

      const res = this.exploration.interactWithObject(this.character, targetId, this.time.totalDays);
      if (!res.ok) {
        return res;
      }

      // Rule D: Advance in-game time cleanly through single canonical path
      const { date, alive } = this._advanceManualDays(res.timeCostDays);
      const dateText = date.formatted;

      // Build clear interaction summary
      const rewardParts = [];
      if (res.qiGained > 0) rewardParts.push(`영기 +${res.qiGained.toLocaleString()}`);
      if (res.stonesGained > 0) rewardParts.push(`영석 +${res.stonesGained.toLocaleString()}`);
      if (res.itemGained) rewardParts.push(`[${res.itemGained.name}] ×${res.itemGained.qty}`);
      if (res.statGains) {
        Object.keys(res.statGains).forEach((k) => {
          if (res.statGains[k] > 0 && IC.Character.STAT_META[k]) {
            rewardParts.push(`${IC.Character.STAT_META[k].name} +${res.statGains[k]}`);
          }
        });
      }

      let detail;
      let tone = 'normal';
      if (res.willDieOfLifespan) {
        detail = `[${res.zone.name}] '${res.object.name}' 탐험 도중 수명이 다하였다.`;
        tone = 'danger';
      } else if (res.object.type === 'monster' && !res.victory) {
        detail = `[${res.zone.name}] '${res.object.name}'의 위세에 밀려 부상 (HP -${res.injuryTaken})`;
        tone = 'danger';
        if (res.incapacitated) {
          detail += ' · 기혈 고갈로 탐험 불능! 수련처로 긴급 퇴각하였다.';
        }
      } else {
        const gainStr = rewardParts.length ? rewardParts.join(', ') : '주변 흔적을 확인했다';
        const costParts = [];
        if (res.timeCostDays > 0) costParts.push(`${res.timeCostDays}일 소요`);
        if (res.spConsumed > 0) costParts.push(`SP -${res.spConsumed}`);
        if (res.injuryTaken > 0) costParts.push(`HP -${res.injuryTaken}`);
        const costStr = costParts.length ? ` (${costParts.join(', ')})` : '';
        detail = `[${res.zone.name}] '${res.object.name}' 상호작용 · ${gainStr}${costStr}`;
        tone = res.isMilestone ? 'milestone' : 'normal';
      }

      this.exploration.lastInteractionSummary = {
        date: dateText,
        title: `${res.object.name}`,
        detail,
        tone
      };

      this.lifeRecords.log(
        this.character,
        dateText,
        detail,
        res.isMilestone || res.incapacitated || res.willDieOfLifespan ? 'milestone' : 'normal',
        `explore_${res.object.id}_${this.time.totalDays}_${this.exploration.totalInteractions}`
      );

      // Lifespan exhaustion during exploration -> canonical permanent death (Rule D)
      if (!alive || res.willDieOfLifespan) {
        this._handlePermanentDeath(`[${res.zone.name}] 탐험 도중 수명 소진 (좌화)`);
        return { ...res, summaryText: detail, died: true };
      }

      // Rule C: HP 0 in exploration -> incapacitated retreat (NOT permanent death!)
      if (res.incapacitated) {
        this.exploration.exitToMap();
        this.saveCurrentGame({ silent: true });
        this.events.emit('scene:modeChanged', { mode: 'sanctuary' });
        this.events.emit('state:updated', this.getSnapshot());
        return { ...res, summaryText: detail, incapacitated: true };
      }

      // Play brief interact animation + immediately save state (Rule B: prevents reload reward duplication)
      this.events.emit('cultivation:animation', {
        state: 'interact',
        mode: 'oneshot',
        durationMs: 550,
        returnTo: 'explore_idle'
      });
      this.saveCurrentGame({ silent: true });
      this.events.emit('state:updated', this.getSnapshot());
      return { ...res, summaryText: detail };
    }

    // ---------- Tabs & Backup ----------

    setActiveTab(tabId) {
      // Save player position & return canvas to sanctuary cleanly if leaving exploration field
      if (this.activeTab === 'exploration' && tabId !== 'exploration' && this.exploration.viewMode === 'field') {
        this.exploration.exitToMap();
        if (this.character && this.character.isAlive) {
          this.saveCurrentGame({ silent: true });
        }
        this.events.emit('scene:modeChanged', { mode: 'sanctuary' });
      }
      this.activeTab = tabId;
      this.events.emit('ui:tabChanged', { tab: tabId });
    }

    exportSaveJson() {
      if (this.character && this.character.isAlive) {
        this.saveCurrentGame({ silent: true });
      }
      return this.save.exportToJson();
    }

    importSaveJson(jsonText) {
      this.time.stopAuto();
      const res = this.save.importFromJson(jsonText, this.dataLoader);
      if (res.ok && this.save.hasSave()) {
        this.continueSavedGame();
      }
      return res;
    }

    getLifeRecords() {
      return this.lifeRecords.getArchive();
    }

    getSnapshot() {
      return {
        phase: this.phase,
        activeTab: this.activeTab,
        character: this.character,
        date: this.time.getDate(),
        isAutoRunning: this.time.isAutoRunning,
        timeSpeed: this.time.getSpeed(),
        autoMeditate: this.autoMeditate,
        selectedActivity: this.selectedActivity,
        selectedPeriodDays: this.selectedPeriodDays,
        lastActionSummary: this.lastActionSummary,
        lastDeathSummary: this.lastDeathSummary,
        hasSave: this.save.hasSave(),
        lifeRecords: this.lifeRecords.getArchive()
      };
    }

    static formatDays(days) {
      if (days >= 360 && days % 360 === 0) return `${days / 360}년`;
      if (days === 30) return '30일';
      return `${days}일`;
    }
  }

  IC.GameManager = GameManager;
})(window);
