import { physicalStatistics as stats, physicalStatToName } from 'afnm-types';
import { game, exportsForGame } from './api';
import {
  eligible,
  previewPillar,
  resolveGrant,
  exchangeItems,
} from './preview';
import type { RootState, ModReduxAPI, PhysicalStatistic } from 'afnm-types';
import {
  allocationKey,
  allocations,
  childhood,
  remember,
  total,
  used,
} from './allocation';
const t = game.utils?.t;
export function initial(state: RootState) {
  const allocation = allocations(state);
  return {
    ...allocation,
    treasure: game.gameData.startingTreasures.find((t) =>
      state.player.player.background.includes(t.name),
    ),
    child: childhood(state.player.player),
    bt: state.breakthrough,
  };
}
export type Draft = ReturnType<typeof initial>;
export const paths = (k: PhysicalStatistic) =>
  Object.keys(game.gameData.forgedStats[k].paths);
export const arts = () =>
  Object.values(game.gameData.items).filter(
    (item) => item.kind === 'condensation_art',
  );
export function rebuild(state: RootState, start: Draft, d: Draft) {
  const old = state.player.player;
  const { remainingStatPoints, adjustCharacterStats: adjustStats } =
    exportsForGame().utils;
  let player = {
    ...old,
    background: [...old.background],
    physicalStats: { ...old.physicalStats },
    socialStats: { ...old.socialStats },
  };
  const flags = { ...state.gameData.flags };
  const { completed } = start;
  const bt = { ...start.bt, previous: { ...start.bt.previous } };
  for (const realm of completed) delete bt.previous[realm];
  if (completed.includes('bodyForging')) bt.bodyForging = d.bt.bodyForging;
  if (completed.includes('meridianOpening'))
    bt.greaterMeridianOpening = d.bt.greaterMeridianOpening;
  if (completed.includes('qiCondensation'))
    bt.qiCondensation = d.bt.qiCondensation;
  if (completed.includes('pillarCreation'))
    bt.pillarCreation = d.bt.pillarCreation;
  if (completed.includes('lifeFlourishing'))
    bt.lifeFlourishing = d.bt.lifeFlourishing;
  const errors: string[] = [];
  if (start.base && d.base && start.birth) {
    if (!(remainingStatPoints(d.base) >= 0))
      throw Error(t('Invalid starting stats', {}, 'respec'));
    for (const k of stats) player.physicalStats[k] += d.base[k] - start.base[k];
    player.background[player.background.indexOf(start.birth)] =
      exportsForGame().utils.getStatBirthBackground(d.base).name;
    remember(flags, d.base);
  }
  if (start.child && d.child && start.child !== d.child) {
    player = adjustStats(adjustStats(player, start.child, -1), d.child, 1);
    player.background[player.background.indexOf(start.child.name)] =
      d.child.name;
  }
  d.rows.forEach(({ values, label, pills }, i) => {
    const before = start.rows[i].values;
    if (total(values) !== total(before))
      errors.push(
        t('Allocate all points for {name}.', { name: t(label) }, 'respec'),
      );
    stats.forEach((k, j) => {
      if (!Number.isInteger(values[k]) || values[k] < 0)
        throw Error(t('Invalid allocation', {}, 'respec'));
      player.physicalStats[k] +=
        (values[k] - before[k]) * (pills?.[j].physicalStats[k] ?? 1);
      if (!pills) flags[allocationKey(label, k)] = values[k];
      if (pills) {
        if (values[k] > pills[j].max)
          errors.push(
            t(
              'Pill limit exceeded for {name}.',
              {
                name: t(physicalStatToName[k], {}, 'physicalStat'),
              },
              'respec',
            ),
          );
        if (values[k] !== before[k]) flags[used(pills[j])] = values[k];
      }
    });
  });
  const forge = bt.bodyForging?.forging,
    opening = bt.greaterMeridianOpening;
  if (
    completed.includes('bodyForging') &&
    forge &&
    stats.filter((k) => forge.forgedStats[k]).length !==
      start.bt.bodyForging?.forging?.count
  )
    errors.push(t('Keep the same number of forgings.', {}, 'respec'));
  if (
    opening &&
    forge &&
    stats.some((k) => opening.opened[k] && !forge.forgedStats[k])
  )
    errors.push(t('Keep awakened stats forged.', {}, 'respec'));
  if (opening && opening !== start.bt.greaterMeridianOpening) {
    if (
      Object.keys(opening.opened).length !==
      start.bt.greaterMeridianOpening?.count
    )
      errors.push(t('Keep the same number of awakenings.', {}, 'respec'));
    for (const k of stats) {
      const path = opening.opened[k];
      if (path && (!forge?.forgedStats[k] || !paths(k).includes(path)))
        errors.push(
          t(
            'Invalid awakening for {name}.',
            {
              name: t(physicalStatToName[k], {}, 'physicalStat'),
            },
            'respec',
          ),
        );
    }
  }
  let inventory = state.inventory;
  if (bt.pillarCreation && bt.pillarCreation !== start.bt.pillarCreation) {
    const pillar = bt.pillarCreation;
    const preview = previewPillar(state, pillar);
    if (!preview)
      throw Error(
        t('Check pillar capacity and available shards.', {}, 'respec'),
      );
    inventory = preview.inventory;
    bt.pillarCreation = preview.pillar;
    if (player.currentPillarLayout) {
      const current = {
        ...player.currentPillarLayout,
        layout: { grid: pillar.grid, shards: pillar.shards },
      };
      player.currentPillarLayout = current;
      player.storedPillarLayouts = player.storedPillarLayouts?.map((l) =>
        l.id === current.id ? current : l,
      );
    }
  }
  if (start.treasure && d.treasure && start.treasure !== d.treasure) {
    const describe = ({ name, stacks }: { name: string; stacks?: number }) => ({
      name,
      stacks: stacks ?? 1,
    });
    const exchanged = exchangeItems(
      inventory,
      start.treasure.items.map(describe),
      d.treasure.items.map(describe),
    );
    if (!exchanged)
      errors.push(
        t(
          'Place the original, unmodified starting treasure in your inventory before exchanging it.',
          {},
          'respec',
        ),
      );
    else {
      inventory = exchanged;
      player.background[player.background.indexOf(start.treasure.name)] =
        d.treasure.name;
      player = adjustStats(
        adjustStats(player, start.treasure, -1),
        d.treasure,
        1,
      );
    }
  }
  // Remove recorded grants in reverse order, then resolve the live definitions
  // in levelling order. Preserve historical rewards for missing definitions.

  for (const realm of [...completed].reverse()) {
    const prior = start.bt.previous[realm];
    if (prior) player = adjustStats(player, prior, -1);
  }

  for (const realm of completed) {
    const prior = start.bt.previous[realm],
      chosen = d.bt.previous[realm];
    if (!prior || !chosen)
      throw Error(t('Missing breakthrough history', {}, 'respec'));
    const def = game.gameData.breakthroughs[realm].find(
      (b) => b.name === chosen.name,
    );
    if (!def && chosen.name !== prior.name)
      throw Error(
        t('Unknown breakthrough: {name}', { name: t(chosen.name) }, 'respec'),
      );
    const before = { ...player, realm };
    const check =
      realm === 'pillarCreation'
        ? bt.pillarCreation !== start.bt.pillarCreation
        : chosen.name !== prior.name && realm !== 'qiCondensation';
    if (def && check && !eligible(def, before, bt))
      errors.push(
        t('Requirements unmet for {name}.', { name: t(def.name) }, 'respec'),
      );
    const reward = def
      ? {
          ...resolveGrant(def, before, bt),
          breakthroughMonth: prior.breakthroughMonth,
        }
      : prior;
    bt.previous[realm] = reward;
    player = adjustStats(player, reward, 1);
  }
  if (game.utils.getLifeSpan(player, bt) <= player.socialStats.age)
    errors.push(t('This lifespan would be too short.', {}, 'respec'));
  if (player.qiDroplets !== undefined)
    player.qiDroplets = Math.min(
      player.qiDroplets,
      game.utils.getMaxQiDroplets(player, bt),
    );
  const maxHp = exportsForGame().utils.getOutOfCombatMaxHp(
    player,
    state.characters,
    bt,
  );
  player.hp = old.injured ? Math.min(old.hp, maxHp) : maxHp;
  return { player, bt, inventory, flags, errors };
}

export function apply(
  api: ModReduxAPI,
  state: RootState,
  result: ReturnType<typeof rebuild>,
) {
  if (result.errors.length) throw Error(result.errors.join(' '));
  let applied = false;
  const modName = 'respec-character';
  // The synchronous hook exists for this dispatch alone. A stale draft cannot replace a newer save.
  const unsubscribe = game.hooks.onReduxAction((_type, before, after) => {
    if (after.mod.data[modName]?.apply !== true) return after;
    if (
      before.player.player !== state.player.player ||
      before.breakthrough !== state.breakthrough ||
      before.inventory !== state.inventory ||
      before.gameData.flags !== state.gameData.flags ||
      before.combat.playerState ||
      before.crafting.progressState
    )
      return { ...after, mod: before.mod };
    applied = true;
    return {
      ...after,
      mod: before.mod,
      player: { ...after.player, player: result.player },
      breakthrough: result.bt,
      inventory: result.inventory,
      gameData: { ...after.gameData, flags: result.flags },
    };
  });
  try {
    api.actions.setModData(modName, 'apply', true);
  } finally {
    unsubscribe();
  }
  if (!applied)
    throw Error(
      t('Character changed. Reopen the editor and try again.', {}, 'respec'),
    );
}
