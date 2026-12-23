import {
  t,
  setGlobalLanguage,
  setGlobalTranslations,
} from '../../Cultivation/src/util/translation';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { modHooksRegistry } from '../../Cultivation/src/mod/modHooks';
import { enhancedReducer } from '../../Cultivation/src/store';
import { setModData } from '../../Cultivation/src/store/slices/modSlice';
import { rootReducer } from '../../Cultivation/src/store';
import { statBirthBackgrounds } from '../../Cultivation/src/data/statBirthBackgrounds';
import { worldAspects } from '../../Cultivation/src/data/life/worldAspects';
import {
  initialStartingStats,
  adjustStartingStat,
  remainingStatPoints,
} from '../../Cultivation/src/util/newGamePointBuy';
import { getStatBirthBackground } from '../../Cultivation/src/util/getStatBirthBackground';
import { adjustCharacterStats } from '../../Cultivation/src/util/adjustCharacterStats';
import { applyBreakthroughDynamicStats } from '../../Cultivation/src/util/applyBreakthroughDynamicStats';
import { getOutOfCombatMaxHp } from '../../Cultivation/src/util/resetPlayerHp';
import { pillUsageFlag } from '../../Cultivation/src/util/flag';
import { planPillarBoardEdit } from '../../Cultivation/src/store/pillarBoardAction';
import { itemsMatch } from '../../Cultivation/src/util/itemMatching';
import {
  doAddItemBatch,
  doRemoveItemBatch,
} from '../../Cultivation/src/store/slices/inventorySlice';
import { simulateGrid } from '../../Cultivation/src/screens/pillarGrid/simulateGrid';
import { getPillarCreationStats } from '../../Cultivation/src/util/getPillarCreationStats';
import { initialGrid } from '../../Cultivation/src/screens/pillarGrid/initialGrid';
import { createPlayerCombatEntity } from '../../Cultivation/src/util/createPlayerCombatEntity';
import { createPlayerCraftingEntity } from '../../Cultivation/src/util/createPlayerCraftingEntity';

