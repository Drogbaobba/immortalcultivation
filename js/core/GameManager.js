/**
 * GameManager: central coordinator of game state, character lifecycle, time progression,
 * cultivation systems, breakthroughs, permanent death, and persistence.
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

      this.character = null;
      this.candidate = null;
      this.phase = 'loading'; // 'loading' | 'title' | 'creating' | 'playing' | 'dead'
      this.activeTab = 'character';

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

        let medResult = null;
        if (this.autoMeditate) {
          medResult = this.meditation.meditate(this.character, days, { isAuto: true });
          if (medResult.newlyReady) {
            this.lifeRecords.log(
              this.character,
              date.formatted,
              '단전의 영기가 충만해져 돌파의 기미가 열렸다.',
              'milestone'
            );
            this.events.emit('notification', {
              message: '영기가 충만하여 경지 돌파가 가능합니다!'
            });
          }
        } else {
          // Light passive natural recovery when time passes without meditation
          this.character.restoreVitals({
            hp: Math.round(this.character.maxHp * 0.02 * days),
            mp: Math.round(this.character.maxMp * 0.03 * days),
            sp: Math.round(this.character.maxSp * 0.04 * days)
          });
        }

        const alive = this.character.addAgeDays(days);
        if (!alive) {
          this._handlePermanentDeath();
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
      this.phase = 'title';
      this.events.emit('game:ready', {
        hasSave: this.save.hasSave(),
        loadedFrom: this.dataLoader.loadedFrom
      });
    }

    hasExistingSave() {
      return this.save.hasSave();
    }

    beginCharacterCreation() {
      this.time.stopAuto();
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
      const dateText = this.time.getDate().formatted;
      this.character = this.generator.createCharacter(name, this.candidate, dateText);
      this.candidate = null;
      this.lastActionSummary = null;
      this.lastDeathSummary = null;
      this.phase = 'playing';
      this.activeTab = 'character';

      this.saveCurrentGame();
      this.events.emit('character:created', { character: this.character });
      this.events.emit('phase:changed', { phase: this.phase });
      this.events.emit('state:updated', this.getSnapshot());
    }

    continueSavedGame() {
      const loaded = this.save.load();
      if (!loaded) {
        return { ok: false, error: '불러올 저장 데이터가 없습니다.' };
      }
      this.character = IC.Character.deserialize(loaded.data.character);
      this.time.deserialize(loaded.data.time);
      this.lastActionSummary = null;
      this.lastDeathSummary = null;

      if (!this.character.isAlive) {
        this._handlePermanentDeath();
        return { ok: false, error: '이미 영면한 수행자는 다시 플레이할 수 없습니다.' };
      }

      this.phase = 'playing';
      this.activeTab = 'character';

      this.events.emit('game:loaded', {
        character: this.character,
        savedAt: loaded.savedAt
      });
      this.events.emit('phase:changed', { phase: this.phase });
      this.events.emit('state:updated', this.getSnapshot());
      return { ok: true };
    }

    saveCurrentGame(options = {}) {
      if (!this.character || !this.character.isAlive) {
        return { ok: false, error: '저장할 생존 캐릭터가 없습니다.' };
      }
      const result = this.save.save({
        character: this.character.serialize(),
        time: this.time.serialize()
      });
      if (result.ok && !options.silent) {
        this.events.emit('game:saved', { savedAt: result.savedAt });
      }
      return result;
    }

    archiveAndStartNew() {
      this.time.stopAuto();
      if (this.character) {
        this.lifeRecords.archiveCharacter(this.character, this.time.getDate().formatted, '중도 귀은');
      }
      this.save.clearSave();
      this.character = null;
      this.beginCharacterCreation();
    }

    // ---------- Time Controls ----------

    toggleAutoTime() {
      if (this.phase !== 'playing' || !this.character || !this.character.isAlive) return false;
      const running = this.time.toggleAuto();
      if (!running) {
        this.saveCurrentGame({ silent: true });
      }
      this.events.emit('state:updated', this.getSnapshot());
      return running;
    }

    cycleTimeSpeed() {
      const speed = this.time.cycleSpeed();
      this.events.emit('state:updated', this.getSnapshot());
      return speed;
    }

    setAutoMeditate(enabled) {
      this.autoMeditate = Boolean(enabled);
      this.events.emit('state:updated', this.getSnapshot());
    }

    setSelectedPeriod(days) {
      this.selectedPeriodDays = Math.max(1, Math.floor(days));
      this.events.emit('state:updated', this.getSnapshot());
    }

    // ---------- Cultivation Actions ----------

    performMeditation(days = this.selectedPeriodDays) {
      if (this.phase !== 'playing' || !this.character || !this.character.isAlive) {
        return { ok: false, error: '현재 수련을 진행할 수 없습니다.' };
      }

      const result = this.meditation.meditate(this.character, days, { isAuto: false });
      const date = this.time.advanceDays(days, { source: 'manual' });
      const alive = this.character.addAgeDays(days);

      const periodLabel = GameManager.formatDays(days);
      let summaryText = `${periodLabel} 좌선 수련 완료 · 영기 +${result.qiGained.toLocaleString()}`;
      if (result.hadInsight) {
        summaryText += ' (영기 감응 · 깨달음 보너스!)';
      }
      if (result.capped && result.qiGained === 0) {
        summaryText = `${periodLabel} 좌선 · 영기가 이미 한계에 도달해 돌파가 필요합니다.`;
      }

      this.lastActionSummary = {
        date: date.formatted,
        title: '좌선 수련',
        detail: summaryText,
        tone: result.hadInsight || result.newlyReady ? 'milestone' : 'normal'
      };

      if (days >= 10 || result.hadInsight || result.newlyReady) {
        this.lifeRecords.log(
          this.character,
          date.formatted,
          summaryText,
          result.hadInsight || result.newlyReady ? 'milestone' : 'normal'
        );
      }

      this.events.emit('cultivation:effect', { type: 'meditation' });

      if (!alive) {
        this._handlePermanentDeath();
        return { ...result, died: true };
      }

      this.saveCurrentGame({ silent: true });
      this.events.emit('state:updated', this.getSnapshot());
      return { ...result, summaryText };
    }

    performBodyTraining(days = this.selectedPeriodDays) {
      if (this.phase !== 'playing' || !this.character || !this.character.isAlive) {
        return { ok: false, error: '현재 수련을 진행할 수 없습니다.' };
      }

      const result = this.cultivation.trainBody(this.character, days);
      if (!result.ok) {
        return result;
      }

      const date = this.time.advanceDays(days, { source: 'manual' });
      const alive = this.character.addAgeDays(days);

      const periodLabel = GameManager.formatDays(days);
      const gains = [];
      if (result.strGained > 0) gains.push(`근력 +${result.strGained}`);
      if (result.conGained > 0) gains.push(`체질 +${result.conGained}`);
      if (result.mindsetGained > 0) gains.push(`심경 +${result.mindsetGained}`);
      if (result.qiGained > 0) gains.push(`영기 +${result.qiGained}`);

      const gainText = gains.length ? gains.join(', ') : `근골 숙련도 +${result.expGain}`;
      const summaryText = `${periodLabel} 육체 단련 완료 · ${gainText} (SP -${result.spCost})`;

      this.lastActionSummary = {
        date: date.formatted,
        title: '육체 단련',
        detail: summaryText,
        tone: result.strGained > 0 || result.conGained > 0 ? 'milestone' : 'normal'
      };

      if (days >= 10 || result.strGained > 0 || result.conGained > 0) {
        this.lifeRecords.log(
          this.character,
          date.formatted,
          summaryText,
          result.strGained + result.conGained >= 2 ? 'milestone' : 'normal'
        );
      }

      this.events.emit('cultivation:effect', { type: 'body' });

      if (!alive) {
        this._handlePermanentDeath();
        return { ...result, died: true };
      }

      this.saveCurrentGame({ silent: true });
      this.events.emit('state:updated', this.getSnapshot());
      return { ...result, summaryText };
    }

    performRest(days = Math.min(this.selectedPeriodDays, 10)) {
      if (this.phase !== 'playing' || !this.character || !this.character.isAlive) {
        return { ok: false, error: '현재 휴양할 수 없습니다.' };
      }

      const result = this.cultivation.rest(this.character, days);
      const date = this.time.advanceDays(days, { source: 'manual' });
      const alive = this.character.addAgeDays(days);

      const periodLabel = GameManager.formatDays(days);
      const summaryText = `${periodLabel} 조식 휴양 · HP +${result.hpRecovered}, MP +${result.mpRecovered}, SP +${result.spRecovered}`;

      this.lastActionSummary = {
        date: date.formatted,
        title: '조식 휴양',
        detail: summaryText,
        tone: 'normal'
      };

      if (!alive) {
        this._handlePermanentDeath();
        return { ...result, died: true };
      }

      this.saveCurrentGame({ silent: true });
      this.events.emit('state:updated', this.getSnapshot());
      return { ...result, summaryText };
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
          tone: 'milestone'
        };

        this.lifeRecords.log(this.character, dateText, summaryText, 'milestone');
        this.events.emit('cultivation:effect', {
          type: result.isMajorRealm ? 'major_breakthrough' : 'breakthrough'
        });

        this.saveCurrentGame({ silent: true });
        this.events.emit('state:updated', this.getSnapshot());
        return { ...result, summaryText };
      }

      // Breakthrough failed
      const summaryText = `[${result.targetLabel}] 돌파 실패 · 영기 -${result.qiLost.toLocaleString()}, 반동 내상 HP -${result.hpDamage}`;
      this.lastActionSummary = {
        date: dateText,
        title: '돌파 실패',
        detail: summaryText,
        tone: 'danger'
      };

      this.lifeRecords.log(this.character, dateText, summaryText, 'normal');
      this.events.emit('cultivation:effect', { type: 'breakthrough_fail' });

      if (result.died || !this.character.isAlive) {
        this._handlePermanentDeath();
        return { ...result, summaryText, died: true };
      }

      this.saveCurrentGame({ silent: true });
      this.events.emit('state:updated', this.getSnapshot());
      return { ...result, summaryText };
    }

    _handlePermanentDeath() {
      this.time.stopAuto();
      if (!this.character) return;

      const dateText = this.time.getDate().formatted;
      const reason = this.character.deathReason || '수명 소진 (좌화)';
      this.character.isAlive = false;
      this.character.deathReason = reason;

      this.lifeRecords.log(
        this.character,
        dateText,
        `${this.character.name}, 향년 ${this.character.ageYears}세로 ${reason}하여 선도의 여정을 마감했다.`,
        'milestone'
      );

      this.lastDeathSummary = this.lifeRecords.archiveCharacter(this.character, dateText, reason);
      // Permanent death: delete active save slot so this character cannot be resumed
      this.save.clearSave();
      this.phase = 'dead';

      this.events.emit('character:died', { summary: this.lastDeathSummary });
      this.events.emit('phase:changed', { phase: this.phase });
      this.events.emit('state:updated', this.getSnapshot());
    }

    // ---------- Tabs & Backup ----------

    setActiveTab(tabId) {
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
      const res = this.save.importFromJson(jsonText);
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
        selectedPeriodDays: this.selectedPeriodDays,
        lastActionSummary: this.lastActionSummary,
        lastDeathSummary: this.lastDeathSummary,
        hasSave: this.save.hasSave(),
        lifeRecords: this.lifeRecords.getArchive()
      };
    }

    static formatDays(days) {
      if (days >= 360 && days % 360 === 0) return `${days / 360}년`;
      if (days >= 30 && days % 30 === 0) return `${days / 30}개월`;
      return `${days}일`;
    }
  }

  IC.GameManager = GameManager;
})(window);
