/**
 * CharacterGenerator: procedurally generates random Xianxia names, spiritual roots, grades, talents, and base attributes.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  const SURNAMES = ['청', '현', '백', '소', '묵', '운', '진', '임', '한', '연', '서', '화', '설', '유'];
  const GIVEN_FIRST = ['운', '명', '연', '진', '하', '천', '도', '청', '성', '설', '영', '풍', '무', '비'];
  const GIVEN_SECOND = ['자', '현', '림', '휘', '아', '검', '랑', '옥', '월', '산', '풍', '원', '송', '결'];

  class CharacterGenerator {
    constructor(dataLoader) {
      this.dataLoader = dataLoader;
    }

    generateRandomName() {
      const s = this._pickRandom(SURNAMES);
      const g1 = this._pickRandom(GIVEN_FIRST);
      const g2 = this._pickRandom(GIVEN_SECOND);
      if (Math.random() < 0.35) {
        return `${s}${g1}`;
      }
      return `${s}${g1}${g2}`;
    }

    rollCandidate() {
      const elements = this.dataLoader.getRootElements();
      const grades = this.dataLoader.getRootGrades();
      const talents = this.dataLoader.getTalents();

      const element = this._pickRandom(elements);
      const grade = this._pickWeighted(grades);
      const talent = this._pickWeighted(talents);

      // Base stats rolled between 7 and 13
      const stats = {};
      IC.Character.STAT_KEYS.forEach((key) => {
        stats[key] = this._randomInt(7, 13);
      });

      // Apply spiritual root element bonus
      if (element && element.statBonus) {
        Object.keys(element.statBonus).forEach((key) => {
          stats[key] = (stats[key] || 10) + element.statBonus[key];
        });
      }

      // Apply talent stat bonus
      if (talent && talent.statBonus) {
        Object.keys(talent.statBonus).forEach((key) => {
          stats[key] = (stats[key] || 10) + talent.statBonus[key];
        });
      }

      // Apply spiritual root grade subtle stat bonus on qiPower / spirit / comprehension
      if (grade && grade.statMultiplier > 1) {
        const bonusScale = grade.statMultiplier;
        stats.qiPower = Math.round(stats.qiPower * bonusScale);
        stats.spirit = Math.round(stats.spirit * (1 + (bonusScale - 1) * 0.6));
      }

      const ageYears = 16;
      const lifespan = 80 + (talent && talent.lifespanBonus ? talent.lifespanBonus : 0);
      const spiritStones = 10 + (talent && talent.startingStonesBonus ? talent.startingStonesBonus : 0);

      // Compute preview derived stats via temporary Character
      const previewChar = new IC.Character({
        name: 'preview',
        stats,
        root: { elementId: element.id, gradeId: grade.id },
        talentId: talent.id,
        ageYears,
        lifespan,
        spiritStones
      });

      return {
        element,
        grade,
        talent,
        stats,
        ageYears,
        lifespan,
        spiritStones,
        maxHp: previewChar.maxHp,
        maxMp: previewChar.maxMp,
        maxSp: previewChar.maxSp,
        efficiency: previewChar.getCultivationEfficiency(this.dataLoader)
      };
    }

    createCharacter(name, candidate, dateText) {
      const cleanName = (name || '').trim() || this.generateRandomName();
      const loc = this.dataLoader.getLocation('qingyun_hut');
      const internals = [{ id: 'qingyun_breath', level: 0, exp: 0 }];
      const elementInternal = this.dataLoader.getInternalByElement(candidate.element.id);
      if (elementInternal && elementInternal.id !== 'qingyun_breath') {
        internals.push({ id: elementInternal.id, level: 0, exp: 0 });
      }

      const character = new IC.Character({
        name: cleanName,
        stats: { ...candidate.stats },
        root: {
          elementId: candidate.element.id,
          gradeId: candidate.grade.id
        },
        talentId: candidate.talent.id,
        realmIndex: 0,
        realmStar: 1,
        qi: 0,
        ageYears: candidate.ageYears,
        ageExtraDays: 0,
        lifespan: candidate.lifespan,
        spiritStones: candidate.spiritStones,
        resources: { spiritStones: candidate.spiritStones },
        items: [],
        locationId: loc.id,
        location: loc.name,
        techniques: {
          internals,
          martials: [
            { id: 'qingyun_sword', level: 0, exp: 0 },
            { id: 'iron_palm', level: 0, exp: 0 }
          ],
          activeInternalId: 'qingyun_breath',
          activeMartialId: 'qingyun_sword'
        }
      });

      character.addRecord(
        dateText,
        `${cleanName}, ${candidate.grade.name} ${candidate.element.name}과 [${candidate.talent.name}] 천부를 품고 선도의 길에 첫발을 내디뎠다.`,
        'milestone',
        'origin_debut'
      );

      return character;
    }

    _randomInt(min, max) {
      return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    _pickRandom(list) {
      return list[Math.floor(Math.random() * list.length)];
    }

    _pickWeighted(list) {
      const total = list.reduce((acc, item) => acc + (item.weight || 1), 0);
      let roll = Math.random() * total;
      for (let i = 0; i < list.length; i += 1) {
        roll -= list[i].weight || 1;
        if (roll <= 0) return list[i];
      }
      return list[list.length - 1];
    }
  }

  IC.CharacterGenerator = CharacterGenerator;
})(window);