import { itemMap } from '../../Cultivation/src/data/items/items';
import { childBackgrounds } from '../../Cultivation/src/data/childBackgrounds';
import { startingTreasures } from '../../Cultivation/src/data/newGame';
import { breakthroughMap } from '../../Cultivation/src/data/breakthroughs/breakthroughs';
import { forgedStats } from '../../Cultivation/src/data/thresholdEffects/forgedStats';
import { getLifeSpan } from '../../Cultivation/src/util/getLifespan';
import { getMaxQiDroplets } from '../../Cultivation/src/util/getMaxQiDroplets';
import { condensationArts } from '../../Cultivation/src/data/items/condensationArt/condensationArts';
import { readdirSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
test('rebuilds using live game data and reverses cleanly', async () => {
  const raw = rootReducer(undefined, { type: '@@INIT' });
  function resolveGrant(def, player, breakthrough) {
    const { name, description, physicalStats, socialStats } =
      applyBreakthroughDynamicStats(def, {
        player,
        breakthrough,
        get combatEntity() {
          return createPlayerCombatEntity(player, breakthrough);
        },
        get craftingEntity() {
          return createPlayerCraftingEntity(player, breakthrough);
        },
      });
    return { name, description, physicalStats, socialStats };
  }
  const starting = { ...initialStartingStats, eyes: 13, muscles: 13 };
  const body = {
    forging: {
      count: 1,
      forgedStats: {
        eyes: true,
        meridians: false,
        dantian: false,
        muscles: false,
        digestion: false,
        flesh: false,
      },
    },
  };
  const pill = Object.values(itemMap).find(
    (i) =>
      i.kind === 'pill' &&
      i.pillKind === 'consumable' &&
      i.consumptionGroup &&
      i.physicalStats.eyes,
  );
  if (!pill) throw Error('Missing pill');
  const p = {
    ...raw.player.player,
    physicalStats: starting,
    background: [
      getStatBirthBackground(starting).name,
      childBackgrounds[0].name,
      startingTreasures[0].name,
    ],
  };
  const bodyGrant = resolveGrant(breakthroughMap.bodyForging[0], p, {
    previous: {},
    bodyForging: body,
  });
  const art = condensationArts[0];
  const qi = resolveGrant(breakthroughMap.qiCondensation[0], p, {
    previous: {},
  });
  const player = adjustCharacterStats(
    adjustCharacterStats(p, bodyGrant, 1),
    qi,
    1,
  );
  player.physicalStats.eyes += 1;
  player.realm = 'coreFormation';
  const state = {
    ...raw,
    player: { ...raw.player, player },
    gameData: {
      ...raw.gameData,
      flags: { [pillUsageFlag(pill.name)]: 1 },
    },
    breakthrough: {
      bodyForging: body,
      previous: { bodyForging: bodyGrant, qiCondensation: qi },
      qiCondensation: { art: { name: art.name } },
    },
  };
  let options, registration, recordStart;
  const registerOptionsUI = (ui, config) => {
    options = ui;
    registration = config;
  };
  let snapshot = state;
  const modAPI = {
    gameData: {
      statBirthBackgrounds,
      majorWorldAspects: worldAspects,
      initialStartingStats,
      items: itemMap,
      backgrounds: { child: childBackgrounds },
      startingTreasures,
      breakthroughs: breakthroughMap,
      forgedStats,
    },
    utils: {
      t,
      getLifeSpan,
      getMaxQiDroplets,
      adjustStartingStat,
      remainingStatPoints,
      getStatBirthBackground,
      adjustCharacterStats,
      applyBreakthroughDynamicStats,
      getOutOfCombatMaxHp,
      pillUsageFlag,
      planPillarBoardEdit,
      itemsMatch,
      doAddItemBatch,
      doRemoveItemBatch,
      simulateGrid,
      getPillarCreationStats,
      createPlayerCombatEntity,
      createPlayerCraftingEntity,
    },
    getGameStateSnapshot: () => snapshot,
    actions: { registerOptionsUI },
    hooks: {
      onNewGame: (hook) => {
        recordStart = hook;
      },
      onReduxAction: (hook) => modHooksRegistry.registerOnReduxAction(hook),
    },
  };
  globalThis.window = { modAPI };
  runInNewContext(readFileSync('dist/respec-character/mod.js', 'utf8'), {
    React,
    MaterialUIIcons: {},
    window: { modAPI },
  });
  assert.equal(registration.saveOnly, true);
  const render = (hasSave) =>
    renderToStaticMarkup(
      React.createElement(options, {
        api: { hasSave, components: { GameButton: 'button' } },
      }),
    );
  assert.deepEqual(render(false), '');
  assert.ok(render(true).includes('Rebuild character'));
  const directory = 'dist/respec-character/translations';
  const languages = readdirSync(directory).filter((file) =>
    /^[a-z]{2}(-[A-Z]{2})?\.json$/.test(file),
  );
  assert.ok(languages.length);
  try {
    for (const file of languages) {
      const { entries } = JSON.parse(
        readFileSync(directory + '/' + file, 'utf8'),
      );
      const translations = Object.assign({}, ...Object.values(entries));
      setGlobalLanguage(file.slice(0, -5));
      setGlobalTranslations(translations);
      const markup = render(true);
      for (const key of [
        'Rebuild character:respec',
        'Background:respec',
        'Pills:respec',
      ]) {
        assert.ok(
          translations[key] &&
            markup.includes(renderToStaticMarkup(translations[key])),
          file + ' ' + key,
        );
      }
      assert.doesNotMatch(markup, /{count}|{stat}/);
    }
  } finally {
    setGlobalTranslations({});
    setGlobalLanguage('en');
  }
  const { initial, rebuild, apply } =
    await import('../src/modContent/rebuild.ts');
  const { exchangeItems, previewPillar } =
    await import('../src/modContent/preview.ts');
  const shard = Object.values(itemMap).find(
    (i) => i.kind === 'pillar_shard' && i.realm === 'pillarCreation',
  );
  const board = { grid: initialGrid, shards: [], activatedShards: [] };
  const save = {
    ...raw,
    breakthrough: { previous: {}, pillarCreation: board },
    inventory: { ...raw.inventory, items: [{ name: shard.name, stacks: 1 }] },
  };
  const shards = initialGrid.slice(0, 2).map((cell) => {
    const match = /^(-?\d+)-(-?\d+)$/.exec(cell);
    return {
      shard: shard.name,
      pos: { x: Number(match[1]), y: Number(match[2]), rotation: 0 },
    };
  });
  assert.equal(
    previewPillar(save, { ...board, shards: shards.slice(0, 1) }).inventory
      .items.length,
    0,
  );
  assert.equal(previewPillar(save, { ...board, shards }), undefined);
  assert.equal(save.inventory.items[0].stacks, 1);
  const recorded = recordStart({ player: p, flags: {} });
  const orb = Object.values(itemMap).find(
    (item) => item.physicalStatChoiceAmount,
  );
  const flags = {
    ...recorded.flags,
    breakthroughbodyForgingMiddle: 1,
    [pillUsageFlag(orb.name)]: 1,
  };
  const earned = {
    ...p,
    physicalStats: {
      ...starting,
      eyes: starting.eyes + 1,
      muscles: starting.muscles + orb.physicalStatChoiceAmount,
    },
  };
  const advanced = {
    ...raw,
    player: { ...raw.player, player: earned },
    gameData: { ...raw.gameData, flags },
  };
  snapshot = advanced;
  const sections = render(true).split('<details>');
  assert.ok(
    sections
      .find((section) => section.includes('<span>Breakthroughs</span>'))
      ?.includes('Minor breakthroughs'),
  );
  const pills = sections.find((section) =>
    section.includes('<span>Pills</span>'),
  );
  assert.ok(pills?.includes(orb.name));
  assert.ok(!pills.includes('Minor breakthroughs'));
  snapshot = state;
  const first = initial(advanced);
  assert.equal(first.estimated, false);
  assert.equal(first.rows.length, 2);
  const moved = {
    ...first,
    base: { ...starting, eyes: starting.flesh, flesh: starting.eyes },
    rows: first.rows.map((r, i) => ({
      ...r,
      values: {
        ...r.values,
        eyes: 0,
        muscles: 0,
        meridians: i === 0 ? 1 : 0,
        dantian: i === 1 ? orb.physicalStatChoiceAmount : 0,
      },
    })),
  };
  const rebuilt = rebuild(advanced, first, moved);
  assert.deepEqual(rebuilt.errors, []);
  assert.equal(
    rebuilt.player.background[0],
    getStatBirthBackground(moved.base).name,
  );
  assert.equal(
    rebuilt.player.physicalStats.dantian,
    starting.dantian + orb.physicalStatChoiceAmount,
  );
  const reopened = initial({
    ...advanced,
    gameData: { ...advanced.gameData, flags: rebuilt.flags },
    player: { ...advanced.player, player: rebuilt.player },
  });
  assert.deepEqual(reopened.rows, moved.rows);
  assert.equal(reopened.estimatedSplit, false);
  const pillarCreation = { grid: ['0-0'], shards: [], activatedShards: [] };
  const coreFormation = { compressions: 9 };
  const coreGrant = resolveGrant(breakthroughMap.coreFormation[0], player, {
    ...state.breakthrough,
    coreFormation,
  });
  const previous = { ...state.breakthrough.previous, coreFormation: coreGrant };
  const pc = {
    ...state,
    player: {
      ...state.player,
      player: {
        ...adjustCharacterStats(player, coreGrant, 1),
        realm: 'pillarCreation',
      },
    },
    breakthrough: {
      ...state.breakthrough,
      previous,
      coreFormation,
      pillarCreation,
    },
  };
  snapshot = pc;
  const pcMarkup = render(true);
  assert.deepEqual(
    [...pcMarkup.matchAll(/<summary><span>([^<]+)<\/span>/g)].map((m) => m[1]),
    ['Background', 'Breakthroughs', 'Pills'],
  );
  assert.match(pcMarkup, /Core Formation/);
  assert.match(pcMarkup, /Condensation art/);
  assert.doesNotMatch(pcMarkup, /<legend>Pillar/);
  assert.match(pcMarkup, /background-color:#241e19/);
  const pcDraft = initial(pc);
  const pending = rebuild(pc, pcDraft, {
    ...pcDraft,
    bt: { ...pcDraft.bt, pillarCreation: { ...pillarCreation, grid: [] } },
  });
  assert.deepEqual(pending.bt.pillarCreation, pillarCreation);
  const pillarGrant = resolveGrant(
    breakthroughMap.pillarCreation[0],
    pc.player.player,
    pc.breakthrough,
  );
  snapshot = {
    ...pc,
    player: {
      ...pc.player,
      player: {
        ...adjustCharacterStats(pc.player.player, pillarGrant, 1),
        realm: 'lifeFlourishing',
      },
    },
    breakthrough: {
      ...pc.breakthrough,
      previous: { ...previous, pillarCreation: pillarGrant },
    },
  };
  assert.match(render(true), /<legend>Pillar/);
  snapshot = {
    ...pc,
    player: {
      ...pc.player,
      player: { ...pc.player.player, realm: 'qiCondensation' },
    },
  };
  assert.doesNotMatch(
    render(true),
    /Condensation art|Core Formation|<legend>Pillar/,
  );
  snapshot = state;
  const draft = initial(state);
  assert.deepEqual(draft.base, starting);
  assert.equal(draft.rows.length, 1);
  const next = {
    ...draft,
    child: childBackgrounds.at(-1),
    rows: [
      {
        ...draft.rows[0],
        values: { ...draft.rows[0].values, eyes: 0, flesh: 1 },
      },
    ],
    bt: {
      ...draft.bt,
      bodyForging: {
        forging: {
          count: 1,
          forgedStats: {
            ...body.forging.forgedStats,
            eyes: false,
            flesh: true,
          },
        },
      },
      qiCondensation: { art: { name: condensationArts[1].name } },
      previous: {
        ...draft.bt.previous,
        qiCondensation: { ...qi, name: condensationArts[1].artName },
      },
    },
  };
  const invalid = {
    ...draft,
    rows: draft.rows.map((r) => ({ ...r, values: { ...r.values, eyes: 2 } })),
  };
  assert.ok(rebuild(state, draft, invalid).errors.length);
  const result = rebuild(state, draft, next);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.flags[pillUsageFlag(pill.name)], 0);
  assert.deepEqual(result.bt.previous.bodyForging.physicalStats.flesh, 1);
  assert.deepEqual(
    result.bt.previous.qiCondensation.physicalStats,
    condensationArts[1].statChange,
  );
  let after = state;
  const api = {
    actions: {
      setModData: (modName, key, value) => {
        after = enhancedReducer(after, setModData({ modName, key, value }));
      },
    },
  };
  apply(api, state, result);
  assert.deepEqual(after.player.player, result.player);
  assert.deepEqual(after.mod, state.mod);
  assert.throws(() => apply(api, state, result), /Character changed/);
  assert.equal(modHooksRegistry.getHooks().onReduxAction.length, 0);
  const take = [{ name: startingTreasures[0].items[0].name, stacks: 1 }];
  const give = [{ name: startingTreasures[1].items[0].name, stacks: 1 }];
  assert.equal(
    exchangeItems({ ...state.inventory, items: [] }, take, give),
    undefined,
  );
  const exchange = exchangeItems(
    { ...state.inventory, items: take },
    take,
    give,
  );
  assert.deepEqual(
    exchange.items.map((i) => i.name),
    [give[0].name],
  );
  const reverse = rebuild(after, initial(after), draft);
  assert.deepEqual(reverse.errors, []);
  assert.deepEqual(reverse.player.physicalStats, player.physicalStats);
  assert.deepEqual(reverse.player.socialStats, player.socialStats);
  assert.deepEqual(reverse.player.background, player.background);
});
