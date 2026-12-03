/**
 * MeditationManager: handles meditation (좌선 수련) — deterministic Qi accumulation,
 * equipped internal technique (심법) mastery progression, and optional insight bonus.
 * Respects mid-session death rules (no completion recovery or bonus if dying during session).
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  class MeditationManager {
    constructor(dataLoader) {
      this.dataLoader = dataLoader;
    }

    getDailyQiRate(character, efficiencyMultiplier = null) {
      const cfg = this.dataLoader.getActivityConfig('meditate') || {
        qiBaseScale: 0.045,
        qiMinBasePerDay: 4.0,
        qiPowerWeight: 0.025
      };
      const realm = this.dataLoader.getRealm(character.realmIndex);
      const basePerDay = realm
        ? Math.max(cfg.qiMinBasePerDay, realm.baseQiPerStar * cfg.qiBaseScale)
        : cfg.qiMinBasePerDay;
      const qiFactor = 1 + Math.max(0, character.stats.qiPower) * cfg.qiPowerWeight;
      const eff =
        typeof efficiencyMultiplier === 'number'
          ? efficiencyMultiplier
          : character.getCultivationEfficiency(this.dataLoader);
      return basePerDay * qiFactor * eff;
    }

    estimateGain(character, days, efficiencyMultiplier = null) {
      const cfg = this.dataLoader.getActivityConfig('meditate') || { internalExpPerDay: 3.4 };
      const eff =
        typeof efficiencyMultiplier === 'number'
          ? efficiencyMultiplier
          : character.getCultivationEfficiency(this.dataLoader);
      const duration = Math.max(1, Math.floor(days));
      return {
        qi: Math.round(this.getDailyQiRate(character, eff) * duration),
        internalExp: Math.round(cfg.internalExpPerDay * duration * eff)
      };
    }

    meditate(character, days, options = {}) {
      const cfg = this.dataLoader.getActivityConfig('meditate') || {
        internalExpPerDay: 3.4,
        hpRecoverRatioPerDay: 0.04,
        mpRecoverRatioPerDay: 0.08,
        spRecoverRatioPerDay: 0.05,
        qiOverflowCapRatio: 1.15,
        insightBaseChance: 0.05,
        insightCompWeight: 0.006,
        insightFortuneWeight: 0.005,
        insightMaxChance: 0.35,
        insightBonusRatio: 0.25
      };

      const duration = Math.max(1, Math.floor(days));
      const isAuto = Boolean(options.isAuto);
      const willDieDuringSession = Boolean(options.willDieDuringSession);
      const eff =
        typeof options.efficiencyMultiplier === 'number'
          ? options.efficiencyMultiplier
          : character.getCultivationEfficiency(this.dataLoader);

      const reqQi = character.getRequiredQi(this.dataLoader);
      const maxCap = Math.round(reqQi * (cfg.qiOverflowCapRatio || 1.15));

      // 1. Deterministic base Qi gain strictly proportional to actual elapsed days
      const baseQiRaw = this.getDailyQiRate(character, eff) * duration;
      const baseQiInt = Math.max(1, Math.round(baseQiRaw));

      // 2. Separate special event (insight bonus) — disabled on auto ticks or if dying mid-session
      let hadInsight = false;
      let bonusQiInt = 0;
      if (!isAuto && !willDieDuringSession && duration >= 10) {
        const insightChance = Math.min(
          cfg.insightMaxChance,
          cfg.insightBaseChance +
            character.stats.comprehension * cfg.insightCompWeight +
            character.stats.fortune * cfg.insightFortuneWeight
        );
        if (Math.random() < insightChance) {
          hadInsight = true;
          bonusQiInt = Math.max(1, Math.round(baseQiInt * cfg.insightBonusRatio));
        }
      }

      const prevQi = Math.floor(character.qi);
      const wasReady = prevQi >= reqQi;
      const nextQi = Math.min(maxCap, prevQi + baseQiInt + bonusQiInt);
      const qiGained = Math.max(0, nextQi - prevQi);
      character.qi = nextQi;

      // 3. Equipped internal technique mastery progression (ONLY equipped internal!)
      const equippedInternal = character.getEquippedInternal();
      const internalDef = equippedInternal
        ? this.dataLoader.getInternalTechnique(equippedInternal.id)
        : null;
      const baseInternalExp = Math.round(cfg.internalExpPerDay * duration * eff);
      const bonusInternalExp = hadInsight ? Math.round(baseInternalExp * 0.2) : 0;
      const masteryResult = equippedInternal
        ? character.addTechniqueMastery(
            'internal',
            equippedInternal.id,
            baseInternalExp + bonusInternalExp,
            this.dataLoader
          )
        : { expGained: 0, levelsGained: 0, oldStage: null, newStage: null, isMax: false };

      // 4. Completion recovery ONLY if character survives the session
      let hpRecovered = 0;
      let mpRecovered = 0;
      let spRecovered = 0;
      if (!willDieDuringSession) {
        const prevHp = character.hp;
        const prevMp = character.mp;
        const prevSp = character.sp;
        character.restoreVitals({
          hp: Math.round(character.maxHp * cfg.hpRecoverRatioPerDay * duration),
          mp: Math.round(character.maxMp * cfg.mpRecoverRatioPerDay * duration),
          sp: Math.round(character.maxSp * cfg.spRecoverRatioPerDay * duration)
        });
        hpRecovered = Math.max(0, character.hp - prevHp);
        mpRecovered = Math.max(0, character.mp - prevMp);
        spRecovered = Math.max(0, character.sp - prevSp);
      }

      character.trainingProgress.totalMeditationDays += duration;

      const readyForBreakthrough = character.qi >= reqQi;
      const newlyReady = !wasReady && readyForBreakthrough;

      return {
        ok: true,
        type: 'meditate',
        days: duration,
        baseQi: baseQiInt,
        bonusQi: bonusQiInt,
        qiGained,
        hadInsight,
        specialEvent: hadInsight ? '영기 감응 (깨달음 보너스 +25%)' : null,
        capped: character.qi >= maxCap,
        readyForBreakthrough,
        newlyReady,
        techniqueName: internalDef ? internalDef.name : null,
        masteryResult,
        hpRecovered,
        mpRecovered,
        spRecovered,
        isAuto
      };
    }
  }

  IC.MeditationManager = MeditationManager;
})(window);
