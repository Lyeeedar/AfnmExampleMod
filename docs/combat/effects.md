---
layout: default
title: Effect Types
parent: Combat System
nav_order: 2
description: 'All available buff effect types with real examples'
---

# Effect Types

Buff effects define what happens when a buff triggers. All effects extend the `BaseBuff` interface and can have optional conditions and trigger keys.

## Base Effect Properties

### `condition`

Optional condition that must be met for the effect to trigger.

### `triggerKey`

Optional key used for triggered effects system.

## Damage Effects

### `damage`

Deals damage to the enemy. For a technique, set `canCrit: true` to let each hit roll for a critical hit even with a flat amount such as `amount: { value: 50, stat: undefined }`. Damage based on `power` or `artefactpower` remains eligible even with `canCrit: false`.

```typescript
{ kind: 'damage', amount: { value: 1, stat: 'power' }, hits: { value: 3, stat: undefined }, damageType: 'true', scalesCrit: true }
```

**Example from game:**

```typescript
// From a celestial technique
{
  kind: 'damage',
  amount: { value: 0.8, stat: 'power' },
  damageType: 'true'
}
```

### `damageSelf`

Deals damage to yourself. Use this effect to give a technique or buff a health cost that scales with a stat or condition. A positive fractional self-damage amount rounds up, so a scaled cost of 0.4 becomes 1 before defenses.

```typescript
{ kind: 'damageSelf', amount: { value: 0.03, stat: 'maxhp' }, damageType: 'true' }
```

**Example from Profane Exchange:**

```typescript
// Intercept effect that converts corruption into self-damage
{
  kind: 'damageSelf',
  amount: { value: 0.03, stat: 'maxhp', upgradeKey: 'hpCost' },
  damageType: 'true'
}
```

## Healing and Protection

### `consumeBarrier` and `consumeTempHp`

