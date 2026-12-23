import type {
  PlayerEntity,
  RootState,
  PhysicalStatistic,
  Background,
  ConsumablePillItem,
} from 'afnm-types';
import { supportsProgression } from './api';
export const game = window.modAPI;
export function rules() {
  if (!supportsProgression(game))
    throw Error('Update the game to use character progression tools.');
  return game.progression;
}
export type StartingStats = PlayerEntity['physicalStats'];
export const total = (values: StartingStats) =>
  rules().stats.reduce((n, k) => n + values[k], 0);
export function numbers(fn: (stat: PhysicalStatistic) => number) {
  const result = { ...rules().initialStats };
  for (const k of rules().stats) result[k] = fn(k);
  return result;
}
const key = (k: PhysicalStatistic) => 'respecStarting_' + k;
export function remember(flags: Record<string, number>, base: StartingStats) {
  for (const k of rules().stats) flags[key(k)] = base[k];
}
export const used = (pill: ConsumablePillItem) =>
  rules().pillUsageFlag(pill.name);
export const childhood = (p: PlayerEntity) =>
  game.gameData.backgrounds.child.find((b) => p.background.includes(b.name));
function beforeBackground(p: PlayerEntity, child?: Background) {
  const treasure = game.gameData.startingTreasures.find((t) =>
    p.background.includes(t.name),
  );
  return numbers(
    (k) =>
      p.physicalStats[k] -
      (child?.physicalStats?.[k] ?? 0) -
      (treasure?.physicalStats?.[k] ?? 0),
  );
}
export function recordStart(p: PlayerEntity, flags: Record<string, number>) {
  const base = beforeBackground(p, childhood(p));
  if (
    rules().remainingStatPoints(base) >= 0 &&
    p.background.includes(rules().birthName(base))
  )
    remember(flags, base);
}

// Find a legal starting spread that accounts for the saved birth and earned points.
// Prefer exact totals. Keep excess, unclassified rewards on their original stats.
function infer(pool: StartingStats, birth: string, earned: number) {
  const {
    stats,
    initialStats,
    adjustStartingStat,
    birthName,
    remainingStatPoints,
  } = rules();
  const target = total(pool) - earned;
  let best: StartingStats | undefined;
  function visit(i: number, current: StartingStats): boolean {
    if (total(current) > target) return false;
    if (i === stats.length) {
      if (birthName(current) !== birth) return false;
      if (
        !best ||
        total(current) > total(best) ||
        (total(current) === total(best) &&
          remainingStatPoints(current) < remainingStatPoints(best))
      )
        best = current;
      return total(best) === target && remainingStatPoints(best) === 0;
    }
    const k = stats[i];
    while (current[k] <= pool[k]) {
      if (visit(i + 1, current)) return true;
      const next = adjustStartingStat(current, k, 1);
      if (next === current) break;
      current = next;
    }
    return false;
  }
  visit(0, initialStats);
  return best;
}
export const allocationKey = (label: string, k: PhysicalStatistic) =>
  'respec:' + label + ':' + k;
export interface Allocation {
  source: 'minor' | 'pill' | 'orb';
  label: string;
  values: StartingStats;
  pills?: ConsumablePillItem[];
}
export function allocations(state: RootState) {
  const { stats, remainingStatPoints } = rules();
  const p = state.player.player,
    flags = state.gameData.flags;
  // The game prepares slots in the current realm before the breakthrough is earned.
  const { realms } = rules();
  const completed = realms.filter(
    (realm, i) =>
      i < realms.indexOf(p.realm) && !!state.breakthrough.previous[realm],
  );
  const pool = beforeBackground(p, childhood(p));
  for (const realm of completed) {
    const reward = state.breakthrough.previous[realm];
    for (const k of rules().stats) pool[k] -= reward?.physicalStats[k] ?? 0;
  }
  const groups = new Map<string, ConsumablePillItem[]>();
  const rows: Allocation[] = [];
  const choices: { label: string; count: number; source: 'minor' | 'orb' }[] =
    [];
  for (const item of Object.values(game.gameData.items)) {
    if (item.kind !== 'pill' || item.pillKind !== 'consumable') continue;
    const n = flags[used(item)] ?? 0;
    if (item.physicalStatChoiceAmount && n)
      choices.push({
        source: 'orb',
        label: item.name,
        count: n * item.physicalStatChoiceAmount,
      });
    for (const k of rules().stats) pool[k] -= n * (item.physicalStats[k] ?? 0);
    if (item.consumptionGroup) {
      const group = groups.get(item.consumptionGroup) ?? [];
      group.push(item);
      groups.set(item.consumptionGroup, group);
    }
  }
  for (const [label, group] of groups) {
    const pills = stats
      .map((k) =>
        group.find(
          (item) =>
            (item.physicalStats[k] ?? 0) > 0 &&
            Object.keys(item.physicalStats).length === 1,
        ),
      )
      .filter((pill) => pill !== undefined);
    if (pills.length !== stats.length) continue;
    const values = numbers((k) => flags[used(pills[stats.indexOf(k)])] ?? 0);
    if (total(values)) rows.push({ label, values, pills, source: 'pill' });
  }
  const minors = rules().minorPoints(flags);
  if (minors)
    choices.unshift({
      source: 'minor',
      label: 'Minor breakthroughs',
      count: minors,
    });
  const earned = choices.reduce((n, c) => n + c.count, 0);
  const birth = rules().birthNames.find((b) => p.background.includes(b));
  const recorded = numbers((k) => flags[key(k)]);
  const known = remainingStatPoints(recorded) >= 0;
  const base = known
    ? recorded
    : birth
      ? infer(pool, birth, earned)
      : undefined;
  const spare = numbers(
    (k) => pool[k] - (base?.[k] ?? rules().initialStats[k]),
  );
  const available = total(spare);
  let estimatedSplit = false;
  if (stats.every((k) => spare[k] >= 0) && available >= earned) {
    const saved = choices.map((c) =>
      numbers((k) => flags[allocationKey(c.label, k)] ?? 0),
    );
    const reuse =
      saved.every(
        (row, i) =>
          total(row) <= choices[i].count && stats.every((k) => row[k] >= 0),
      ) &&
      stats.every(
        (k) => saved.reduce((sum, row) => sum + row[k], 0) <= spare[k],
      );
    if (reuse)
      for (const row of saved) for (const k of stats) spare[k] -= row[k];

    for (const [i, c] of choices.entries()) {
      const prior = reuse ? saved[i] : numbers(() => 0);
      let remaining = c.count - total(prior);
      if (remaining) estimatedSplit = true;
      const values = numbers((k) => {
        const n = Math.min(spare[k], remaining);
        spare[k] -= n;
        remaining -= n;
        return n + prior[k];
      });
      rows.push({ label: c.label, values, source: c.source });
    }
  }
  return {
    base,
    rows,
    birth,
    completed,
    estimated: !known,
    estimatedSplit,
    unassigned: available !== earned || stats.some((k) => spare[k] < 0),
    earned,
  };
}
