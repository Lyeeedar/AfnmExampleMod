---
layout: default
title: Talisman
parent: Item Types
grand_parent: Item System
nav_order: 13
---

# Talisman Items

Combat accessories that provide buffs during battles.

## Interface

```typescript
interface TalismanItem extends ItemBase {
  kind: 'talisman';
  setBonus?: EquipmentSetBonus;
  buffs: { buff: Buff; buffStacks: Scaling }[];
}
```

## Properties

- **setBonus**: Optional cumulative equipment set rewards. See [Equipment Set Bonuses](../item-structure#equipment-set-bonuses).
- **buffs**: Array of buffs to apply during combat
- **buffStacks**: Uses Scaling to determine how many stacks to apply

## Example

```typescript
export const powerTalisman: TalismanItem = {
  kind: 'talisman',
  name: 'Power Talisman',
  description: 'Increases combat power.',
  icon: talismanIcon,
  stacks: 1,
  rarity: 'qitouched',
  realm: 'qiCondensation',
  buffs: [
    {
      buff: powerBuff,
      buffStacks: { value: 3, stat: undefined }
    }
  ]
};
```

## Build a barrier-focused talisman

To make a fighter rely on barrier, put `lifeToBarrier` in the `stats` of a buff in your talisman's `buffs` array. A positive value at combat setup leaves the wearer with one point of maximum health. Each point of maximum health reserved this way adds that much maximum barrier. The game captures the conversion rate at setup. Use `barrierBleedImmunity` with a positive value if you also want to prevent Barrier Bleed from bypassing the wearer's barrier.

For example, use these properties on the buff and grant one stack with `buffStacks` as shown above.

```typescript
stats: {
  lifeToBarrier: { value: 2, stat: undefined },
  barrierBleedImmunity: { value: 1, stat: undefined },
},
```

With 101 maximum health before reservation, the talisman leaves 1 maximum health and adds 200 maximum barrier. Lower the conversion rate to give the build less barrier or omit the immunity to allow Barrier Bleed through it. The conversion increases barrier capacity. If you want the wearer to start with extra barrier already in place, configure a buff effect that grants it and check the result at the start of a fight.

Register your `TalismanItem` with [`window.modAPI.actions.addItem`](../../concepts/modapi#items-and-equipment) and give the test character a way to obtain and equip it. See [Packaging & Testing](../../guides/packaging-testing) for the local test workflow.

## Enchantments

Talismans can be enchanted to modify their properties:

```typescript
interface TalismanEnchantment extends Enchantment {
  itemKind: 'talisman';
  combatStats: Partial<CombatStatsMap>;
  buffs?: { buff: Buff; buffStacks: Scaling }[];
}
```
