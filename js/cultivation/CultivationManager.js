/**
 * CultivationManager: coordinates body training (육체 단련) and restorative rest (조식 휴양).
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  class CultivationManager {
    constructor(dataLoader, meditationManager) {
      this.dataLoader = dataLoader;
      this.meditation = meditationManager;
    }

    getBodyExpNeeded(statValue) {
      return Math.round(32 + statValue * 6.5);
    }

    getBodyProgressInfo(character) {
      const strNeed = this.getBodyExpNeeded(character.stats.strength);
      const conNeed = this.getBodyExpNeeded(character.stats.constitution);
      return {
        strengthExp: Math.round(character.trainingProgress.strengthExp),
        strengthNeed: strNeed,
        constitutionExp: Math.round(character.trainingProgress.constitutionExp),
        constitutionNeed: conNeed,
        efficiency: character.getBodyTrainingEfficiency(this.dataLoader)
      };
    }

    getSpCost(character, days) {
      if (days <= 1) return 12;
      return Math.min(Math.round(character.maxSp * 0.4), Math.round(14 + Math.sqrt(days) * 3.5));
    }

    estimateBodyGain(character, days) {
      const eff = character.getBodyTrainingEfficiency(this.dataLoader);
      const expPerDay = 4.2 * eff;
      return {
        expTotal: Math.round(expPerDay * days),
        spCost: this.getSpCost(character, days)
      };
    }

    trainBody(character, days) {
      const duration = Math.max(1, Math.floor(days));
      const spCost = this.getSpCost(character, duration);

      if (character.sp < spCost) {
        return {
          ok: false,
          error: `체력(SP)이 부족합니다 (필요 ${spCost}, 현재 ${Math.floor(character.sp)}). 조식 휴양으로 기력을 회복하세요.`
        };
      }

      const eff = character.getBodyTrainingEfficiency(this.dataLoader);
      const expGain = 4.2 * eff * duration;

      // Consume SP for physical conditioning
      character.sp = Math.max(0, Math.round(character.sp - spCost));

      // Apply experience to both Strength & Constitution
      const prevMaxHp = character.maxHp;
      const prevMaxSp = character.maxSp;

      character.trainingProgress.strengthExp += expGain * 0.95;
      character.trainingProgress.constitutionExp += expGain * 1.05;

      let strGained = 0;
      let conGained = 0;
      let mindsetGained = 0;

      while (character.trainingProgress.strengthExp >= this.getBodyExpNeeded(character.stats.strength)) {
        character.trainingProgress.strengthExp -= this.getBodyExpNeeded(character.stats.strength);
        character.stats.strength += 1;
        strGained += 1;
      }

      while (character.trainingProgress.constitutionExp >= this.getBodyExpNeeded(character.stats.constitution)) {
        character.trainingProgress.constitutionExp -= this.getBodyExpNeeded(character.stats.constitution);
        character.stats.constitution += 1;
        conGained += 1;
      }

      // Hard prolonged physical discipline can temper mindset
      if (duration >= 180 && Math.random() < 0.45) {
        character.stats.mindset += 1;
        mindsetGained += 1;
      }

      if (strGained > 0 || conGained > 0 || mindsetGained > 0) {
        character.recalculateDerivedStats(true);
      }

      // Subtle passive Qi circulation during physical training (15% of meditation rate)
      const reqQi = character.getRequiredQi(this.dataLoader);
      const maxCap = Math.round(reqQi * 1.15);
      const passiveQiGain = Math.round(this.meditation.getDailyQiRate(character) * 0.15 * duration);
      const prevQi = Math.floor(character.qi);
      const nextQi = Math.min(maxCap, prevQi + passiveQiGain);
      character.qi = nextQi;
      const qiGained = Math.max(0, nextQi - prevQi);

      character.trainingProgress.totalBodyDays += duration;

      return {
        ok: true,
        type: 'body',
        days: duration,
        spCost,
        expGain: Math.round(expGain),
        strGained,
        conGained,
        mindsetGained,
        maxHpDelta: Math.max(0, character.maxHp - prevMaxHp),
        maxSpDelta: Math.max(0, character.maxSp - prevMaxSp),
        qiGained
      };
    }

    rest(character, days) {
      const duration = Math.max(1, Math.floor(days));
      const prevHp = character.hp;
      const prevMp = character.mp;
      const prevSp = character.sp;

      character.restoreVitals({
        hp: Math.round(character.maxHp * 0.22 * duration),
        mp: Math.round(character.maxMp * 0.22 * duration),
        sp: Math.round(character.maxSp * 0.38 * duration)
      });

      return {
        ok: true,
        type: 'rest',
        days: duration,
        hpRecovered: Math.max(0, character.hp - prevHp),
        mpRecovered: Math.max(0, character.mp - prevMp),
        spRecovered: Math.max(0, character.sp - prevSp)
      };
    }
  }

  IC.CultivationManager = CultivationManager;
})(window);
