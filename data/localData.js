/**
 * Local fallback mirror of data/*.json for zero-server (file://) execution.
 * When served over http(s)://, DataLoader dynamically fetches the JSON files instead.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  IC.LOCAL_DATA = {
    realms: {
      maxStar: 9,
      realms: [
        {
          id: 'mortal',
          index: 0,
          name: '범인',
          hanja: '凡人',
          description: '아직 영기의 문턱에 다다르지 못한 평범한 인간. 심신을 가다듬고 첫 기감을 열어 선도의 길에 입문해야 한다.',
          baseQiPerStar: 100,
          starQiScale: 1.25,
          lifespanBonus: 0,
          statBonusOnEnter: { strength: 0, constitution: 0, spirit: 0, qiPower: 0, divineSense: 0, comprehension: 0, fortune: 0, mindset: 0 },
          statBonusPerStar: { strength: 1, constitution: 1, spirit: 1, qiPower: 1, divineSense: 0, comprehension: 0, fortune: 0, mindset: 1 },
          auraTier: 0
        },
        {
          id: 'qi_refining',
          index: 1,
          name: '연기기',
          hanja: '煉氣期',
          description: '천지의 영기를 체내 단전으로 끌어들여 진기로 정련하는 수련의 첫 관문.',
          baseQiPerStar: 350,
          starQiScale: 1.3,
          lifespanBonus: 40,
          statBonusOnEnter: { strength: 3, constitution: 4, spirit: 5, qiPower: 8, divineSense: 4, comprehension: 1, fortune: 0, mindset: 2 },
          statBonusPerStar: { strength: 1, constitution: 2, spirit: 2, qiPower: 3, divineSense: 1, comprehension: 0, fortune: 0, mindset: 1 },
          auraTier: 1
        },
        {
          id: 'foundation',
          index: 2,
          name: '축기기',
          hanja: '築基期',
          description: '기체 상태의 진기를 액화시켜 견고한 도기(道基)를 다지는 경지. 비로소 진정한 수선자로 인정받는다.',
          baseQiPerStar: 1400,
          starQiScale: 1.32,
          lifespanBonus: 80,
          statBonusOnEnter: { strength: 8, constitution: 10, spirit: 12, qiPower: 18, divineSense: 10, comprehension: 3, fortune: 1, mindset: 5 },
          statBonusPerStar: { strength: 2, constitution: 3, spirit: 3, qiPower: 6, divineSense: 3, comprehension: 1, fortune: 0, mindset: 1 },
          auraTier: 2
        },
        {
          id: 'golden_core',
          index: 3,
          name: '결단기',
          hanja: '結丹期',
          description: '단전에 영롱한 금단(金丹)을 응축하여 하늘을 가르고 산을 부수는 위력을 품는 경지.',
          baseQiPerStar: 6000,
          starQiScale: 1.35,
          lifespanBonus: 150,
          statBonusOnEnter: { strength: 18, constitution: 22, spirit: 25, qiPower: 40, divineSense: 22, comprehension: 6, fortune: 2, mindset: 10 },
          statBonusPerStar: { strength: 4, constitution: 5, spirit: 6, qiPower: 12, divineSense: 6, comprehension: 1, fortune: 0, mindset: 2 },
          auraTier: 3
        },
        {
          id: 'nascent_soul',
          index: 4,
          name: '원영기',
          hanja: '元嬰期',
          description: '금단이 깨어지고 순수한 영혼의 화신인 원영(元嬰)이 잉태되어 육신이 멸해도 혼백이 존속한다.',
          baseQiPerStar: 25000,
          starQiScale: 1.38,
          lifespanBonus: 300,
          statBonusOnEnter: { strength: 35, constitution: 45, spirit: 55, qiPower: 85, divineSense: 50, comprehension: 12, fortune: 3, mindset: 18 },
          statBonusPerStar: { strength: 8, constitution: 10, spirit: 12, qiPower: 22, divineSense: 12, comprehension: 2, fortune: 1, mindset: 4 },
          auraTier: 4
        },
        {
          id: 'spirit_transformation',
          index: 5,
          name: '화신기',
          hanja: '化神期',
          description: '원영이 천지의 법칙과 교감하여 신혼(神魂)으로 승화하고, 일념으로 풍운을 부르는 경지.',
          baseQiPerStar: 110000,
          starQiScale: 1.4,
          lifespanBonus: 500,
          statBonusOnEnter: { strength: 70, constitution: 85, spirit: 110, qiPower: 170, divineSense: 100, comprehension: 22, fortune: 5, mindset: 32 },
          statBonusPerStar: { strength: 15, constitution: 18, spirit: 24, qiPower: 42, divineSense: 24, comprehension: 4, fortune: 1, mindset: 6 },
          auraTier: 5
        },
        {
          id: 'void_refining',
          index: 6,
          name: '연허기',
          hanja: '煉虛期',
          description: '허공의 법칙을 단련하고 공간의 결을 읽으며 육신과 영혼이 대도에 녹아드는 경지.',
          baseQiPerStar: 480000,
          starQiScale: 1.42,
          lifespanBonus: 800,
          statBonusOnEnter: { strength: 140, constitution: 170, spirit: 220, qiPower: 340, divineSense: 200, comprehension: 40, fortune: 8, mindset: 55 },
          statBonusPerStar: { strength: 28, constitution: 34, spirit: 45, qiPower: 80, divineSense: 45, comprehension: 8, fortune: 2, mindset: 10 },
          auraTier: 6
        },
        {
          id: 'body_integration',
          index: 7,
          name: '합체기',
          hanja: '合體期',
          description: '원신과 육신, 천지의 도가 완전히 하나로 합일되어 불괴에 가까운 위용을 얻는 경지.',
          baseQiPerStar: 2100000,
          starQiScale: 1.45,
          lifespanBonus: 1200,
          statBonusOnEnter: { strength: 280, constitution: 340, spirit: 440, qiPower: 680, divineSense: 400, comprehension: 75, fortune: 12, mindset: 95 },
          statBonusPerStar: { strength: 55, constitution: 68, spirit: 90, qiPower: 160, divineSense: 90, comprehension: 14, fortune: 2, mindset: 18 },
          auraTier: 7
        },
        {
          id: 'mahayana',
          index: 8,
          name: '대승기',
          hanja: '大乘期',
          description: '인간계 수련의 정점. 온 세상의 영기가 그 발걸음을 따르며 승천의 기운을 감응한다.',
          baseQiPerStar: 9500000,
          starQiScale: 1.48,
          lifespanBonus: 2000,
          statBonusOnEnter: { strength: 560, constitution: 680, spirit: 880, qiPower: 1360, divineSense: 800, comprehension: 140, fortune: 20, mindset: 160 },
          statBonusPerStar: { strength: 110, constitution: 135, spirit: 180, qiPower: 320, divineSense: 180, comprehension: 25, fortune: 4, mindset: 30 },
          auraTier: 8
        },
        {
          id: 'tribulation',
          index: 9,
          name: '도겁기',
          hanja: '渡劫期',
          description: '구천의 천겁을 견뎌내고 필멸의 굴레를 끊어 신선의 경지로 비상하기 직전의 마지막 경지.',
          baseQiPerStar: 45000000,
          starQiScale: 1.5,
          lifespanBonus: 5000,
          statBonusOnEnter: { strength: 1200, constitution: 1450, spirit: 1850, qiPower: 2900, divineSense: 1700, comprehension: 280, fortune: 35, mindset: 300 },
          statBonusPerStar: { strength: 240, constitution: 290, spirit: 370, qiPower: 650, divineSense: 360, comprehension: 50, fortune: 8, mindset: 60 },
          auraTier: 9
        }
      ]
    },
    roots: {
      elements: [
        { id: 'metal', name: '금영근', hanja: '金靈根', shortLabel: '금(金)', description: '예리하고 강인한 쇠의 기운. 검기와 공격 무공에 뛰어난 친화력을 보인다.', color: '#e6c25b', auraColor: '#f7df8a', statBonus: { strength: 3, divineSense: 2 } },
        { id: 'wood', name: '목영근', hanja: '木靈根', shortLabel: '목(木)', description: '생명력이 넘치는 초목의 기운. 회복과 연단, 장수에 유리한 자질을 지닌다.', color: '#52b788', auraColor: '#8ae0b3', statBonus: { constitution: 3, mindset: 2 } },
        { id: 'water', name: '수영근', hanja: '水靈根', shortLabel: '수(水)', description: '유연하고 깊은 물의 기운. 영력 순환이 매끄럽고 정신과 심경이 맑다.', color: '#4ea8de', auraColor: '#8ad4ff', statBonus: { spirit: 3, qiPower: 2 } },
        { id: 'fire', name: '화영근', hanja: '火靈根', shortLabel: '화(火)', description: '맹렬하고 뜨거운 불의 기운. 폭발적인 영력과 연단 화후 제어에 강점을 보인다.', color: '#e05a47', auraColor: '#ff927d', statBonus: { qiPower: 3, strength: 2 } },
        { id: 'earth', name: '토영근', hanja: '土靈根', shortLabel: '토(土)', description: '두텁고 흔들리지 않는 대지의 기운. 강건한 체질과 안정적인 수련 기반을 이룬다.', color: '#c9965b', auraColor: '#e7be89', statBonus: { constitution: 3, strength: 2 } }
      ],
      grades: [
        { id: 'low', name: '하품', hanja: '下品', weight: 45, cultivationMultiplier: 1.0, breakthroughBonus: 0, statMultiplier: 1.0, color: '#9aa5b1', description: '영기 흡수가 더디나 꾸준한 노력과 기연으로 극복할 수 있다.' },
        { id: 'mid', name: '중품', hanja: '中品', weight: 30, cultivationMultiplier: 1.25, breakthroughBonus: 0.04, statMultiplier: 1.08, color: '#63c785', description: '문파의 외문 제자로 손색없는 준수한 영근.' },
        { id: 'high', name: '상품', hanja: '上品', weight: 15, cultivationMultiplier: 1.6, breakthroughBonus: 0.08, statMultiplier: 1.18, color: '#58a6ff', description: '내문 핵심 제자로 발탁될 만한 뛰어난 선도 자질.' },
        { id: 'heaven', name: '천품', hanja: '天品', weight: 7.5, cultivationMultiplier: 2.1, breakthroughBonus: 0.14, statMultiplier: 1.32, color: '#c084fc', description: '백 년에 한 번 나올까 말까 한 하늘이 내린 영근.' },
        { id: 'immortal', name: '선품', hanja: '仙品', weight: 2.5, cultivationMultiplier: 3.0, breakthroughBonus: 0.22, statMultiplier: 1.5, color: '#ffd166', description: '선계의 기운을 타고난 전설적인 영근. 영기가 스스로 모여든다.' }
      ]
    },
    talents: {
      talents: [
        { id: 'sword_genius', name: '검도 천재', hanja: '劍道天才', weight: 20, color: '#f0c969', description: '검의 이치를 본능적으로 꿰뚫어 본다. 무공 수련과 육체 단련에서 남다른 두각을 나타낸다.', effectsText: '근력 +3, 신식 +2, 무공·육체 수련 효율 +25%', statBonus: { strength: 3, divineSense: 2 }, lifespanBonus: 0, startingStonesBonus: 0, modifiers: { bodyTrainingRate: 1.25, martialRate: 1.25 } },
        { id: 'innate_comprehension', name: '천생 오성', hanja: '天生悟性', weight: 20, color: '#7ae5d5', description: '천지의 이치를 깨닫는 총명함을 타고났다. 좌선과 오도에서 막힘이 적다.', effectsText: '오성 +4, 정신력 +2, 좌선 영기 흡수 효율 +20%', statBonus: { comprehension: 4, spirit: 2 }, lifespanBonus: 0, startingStonesBonus: 0, modifiers: { meditationRate: 1.2 } },
        { id: 'indomitable_will', name: '불굴의 의지', hanja: '不屈意志', weight: 20, color: '#e57373', description: '어떠한 심마와 역경에도 꺾이지 않는 강철 같은 도심을 지녔다.', effectsText: '체질 +3, 심경 +4, 경지 돌파 성공률 +10%', statBonus: { constitution: 3, mindset: 4 }, lifespanBonus: 0, startingStonesBonus: 0, modifiers: { breakthroughBonus: 0.1 } },
        { id: 'longevity_body', name: '장수 체질', hanja: '長壽體質', weight: 20, color: '#81c784', description: '선천적으로 기혈이 충만하여 남들보다 긴 세월을 누리며 수련할 수 있다.', effectsText: '체질 +3, 초기 수명 +30년, 육체 단련 효율 +15%', statBonus: { constitution: 3 }, lifespanBonus: 30, startingStonesBonus: 0, modifiers: { bodyTrainingRate: 1.15 } },
        { id: 'fortunate_destiny', name: '기연 체질', hanja: '機緣體質', weight: 20, color: '#ce93d8', description: '하늘의 복록을 품고 태어나 뜻밖의 영약과 보물을 자주 마주한다.', effectsText: '기연 +5, 심경 +1, 초기 영석 +20', statBonus: { fortune: 5, mindset: 1 }, lifespanBonus: 0, startingStonesBonus: 20, modifiers: { fortuneEventBonus: 1.25 } }
      ]
    },
    techniques: {
      masteryStages: [
        { level: 0, name: '입문', hanja: '入門', requiredExp: 100, efficiencyBonus: 0.0 },
        { level: 1, name: '소성', hanja: '小成', requiredExp: 250, efficiencyBonus: 0.12 },
        { level: 2, name: '대성', hanja: '大成', requiredExp: 550, efficiencyBonus: 0.26 },
        { level: 3, name: '원만', hanja: '圓滿', requiredExp: 1100, efficiencyBonus: 0.45 },
        { level: 4, name: '화경', hanja: '化境', requiredExp: null, efficiencyBonus: 0.7 }
      ],
      internals: [
        { id: 'qingyun_breath', name: '청운 토납결', hanja: '靑雲吐納訣', elementId: 'neutral', grade: '입문', baseMultiplier: 1.0, description: '청운산에서 전해지는 평온한 기초 호흡 심법. 속성 제약 없이 안정적으로 영기를 끌어들인다.' },
        { id: 'metal_sword_sutra', name: '금강 검심결', hanja: '金剛劍心訣', elementId: 'metal', grade: '초급', baseMultiplier: 1.05, description: '예리한 금기를 단전에 응집시키는 심법. 금영근 수행자가 수련하면 시너지가 크게 오른다.' },
        { id: 'wood_spring_sutra', name: '청목 장춘결', hanja: '靑木長春訣', elementId: 'wood', grade: '초급', baseMultiplier: 1.05, description: '초목의 생기처럼 부드럽게 영기를 순환시키는 심법. 목영근과 높은 친화력을 보인다.' },
        { id: 'water_mirror_sutra', name: '수경 청심결', hanja: '水鏡淸心訣', elementId: 'water', grade: '초급', baseMultiplier: 1.05, description: '맑은 수면처럼 심경을 가라앉혀 영기를 정련하는 심법. 수영근 수행자에게 적합하다.' },
        { id: 'fire_furnace_sutra', name: '적염 단화결', hanja: '赤炎丹火訣', elementId: 'fire', grade: '초급', baseMultiplier: 1.05, description: '뜨거운 화기로 단전을 달구어 영기를 빠르게 정련하는 심법. 화영근과 탁월하게 어우러진다.' },
        { id: 'earth_mountain_sutra', name: '후토 진산결', hanja: '厚土鎭山訣', elementId: 'earth', grade: '초급', baseMultiplier: 1.05, description: '태산처럼 묵직하게 기운을 쌓아 올리는 심법. 토영근 수행자의 수련 효율을 크게 높인다.' }
      ],
      martials: [
        { id: 'qingyun_sword', name: '기초 청운검결', hanja: '基礎靑雲劍訣', grade: '입문', primaryStat: 'strength', secondaryStat: 'divineSense', baseMultiplier: 1.0, description: '구름의 흐름을 본뜬 입문 검술. 연마를 거듭하면 근력과 신식이 함께 정교해진다.' },
        { id: 'iron_palm', name: '철신 장법', hanja: '鐵身掌法', grade: '초급', primaryStat: 'constitution', secondaryStat: 'strength', baseMultiplier: 1.04, description: '강건한 기혈을 손바닥에 싣는 권장 무공. 체질과 근력을 균형 있게 단련한다.' }
      ]
    },
    cultivationConfig: {
      timeRules: { daysPerMonth: 30, monthsPerYear: 12, daysPerYear: 360 },
      periods: [
        { days: 10, label: '10일' },
        { days: 30, label: '30일' },
        { days: 100, label: '100일' },
        { days: 360, label: '1년' }
      ],
      defaultLocationId: 'qingyun_hut',
      locations: [
        { id: 'qingyun_hut', name: '청운산 초가집 · 수련처', qiDensity: 1.0, description: '고요한 산중 수련처. 천지 영기가 평온하고 고르게 흐른다.' }
      ],
      efficiency: {
        rootAffinityMatchBonus: 0.15,
        realmBonusPerIndex: 0.05,
        comprehensionStatWeight: 0.015,
        constitutionStatWeight: 0.012,
        condition: {
          healthyThreshold: 0.8,
          healthyBonus: 1.05,
          lowHpThreshold: 0.35,
          lowHpPenalty: 0.85,
          lowSpThreshold: 0.25,
          lowSpPenalty: 0.9,
          highMindsetThreshold: 18,
          highMindsetBonus: 1.06
        }
      },
      activities: {
        meditate: { id: 'meditate', name: '좌선', hanja: '坐禪', animationState: 'meditate', qiBaseScale: 0.045, qiMinBasePerDay: 4.0, qiPowerWeight: 0.025, internalExpPerDay: 3.4, spCostPerDay: 0, mpCostPerDay: 0, hpRecoverRatioPerDay: 0.04, mpRecoverRatioPerDay: 0.08, spRecoverRatioPerDay: 0.05, qiOverflowCapRatio: 1.15, insightBaseChance: 0.05, insightCompWeight: 0.006, insightFortuneWeight: 0.005, insightMaxChance: 0.35, insightBonusRatio: 0.25 },
        body_train: { id: 'body_train', name: '육체 단련', hanja: '鍛體', animationState: 'body_train', expPerDay: 4.2, strengthShare: 0.95, constitutionShare: 1.05, spCostPerDay: 0.45, mpCostPerDay: 0, passiveQiRatio: 0.15, expFormulaBase: 32, expFormulaPerStat: 6.5, temperingChance100: 0.22, temperingChance360: 0.45 },
        martial_train: { id: 'martial_train', name: '무공 연마', hanja: '練武', animationState: 'martial_train', martialExpPerDay: 4.0, statExpPerDay: 2.6, primaryShare: 0.65, secondaryShare: 0.35, spCostPerDay: 0.35, mpCostPerDay: 0.2, passiveQiRatio: 0.08, expFormulaBase: 34, expFormulaPerStat: 6.5, epiphanyChance: 0.14, epiphanyBonusRatio: 0.25 },
        comprehend: { id: 'comprehend', name: '오도', hanja: '悟道', animationState: 'comprehend', comprehensionExpPerDay: 3.4, mindsetExpPerDay: 3.8, spCostPerDay: 0.1, mpCostPerDay: 0.35, passiveQiRatio: 0.2, expFormulaBase: 40, expFormulaPerStat: 7.5, epiphanyBaseChance: 0.08, epiphanyCompWeight: 0.005, epiphanyFortuneWeight: 0.005, epiphanyMaxChance: 0.38, epiphanyBonusRatio: 0.35 }
      },
      rest: { defaultDays: 10, hpRecoverRatioPerDay: 0.22, mpRecoverRatioPerDay: 0.22, spRecoverRatioPerDay: 0.38 }
    }
  };
})(window);
