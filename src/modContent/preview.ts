import type {
  RootState,
  PlayerEntity,
  RequirementArgs,
  BreakthroughState,
  InventoryState,
  InventoryItemState,
  Breakthrough,
} from 'afnm-types';
import { game, exportsForGame } from './api';
export function args(
  player: PlayerEntity,
  breakthrough: BreakthroughState,
): RequirementArgs {
  return {
    player,
    breakthrough,
    get combatEntity() {
      return game.utils.createPlayerCombatEntity(player, breakthrough);
    },
    get craftingEntity() {
      return game.utils.createPlayerCraftingEntity(player, breakthrough);
    },
  };
}

export function eligible(
  definition: Breakthrough,
  player: PlayerEntity,
  bt: BreakthroughState,
) {
  const context = args(player, bt);
  return definition.requirements.every((test) => test(context).done);
}
export function resolveGrant(
  definition: Breakthrough,
  player: PlayerEntity,
  bt: BreakthroughState,
) {
  const { name, description, physicalStats, socialStats } =
    exportsForGame().utils.applyBreakthroughDynamicStats(
      definition,
      args(player, bt),
    );
  return { name, description, physicalStats, socialStats };
}
export function exchangeItems(
  inventory: InventoryState,
  take: InventoryItemState[],
  give: InventoryItemState[],
) {
  if (!take.length && !give.length) return inventory;
  const { itemsMatch, doRemoveItemBatch, doAddItemBatch } =
    exportsForGame().utils;
  const next = structuredClone(inventory);
  for (const entry of take) {
    if (
      !next.items.some(
        (item) => itemsMatch(item, entry) && item.stacks >= entry.stacks,
      )
    )
      return;
    doRemoveItemBatch(next, [entry]);
  }
  doAddItemBatch(next, give);
  return next;
}
export function previewPillar(
  state: RootState,
  layout: NonNullable<BreakthroughState['pillarCreation']>,
) {
  const { planPillarBoardEdit, simulateGrid, getPillarCreationStats } =
    exportsForGame().utils;
  const prior = state.breakthrough.pillarCreation;
  if (!prior) return;
  const edit = planPillarBoardEdit(
    prior,
    state.inventory.items,
    layout,
    state.gameData.flags,
  );
  if (!edit) return;
  const pillar = edit.payload.pillar;
  const positions = new Set<string>();
  const counts = new Map<string, number>();
  const placements: Parameters<typeof simulateGrid>[1] = [];
  for (const { shard: name, pos, variantIndex } of pillar.shards) {
    const shard = game.gameData.items[name];
    const cell = `${pos.x}-${pos.y}`;
    const count = (counts.get(name) ?? 0) + 1;
    if (
      shard?.kind !== 'pillar_shard' ||
      positions.has(cell) ||
      !pillar.grid.includes(cell) ||
      count > (shard.maxInstances ?? Infinity)
    )
      return;
    positions.add(cell);
    counts.set(name, count);
    placements.push({ shard, pos, variantIndex });
  }
  pillar.activatedShards = simulateGrid(
    pillar.grid,
    placements,
  ).activatedShards;
  const { stability, negativeStability } = getPillarCreationStats({
    ...state.breakthrough,
    pillarCreation: pillar,
  });
  const inventory = exchangeItems(
    state.inventory,
    edit.payload.consumed,
    edit.payload.returned,
  );
  if (!inventory) return;
  return { pillar, inventory, stability, negativeStability };
}