Use `consumeBarrier` to spend the technique user's barrier or `consumeTempHp` to spend temporary health. In a buff's [afterTechniqueEffects](buffs.md#aftertechniqueeffects), the buff holder pays instead. The game rounds the [Scaling](../concepts/scaling.md) amount down to whole points and takes at most what is available. A shortfall costs no HP and does not prevent later effects from running.

For example, put `{ kind: 'consumeBarrier', amount: { value: 20, stat: undefined } }` in a [technique's](techniques.md) `effects` to drain up to 20 barrier. A user with 12 barrier spends all 12.

### `heal`

Restores health.

```typescript
{ kind: 'heal', amount: { value: 0.25, stat: 'power' }, hits: { value: 2, stat: undefined } }
```

**Example from Restoring Fragrance:**

```typescript
// After-technique healing
{
  kind: 'heal',
  amount: { value: 0.25, stat: 'power', upgradeKey: 'power' }
}
```

### `syncPartyHp`

Redistributes health across the buff holder's combat party. The effect takes one snapshot of the party's average remaining HP percentage, giving each member equal weight regardless of max HP. It then uses that percentage of each living member's own max HP, rounded to the nearest HP, to calculate healing for members below the target and true self-damage for members above it. Defeated members with positive max HP contribute 0% to the average and stay defeated. The effect has no amount to configure and does nothing for a fighter outside a party.

Use `afnm-types@0.7.25` to type-check this effect. See [Keeping Dependencies Compatible](../guides/project-setup.md#keeping-dependencies-compatible).

To share the cost of keeping an injured ally alive after each technique, put the effect in the buff's [`afterTechniqueEffects`](buffs.md#aftertechniqueeffects) and apply that buff with `buffSelf` in a [registered technique](techniques.md#stances-and-styles).

```typescript
afterTechniqueEffects: [{ kind: 'syncPartyHp' }],
```

For example, two members at 80% and 20% HP get a 50% target. Test with a party whose members have different max HP to see how the same percentage translates into different HP adjustments.

### `barrier`

Grants barrier (damage absorption). When balancing a barrier-granting technique or a buff that lowers `stats.maxbarrier`, test any combination that pushes the recipient's effective max barrier below zero. A deeper deficit reduces barrier gained from the effect and can stop all gains. It also makes existing barrier decay faster when the holder uses a technique.

```typescript
{ kind: 'barrier', amount: { value: 0.9, stat: 'power' }, hits: { value: 1, stat: undefined } }
```

**Parameters:**

- **`hits.value`** — Number of barrier applications.
- **`hits.stat`** — Stat to scale the number of hits from.
- **`hits.increment`** — For multiple hits: each subsequent hit costs this many more stacks of the scaling buff. The first hit costs nothing extra, the second costs `increment`, the third costs `2 * increment`, etc. The scaling buff is consumed as hits are applied. Used by techniques like Zephyr Ward to make barrier stacks progressively more expensive.
- **`hits.additiveEqn`** — Expression added to each hit's scaling value.
- **`hits.scaling`** — Buff name to scale the number of hits from.
- **`hits.buff`** — Buff reference for the scaling buff.

**Example from Advancing Fist:**

```typescript
{
  kind: 'barrier',
  amount: { value: 0.9, stat: 'power', upgradeKey: 'barrier' }
}
```

### `repair`

Restores health to barrier-type buffs that have taken damage.

```typescript
{
  kind: 'repair',
  amount: { value: 0.5, stat: 'power' },
  group: 'shield',
  rule: 'lowestHealth'
}
```

**Parameters:**

- **`group`** — Selects which buffs to repair. Matched against the buff's `name`, `buffType`, or any flag set on it (same matching rules as `modifyBuffGroup`).
- **`rule`** — `'all'` repairs every matching buff; `'lowestHealth'` targets the most damaged one; `'highestHealth'` targets the least damaged.

**Example — repair the most damaged shield buff:**

```typescript
{
  kind: 'repair',
  amount: { value: 0.3, stat: 'power' },
  group: 'shield',
  rule: 'lowestHealth'
}
```

## Buff Management

### `buffSelf`

Grants a buff to yourself.

```typescript
{ kind: 'buffSelf', amount: { value: 2, stat: undefined }, buff: targetBuff, silent: true, hideBuff: true }
```

When `buff` is `{ kind: 'triggerSource' }`, the buff resolves to the triggering buff -- the buff whose `triggeredBuffEffects` or `onXxxEffects` hook is currently executing. This is only meaningful inside a deferred effect chain (see `defer` below), where the outer buff that was originally triggered is passed through as the `triggeringBuff`.

### `consumeSelf`

Removes a buff from yourself.

```typescript
{
  kind: 'consumeSelf',
  amount: { value: 1, stat: undefined },
  buff: 'self' // Can be a Buff object, string name, or 'self' to reference the current buff
}
```

Using `'self'` as the buff name is shorthand for consuming the buff that is currently executing its effects.

### `buffTarget`

Gives a buff to the enemy.

```typescript
{
  kind: 'buffTarget',
  amount: { value: 3, stat: undefined },
  buff: debuffBuff
}
```

**`initialState`** — Seeds the created buff's `internalState` at application time. Each key is evaluated in the applier's variable scope, so apply-time values like absorbed damage can be captured into the debuff.

```typescript
// Seed the debuff with the applier's current power
{
  kind: 'buffTarget',
  amount: { value: 1, stat: undefined },
  buff: debuffBuff,
  initialState: {
    stored: { value: 1, stat: 'power' }  // evaluates in applier's scope
  }
}
```

This mirrors the `initialState` field already available on `buffSelf`.

### `consumeTarget`

Removes a buff from the enemy.

```typescript
{
  kind: 'consumeTarget',
  amount: { value: 2, stat: undefined },
  buff: enemyBuff
}
```

## Stack Manipulation

### `add`

Adds or removes stacks from the current buff.

```typescript
{
  kind: 'add',
  amount: { value: -1, stat: undefined } // Remove 1 stack
}
```

**Example from Moonchill:**

```typescript
// Consume 1 stack after each technique
{
  kind: 'add',
  amount: { value: -1, stat: undefined }
}
```

### `multiply`

Multiplies the current stack count by the given amount. The result is floored to the nearest integer.

```typescript
{
  kind: 'multiply',
  amount: { value: 2, stat: undefined } // Double stacks (multiply by 2)
}
```

**Stack-decay use case:** A negative multiply amount floors the stacks in place, producing a gradual decay without removing the buff. For example, `amount: { value: -0.5 }` halves the stacks each trigger (4 → 2 → 1 → 0):

```typescript
{
  kind: 'multiply',
  amount: { value: -0.5, stat: undefined } // Halve stacks; floored so 1 → 0 rather than removing the buff
}
```

### `negate`

Removes all stacks of the current buff, deleting the buff entirely.

```typescript
{
  kind: 'negate',
}
```

### `defer`

By default, `defer` waits until the current effect chain finishes. In [`onRoundStartEffects`](triggers.md#onroundstarteffects), set `scope: 'roundStart'` to wait until all round-start buffs for that entity have run. Use this when a follow-up needs to include stacks granted by other round-start buffs. Outside a round-start batch this setting falls back to the current effect chain. Deferred effects run in FIFO order, after all currently queued effect resolutions finish. Effects that trigger inside a deferred scope are added to the same FIFO queue and run after the current entry.

```typescript
{
  kind: 'defer',
  effects: []
}
```

**Example -- delay a follow-up damage effect until the current buff application resolves:**

```typescript
{
  kind: 'defer',
  effects: [
    {
      kind: 'damage',
      amount: { value: 0.5, stat: 'power' },
      damageType: 'true'
    }
  ]
}
```

**Use case**: Breaking circular trigger chains where buff A triggers buff B, but buff B triggering back to buff A would cause an infinite loop. Deferred effects run after the current resolution scope clears, so the recursion guard has already reset by the time the deferred effect fires. See also `triggeringBuff` in Triggers for passing the original trigger context through the deferred chain.

### `mergeSelf` (technique effect)

Combines multiple stacks from one buff into fewer stacks of another buff. Unlike `convertSelf` which transfers stacks one-for-one, `mergeSelf` condenses a ratio of source stacks into target stacks.

```typescript
{
  kind: 'mergeSelf',
  source: sourceBuff, // Buff whose stacks are consumed
  sourceStacks: { value: 2, stat: undefined },
  target: targetBuff,
  targetStacks: { value: 1, stat: undefined }
}
```

**Example — condense 2 source stacks into 1 target stack:**

```typescript
{
  kind: 'mergeSelf',
  source: sourceBuff,
  sourceStacks: { value: 2, stat: undefined },
  target: condensingBuff,
  targetStacks: { value: 1, stat: undefined }
}
```

**Use case**: Efficiency mechanics where lower-tier resource buffs are consolidated into higher-tier forms. For example, a technique that generates multiple weak stacks which should be merged into a single stronger stack rather than accumulating separately.

## Advanced Effects

### `convertSelf`

Converts stacks of one buff into stacks of another buff, one-for-one. Unlike `mergeSelf`, this transfers all available stacks at the point of execution rather than merging by a ratio.

```typescript
{
  kind: 'convertSelf',
  source: sourceBuff,  // Buff to take stacks from
  target: targetBuff,  // Buff to add stacks to
  amount: { value: 1, stat: undefined } // Stacks to convert per application
}
```

**Example — inscription upgrade chain (used in `onRoundEffects`):**

```typescript
{
  kind: 'convertSelf',
  source: baseInscription,
  target: forbiddenInscription,
  amount: { value: 1, stat: undefined },
}
```

**Use case**: Escalating resource mechanics where lower-tier buffs automatically promote to higher-tier versions at the end of each round.

### `setState`

Sets or increments a named state variable that persists for the duration of combat. State variables can be read in conditions using their key name.

```typescript
{ kind: 'setState', key: 'variableName', value: { value: 1, stat: undefined }, mode: 'add' }
```

**Example — counting triggers this technique:**

```typescript
// In triggeredBuffEffects — increment counter each time a trigger fires
{
  kind: 'setState',
  key: 'triggersThisTechnique',
  value: { value: 1, stat: undefined },
  mode: 'add',
}

// Reset counter after processing
{
  kind: 'setState',
  key: 'triggersThisTechnique',
  value: { value: 0, stat: undefined },
  mode: 'set',
}
```

Reading the variable in a condition:

```typescript
condition: {
  kind: 'condition',
  condition: 'triggersThisTechnique > 0',
}
```

**Use case**: Tracking counts or flags within a single combat session that drive conditional effects, such as "if this buff triggered more than twice this technique, deal bonus damage."

### `trigger`

Triggers custom events for other systems.

```typescript
{ kind: 'trigger', triggerKey: 'customEvent', amount: { value: 1, stat: undefined }, triggerTooltip: 'Explanation of what this trigger does' }
```

### `cleanseToxicity`

Removes or adds toxicity.

```typescript
{
  kind: 'cleanseToxicity',
  amount: { value: 10, stat: undefined } // Positive removes, negative adds
}
```

### `restoreDroplets`

Restores qi droplets to the entity, up to a per-combat limit and the entity's maximum. The effect is suppressed if `dropletsDisabled` is set in the variable scope (see the [Flags](../concepts/flags) docs).

```typescript
{
  kind: 'restoreDroplets',
  amount: { value: 3, stat: undefined },
  perCombatLimit: 3  // Total droplets this entity may recover per combat
}
```

**Parameters:**

- **`amount`** — Number of droplets to restore. Capped by `perCombatLimit` minus droplets already restored this combat, and by the gap between current and maximum qi droplets.
- **`perCombatLimit`** — Total droplets this entity may recover through all `restoreDroplets` effects combined, per combat. The counter is shared across buffs and techniques that both use this effect.

**Example — restore 3 droplets at the start of a round, only if none were spent that round:**

```typescript
{
  kind: 'restoreDroplets',
  condition: {
    kind: 'condition',
    condition: 'dormant == 1 && qiDroplets == 0',
  },
  amount: { value: 3, stat: undefined },
  perCombatLimit: 3,
  cantUpgrade: true,
}
```

This pattern uses a state variable (`dormant`) set on round start to detect a no-spend round, and the `condition` gate ensures the effect only fires when the entity ended the round with zero droplets. Because `perCombatLimit` is shared, multiple restoration effects in the same combat accumulate against the same counter.

**Use case**: Recovery mechanics that reward not spending qi droplets, or techniques that replenish the droplet resource for depleted cultivators. Set `dropletsDisabled: 1` in a flag or condition to suppress all droplet restoration on an entity.

### `modifyBuffGroup`

Modifies all buffs of a specific group.

```typescript
{ kind: 'modifyBuffGroup', group: 'celestial', amount: { value: 1, stat: undefined }, mode: 'all' }
```

**`mode`** — Controls which matching buffs are affected:
- `'all'` (default): affects every matching buff
- `'highest'`: affects the matching buff with the most stacks
- `'lowest'`: affects the matching buff with the fewest stacks
- `'random'`: affects one randomly chosen matching buff

### `consumeInventoryItem`

Consumes an item from the player's inventory. The effect silently does nothing if the item is not present.

```typescript
{
  kind: 'consumeInventoryItem',
  itemName: 'Qi Replenishing Pill', // Exact display name of the item
  amount: { value: 1, stat: undefined }
}
```

**Use case**: Equipment or mount effects that deplete consumable items as part of their activation (for example, a mount that burns a special pill each round to provide its bonus).

### `permanentStatChange`

Permanently modifies a physical or social statistic on the player. The change takes effect after combat ends. The amount is floored to an integer.

Only applies when the technique is used by the player — enemy techniques with this effect kind are ignored.

```typescript
{
  kind: 'permanentStatChange',
  stat: 'muscles',            // Any PhysicalStatistic or SocialStatistic
  amount: { value: 5, stat: undefined }
}
```

**Valid `stat` values:**

Physical statistics:
- `'flesh'` — Max Health and Barrier Effectiveness
- `'muscles'` — Power and Qi Intensity
- `'meridians'` — Qi Control and Artefact Power
- `'dantian'` — Max Barrier, Max Qi Pool, and Qi Absorption
- `'digestion'` — Toxicity Resistance and Item Effectiveness
- `'eyes'` — Critical Chance and Critical Multiplier

Social statistics:
- `'charisma'` — Presence and shop prices
- `'battlesense'` — Stance count and stance-switch power bonus
- `'craftskill'` — Qi Control and Qi Intensity bonus
- `'artefactslots'` — Number of equippable artefacts
- `'talismanslots'` — Number of equippable talismans
- `'condenseEfficiency'` — Qi to Qi Droplet conversion rate
- `'pillsPerRound'` — Items usable per combat round
- `'age'` — Current age
- `'lifespan'` — Maximum lifespan

**Use case**: Combat consumables that permanently enhance the player's physical or social attributes when used during a fight.

**Example — a pill that permanently boosts muscles by 1:**

```typescript
{
  kind: 'permanentStatChange',
  stat: 'muscles',
  amount: { value: 1, stat: undefined }
}
```

### `scalesCrit` — Crit Eligibility Without Power Scaling

For technique damage, see [`canCrit`](#damage). By default, a buff damage effect only rolls crit (and applies the buff's `statChanges.overcrit` re-roll chain) when `amount.stat` is `power` or `artefactpower`. The `scalesCrit` flag lets damage that uses a custom `eqn` opt into crit without reapplying power-scaled boosts that already affected the original hit.

```typescript
// Stored-damage release: full value already computed, opt into crit only
{
  kind: 'damage',
  amount: {
    value: 1,
    stat: undefined,
    eqn: 'storedDamage', // pre-computed; do not re-apply power scaling
  },
  scalesCrit: true, // roll crit using player's critChance/overcrit stats
}
```

**Use case**: Effects like Sinew-Bound Wraps that store a portion of a hit's damage and release it later. The stored value is already the final damage — applying power-scaled boosts a second time would double-count them. Setting `scalesCrit: true` lets the stored damage still benefit from the player's crit investment without inflating the base amount.

## Scaling System

All effects use the **[Scaling](../concepts/scaling)** interface for amount calculations:

```typescript
interface Scaling {
  value: number; // Base value
  stat: CombatStatistic | undefined; // Supply undefined for a flat amount
  scaling?: string; // Custom scaling variable (e.g. 'stacks', a buff name)
  eqn?: string; // Expression multiplied onto the result
  additiveEqn?: string; // Expression added to the result (after eqn multiplication)
  max?: Scaling; // Maximum value cap
  upgradeKey?: string; // Reference for upgrades
}
```

The `eqn` field enables complex calculations within the scaling value itself. For example, the Meteor buff uses `eqn` to scale its damage with the meteor's current mass:

```typescript
{
  kind: 'damage',
  amount: {
    value: 3,
    stat: 'power',
    eqn: '1 + (state.mass * 0.2)',  // Base 3x power, plus 20% per mass
  },
}
```

See the [Scaling](../concepts/scaling) docs for the full formula and all available scaling patterns.

### Common Scaling Patterns

**Power Scaling:**

```typescript
amount: { value: 1.2, stat: 'power' }
```

**Stack Scaling:**

```typescript
amount: { value: 0.1, stat: 'power', scaling: 'stacks' }
```

**Percentage of Max HP:**

```typescript
amount: { value: 0.05, stat: 'maxhp' }
```

**Capped Scaling:**

```typescript
amount: {
  value: 0.05,
  stat: 'power',
  scaling: 'stacks',
  max: { value: 1, stat: 'power' }
}
```

## Element Resistance and Amplification

Choose the schools in [Technique.type](techniques.md#hybrid-techniques) to control which resistances affect a hit. A single-school technique uses that school's resistance. A hybrid technique gives each of its schools an equal share of the hit, so the effective resistance is the average of the individual resistances after applying the positive cap to each:

- **Positive resistance** reduces incoming damage, capped at 90% reduction. For example, 50% resistance multiplies damage by 0.5.
- **Negative resistance** amplifies incoming damage with no lower cap. For example, -20% resistance multiplies damage by 1.2.

```typescript
// Example: target has 30% Blossom resistance
// A Blossom technique dealing 100 damage would deal 70 damage

// Example: target has -15% Blood resistance (vulnerable to blood)
// A Blood technique dealing 100 damage would deal 115 damage
// A Blossom/Blood hybrid against both resistances would deal 93 damage
// (average resistance 7.5%, so 92.5 rounds up)
```

This applies only when the technique has element types set. Techniques with no element type skip resistance checks entirely.

## Damage Types

Special damage types bypass certain protections:

### `'true'`

Ignores both barrier and defense.

### `'corrupt'`

Ignores defense but not barrier.

### `'disruption'`

Only affects barrier, not health.

### `restoreDroplets`

Restores Qi Droplets to the entity, capped by the entity's missing droplets and optionally by a per-combat limit shared with other restoration sources.

\`\`\`typescript
{
  kind: 'restoreDroplets',
  amount: { value: 3, stat: undefined },
  perCombatLimit?: number,
}
\`\`\`

**Parameters:**

- **`amount`** — Number of droplets to restore. Capped by `maxqiDroplets - stats.qiDroplets`.
- **`perCombatLimit`** — Optional total droplets this entity may recover per combat through restoration effects. Multiple `restoreDroplets` effects share a `restoredQiDroplets` counter on the entity; the cap is enforced by subtracting the counter from the limit. When omitted, no per-combat cap applies.

**Example:**

\`\`\`typescript
// Restore up to 3 droplets per combat (shared cap)
{
  kind: 'restoreDroplets',
  amount: { value: 3, stat: undefined },
  perCombatLimit: 3,
}
// Unlimited restoration per combat
{
  kind: 'restoreDroplets',
  amount: { value: 1, stat: undefined },
  // perCombatLimit omitted
}
\`\`\`

## Condition Examples

### Multiple Hits with Scaling

```typescript
{
  kind: 'damage',
  amount: { value: 0.3, stat: 'power' },
  hits: {
    value: 0.5, // 1 hit per 2 stacks
    stat: undefined,
    scaling: 'bloodCorruption',
    max: { value: 3, stat: undefined } // Max 3 hits
  }
}
```

### Conditional Effects

```typescript
{
  kind: 'heal',
  amount: { value: 0.2, stat: 'power' },
  condition: {
    kind: 'hp',
    percentage: 50,
    mode: 'less'
  }
}
```

### Chance-Based Effects

```typescript
{
  kind: 'buffSelf',
  buff: shieldBuff,
  amount: { value: 1, stat: undefined },
  condition: {
    kind: 'chance',
    percentage: 25
  }
}
```
