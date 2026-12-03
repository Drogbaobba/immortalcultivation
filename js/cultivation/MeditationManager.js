/**
 * MeditationManager: handles period-selectable meditation (좌선 수련) and Qi accumulation (영기 축적).
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  class MeditationManager {
    constructor(dataLoader) {
      this.dataLoader = dataLoader;
    }

    getDailyQiRate(character) {
      const realm = this.dataLoader.getRealm(character.realmIndex);
      const basePerDay = realm ? Math.max(4, realm.baseQiPerStar * 0.045) : 4.5;
      const qiFactor = 1 + Math.max(0, character.stats.qiPower) * 0.025;
      const efficiency = character.getCultivationEfficiency(this.dataLoader);
      return basePerDay * qiFactor * efficiency;
    }

    estimateGain(character, days) {
      return Math.round(this.getDailyQiRate(character) * Math.max(1, days));
    }

    meditate(character, days, options = {}) {
      const duration = Math.max(1, Math.floor(days));
      const isAuto = Boolean(options.isAuto);
      const reqQi = character.getRequiredQi(this.dataLoader);
      const maxCap = Math.round(reqQi * 1.15);

      let rawGain = this.getDailyQiRate(character) * duration;
      let hadInsight = false;

      // Chance of sudden spiritual insight on dedicated meditation sessions
      if (!isAuto && duration >= 10) {
        const insightChance = Math.min(
          0.35,
          0.05 + character.stats.comprehension * 0.006 + character.stats.fortune * 0.005
        );
        if (Math.random() < insightChance) {
          hadInsight = true;
          rawGain *= 1.25;
        }
      }

      const prevQi = Math.floor(character.qi);
      const wasReady = prevQi >= reqQi;
      const gainInt = Math.max(1, Math.round(rawGain));
      const nextQi = Math.min(maxCap, prevQi + gainInt);
      const qiGained = Math.max(0, nextQi - prevQi);
      character.qi = nextQi;

      // Calm meditation gently restores HP, MP, and SP
      const hpRec = Math.round(character.maxHp * 0.04 * duration);
      const mpRec = Math.round(character.maxMp * 0.08 * duration);
      const spRec = Math.round(character.maxSp * 0.05 * duration);
      character.restoreVitals({ hp: hpRec, mp: mpRec, sp: spRec });

      character.trainingProgress.totalMeditationDays += duration;

      const readyForBreakthrough = character.qi >= reqQi;
      const newlyReady = !wasReady && readyForBreakthrough;

      return {
        ok: true,
        type: 'meditation',
        days: duration,
        qiGained,
        rawGain: Math.round(rawGain),
        hadInsight,
        capped: character.qi >= maxCap,
        readyForBreakthrough,
        newlyReady,
        isAuto
      };
    }
  }

  IC.MeditationManager = MeditationManager;
})(window);
