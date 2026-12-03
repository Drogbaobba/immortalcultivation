/**
 * BreakthroughManager: handles star promotion (1~9성) and major realm breakthroughs (범인~도겁기).
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  class BreakthroughManager {
    constructor(dataLoader) {
      this.dataLoader = dataLoader;
    }

    getPreview(character) {
      const realms = this.dataLoader.getRealms();
      const maxStar = this.dataLoader.getMaxStar();
      const currentRealm = this.dataLoader.getRealm(character.realmIndex);
      const requiredQi = character.getRequiredQi(this.dataLoader);
      const isAtMaxRealmCap =
        character.realmIndex >= realms.length - 1 && character.realmStar >= maxStar;
      const isMajorRealm = !isAtMaxRealmCap && character.realmStar >= maxStar;

      const rootInfo = character.getRootInfo(this.dataLoader);
      const talent = character.getTalentInfo(this.dataLoader);

      const rootBonus = rootInfo.grade ? rootInfo.grade.breakthroughBonus || 0 : 0;
      const talentBonus =
        talent && talent.modifiers && talent.modifiers.breakthroughBonus
          ? talent.modifiers.breakthroughBonus
          : 0;

      let successRate;
      let nextLabel = '';
      let nextRealm = null;
      let lifespanGain = 0;
      let statBonuses = {};

      if (isAtMaxRealmCap) {
        successRate = 0;
        nextLabel = '승천 직전 (최고 경지 도달)';
      } else if (isMajorRealm) {
        nextRealm = this.dataLoader.getRealm(character.realmIndex + 1);
        nextLabel = `${nextRealm.name} 1성`;
        lifespanGain = nextRealm.lifespanBonus || 0;
        statBonuses = nextRealm.statBonusOnEnter || {};
        const base =
          0.58 +
          (character.stats.mindset - 10) * 0.008 +
          (character.stats.comprehension - 10) * 0.005 +
          (character.stats.fortune - 10) * 0.004 +
          rootBonus +
          talentBonus;
        successRate = Math.min(0.95, Math.max(0.35, base));
      } else {
        nextRealm = currentRealm;
        nextLabel = `${currentRealm.name} ${character.realmStar + 1}성`;
        lifespanGain = 0;
        statBonuses = currentRealm.statBonusPerStar || {};
        const base =
          0.86 +
          (character.stats.mindset - 10) * 0.005 +
          (character.stats.comprehension - 10) * 0.003 +
          rootBonus +
          talentBonus;
        successRate = Math.min(0.98, Math.max(0.7, base));
      }

      const currentQi = Math.floor(character.qi);
      const canAttempt = !isAtMaxRealmCap && currentQi >= requiredQi;
      const overflowQi = Math.max(0, currentQi - requiredQi);
      const qiPercent =
        requiredQi > 0
          ? currentQi >= requiredQi
            ? 100
            : Math.min(99, Math.floor((currentQi / requiredQi) * 100))
          : 100;

      return {
        canAttempt,
        isMajorRealm,
        isAtMaxRealmCap,
        requiredQi,
        currentQi,
        overflowQi,
        qiPercent,
        successRate: Number(successRate.toFixed(3)),
        successPercent: Math.round(successRate * 100),
        nextLabel,
        nextRealm,
        lifespanGain,
        statBonuses
      };
    }

    attempt(character) {
      const preview = this.getPreview(character);

      if (preview.isAtMaxRealmCap) {
        return {
          ok: false,
          error: '이미 인간계 최정점인 도겁기 9성에 도달했습니다.'
        };
      }

      if (!preview.canAttempt) {
        return {
          ok: false,
          error: `영기가 부족합니다 (${preview.currentQi.toLocaleString()} / ${preview.requiredQi.toLocaleString()}).`
        };
      }

      const roll = Math.random();
      const succeeded = roll <= preview.successRate;

      if (succeeded) {
        if (preview.isMajorRealm) {
          const overflow = Math.max(0, Math.floor(character.qi) - preview.requiredQi);
          character.realmIndex += 1;
          character.realmStar = 1;
          character.qi = Math.round(overflow * 0.3);
          character.lifespan += preview.lifespanGain;
          character.applyStatBonuses(preview.statBonuses);
          character.fullRestoreVitals();
          character.trainingProgress.breakthroughCount += 1;
          character.trainingProgress.realmBreakthroughCount += 1;
        } else {
          character.qi = Math.max(0, Math.floor(character.qi) - preview.requiredQi);
          character.realmStar += 1;
          character.applyStatBonuses(preview.statBonuses);
          character.restoreVitals({
            hp: Math.round(character.maxHp * 0.35),
            mp: Math.round(character.maxMp * 0.5),
            sp: Math.round(character.maxSp * 0.35)
          });
          character.trainingProgress.breakthroughCount += 1;
        }

        return {
          ok: true,
          succeeded: true,
          isMajorRealm: preview.isMajorRealm,
          newLabel: preview.nextLabel,
          lifespanGain: preview.lifespanGain,
          statBonuses: preview.statBonuses,
          successPercent: preview.successPercent
        };
      }

      // Breakthrough failed: lose portion of Qi & suffer backlash damage
      const qiLossRatio = preview.isMajorRealm ? 0.35 : 0.22;
      const qiLost = Math.round(character.qi * qiLossRatio);
      character.qi = Math.max(0, character.qi - qiLost);

      const hpDamage = Math.round(character.maxHp * (preview.isMajorRealm ? 0.24 : 0.1));
      character.takeDamage(hpDamage, '경지 돌파 반동 (주화입마)');

      return {
        ok: true,
        succeeded: false,
        isMajorRealm: preview.isMajorRealm,
        targetLabel: preview.nextLabel,
        qiLost,
        hpDamage,
        died: !character.isAlive,
        successPercent: preview.successPercent
      };
    }
  }

  IC.BreakthroughManager = BreakthroughManager;
})(window);
