/**
 * DataLoader: loads JSON game data from ./data/*.json over http(s)
 * and seamlessly falls back to IC.LOCAL_DATA when opened locally via file://.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  class DataLoader {
    constructor() {
      this.realmsData = null;
      this.rootsData = null;
      this.talentsData = null;
      this.loadedFrom = 'none';
    }

    async loadAll() {
      const canFetch = global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:');

      if (canFetch) {
        try {
          const [realms, roots, talents] = await Promise.all([
            this._fetchJson('data/realms.json'),
            this._fetchJson('data/roots.json'),
            this._fetchJson('data/talents.json')
          ]);
          this.realmsData = realms;
          this.rootsData = roots;
          this.talentsData = talents;
          this.loadedFrom = 'json';
          return true;
        } catch (err) {
          console.warn('[DataLoader] Falling back to localData due to fetch error:', err.message);
        }
      }

      if (!IC.LOCAL_DATA) {
        throw new Error('게임 데이터를 불러올 수 없습니다.');
      }

      this.realmsData = this._deepClone(IC.LOCAL_DATA.realms);
      this.rootsData = this._deepClone(IC.LOCAL_DATA.roots);
      this.talentsData = this._deepClone(IC.LOCAL_DATA.talents);
      this.loadedFrom = 'local';
      return true;
    }

    async _fetchJson(url) {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} loading ${url}`);
      }
      return res.json();
    }

    _deepClone(obj) {
      return JSON.parse(JSON.stringify(obj));
    }

    getRealms() {
      return this.realmsData ? this.realmsData.realms : [];
    }

    getMaxStar() {
      return this.realmsData ? this.realmsData.maxStar : 9;
    }

    getRealm(index) {
      const list = this.getRealms();
      return list[Math.max(0, Math.min(index, list.length - 1))] || null;
    }

    getRequiredQi(realmIndex, star) {
      const realm = this.getRealm(realmIndex);
      if (!realm) return 100;
      const clampedStar = Math.max(1, Math.min(star, this.getMaxStar()));
      return Math.round(realm.baseQiPerStar * Math.pow(realm.starQiScale, clampedStar - 1));
    }

    getRootElements() {
      return this.rootsData ? this.rootsData.elements : [];
    }

    getRootGrades() {
      return this.rootsData ? this.rootsData.grades : [];
    }

    getRootElement(id) {
      return this.getRootElements().find((el) => el.id === id) || null;
    }

    getRootGrade(id) {
      return this.getRootGrades().find((g) => g.id === id) || null;
    }

    getTalents() {
      return this.talentsData ? this.talentsData.talents : [];
    }

    getTalent(id) {
      return this.getTalents().find((t) => t.id === id) || null;
    }
  }

  IC.DataLoader = DataLoader;
})(window);
