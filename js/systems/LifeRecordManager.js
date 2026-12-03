/**
 * LifeRecordManager: records deduplicated life milestones and archives permanent records
 * when a cultivator passes away or retires.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  class LifeRecordManager {
    constructor(saveManager, dataLoader) {
      this.save = saveManager;
      this.dataLoader = dataLoader;
    }

    log(character, dateText, text, type = 'normal', dedupKey = null) {
      if (!character) return false;
      return character.addRecord(dateText, text, type, dedupKey);
    }

    buildSummary(character, finalDateText, statusOverride = null) {
      const realmInfo = character.getRealmInfo(this.dataLoader);
      const rootInfo = character.getRootInfo(this.dataLoader);
      const talentInfo = character.getTalentInfo(this.dataLoader);
      const tp = character.trainingProgress || {};

      const status =
        statusOverride ||
        (character.isAlive ? '중도 귀은' : character.deathReason || '수명 소진 (좌화)');

      return {
        id: character.id,
        name: character.name,
        realmLabel: realmInfo.label,
        realmHanja: realmInfo.hanja,
        rootLabel: `${rootInfo.grade ? rootInfo.grade.name : ''} ${rootInfo.element ? rootInfo.element.name : ''}`.trim(),
        talentName: talentInfo ? talentInfo.name : '',
        ageYears: character.ageYears,
        lifespan: character.lifespan,
        finalDate: finalDateText,
        status,
        totalMeditationDays: tp.totalMeditationDays || 0,
        totalBodyDays: tp.totalBodyDays || 0,
        totalMartialDays: tp.totalMartialDays || 0,
        totalComprehendDays: tp.totalComprehendDays || 0,
        breakthroughCount: tp.breakthroughCount || 0,
        realmBreakthroughCount: tp.realmBreakthroughCount || 0,
        recordCount: character.records.length,
        highlights: character.records.filter((r) => r.type === 'milestone').slice(0, 6),
        records: character.records.map((r) => ({ ...r }))
      };
    }

    archiveCharacter(character, finalDateText, statusOverride = null) {
      if (!character) return null;
      const summary = this.buildSummary(character, finalDateText, statusOverride);
      const alreadyArchived = this.save.hasLifeRecord(summary);
      if (!alreadyArchived) {
        this.save.addLifeRecord(summary);
      }
      character.archived = true;
      return summary;
    }

    getArchive() {
      return this.save.getLifeRecords();
    }
  }

  IC.LifeRecordManager = LifeRecordManager;
})(window);
