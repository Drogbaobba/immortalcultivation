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
      this.techniquesData = null;
      this.cultivationConfig = null;
      this.explorationData = null;
      this.loadedFrom = 'none';
    }

    async loadAll() {
      const canFetch = global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:');

      if (canFetch) {
        try {
          const [realms, roots, talents, techniques, cultivationConfig, exploration] = await Promise.all([
            this._fetchJson('data/realms.json'),
            this._fetchJson('data/roots.json'),
            this._fetchJson('data/talents.json'),
            this._fetchJson('data/techniques.json'),
            this._fetchJson('data/cultivation_config.json'),
            this._fetchJson('data/exploration.json')
          ]);
          this.realmsData = realms;
          this.rootsData = roots;
          this.talentsData = talents;
          this.techniquesData = techniques;
          this.cultivationConfig = cultivationConfig;
          this.explorationData = exploration;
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
      this.techniquesData = this._deepClone(IC.LOCAL_DATA.techniques);
      this.cultivationConfig = this._deepClone(IC.LOCAL_DATA.cultivationConfig);
      this.explorationData = this._deepClone(IC.LOCAL_DATA.exploration);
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

    // ---------- Techniques & Mastery ----------

    getMasteryStages() {
      return this.techniquesData ? this.techniquesData.masteryStages : [];
    }

    getMasteryStage(level) {
      const stages = this.getMasteryStages();
      if (!stages.length) {
        return { level: 0, name: '입문', hanja: '入門', requiredExp: 100, efficiencyBonus: 0 };
      }
      const idx = Math.max(0, Math.min(level, stages.length - 1));
      return stages[idx];
    }

    getInternalTechniques() {
      return this.techniquesData ? this.techniquesData.internals : [];
    }

    getInternalTechnique(id) {
      return this.getInternalTechniques().find((t) => t.id === id) || null;
    }

    getInternalByElement(elementId) {
      return this.getInternalTechniques().find((t) => t.elementId === elementId) || null;
    }

    getMartialTechniques() {
      return this.techniquesData ? this.techniquesData.martials : [];
    }

    getMartialTechnique(id) {
      return this.getMartialTechniques().find((t) => t.id === id) || null;
    }

    // ---------- Cultivation Config & Locations ----------

    getCultivationConfig() {
      return this.cultivationConfig || (IC.LOCAL_DATA ? IC.LOCAL_DATA.cultivationConfig : null);
    }

    getPeriodOptions() {
      const cfg = this.getCultivationConfig();
      return cfg && Array.isArray(cfg.periods)
        ? cfg.periods
        : [
            { days: 10, label: '10일' },
            { days: 30, label: '30일' },
            { days: 100, label: '100일' },
            { days: 360, label: '1년' }
          ];
    }

    getLocation(id) {
      const cfg = this.getCultivationConfig();
      const list = cfg && Array.isArray(cfg.locations) ? cfg.locations : [];
      return list.find((l) => l.id === id) || list[0] || {
        id: 'qingyun_hut',
        name: '청운산 초가집 · 수련처',
        qiDensity: 1.0,
        description: '고요한 산중 수련처.'
      };
    }

    getActivityConfig(activityId) {
      const cfg = this.getCultivationConfig();
      return cfg && cfg.activities ? cfg.activities[activityId] || null : null;
    }

    // ---------- Exploration Data ----------

    getExplorationData() {
      return this.explorationData || (IC.LOCAL_DATA ? IC.LOCAL_DATA.exploration : null);
    }

    getExplorationRegions() {
      const data = this.getExplorationData();
      return data && Array.isArray(data.regions) ? data.regions : [];
    }

    getExplorationRegion(regionId) {
      return this.getExplorationRegions().find((r) => r.id === regionId) || null;
    }

    getExplorationZone(zoneId) {
      const regions = this.getExplorationRegions();
      for (let i = 0; i < regions.length; i += 1) {
        const z = (regions[i].zones || []).find((item) => item.id === zoneId);
        if (z) return z;
      }
      return null;
    }

    getExplorationZoneWithRegion(zoneId) {
      const regions = this.getExplorationRegions();
      for (let i = 0; i < regions.length; i += 1) {
        const z = (regions[i].zones || []).find((item) => item.id === zoneId);
        if (z) return { region: regions[i], zone: z };
      }
      return null;
    }
  }

  IC.DataLoader = DataLoader;
})(window);
