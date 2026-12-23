---
layout: default
title: Scaling System
parent: Core Concepts
nav_order: 2
description: 'Mathematical foundations for dynamic values in AFNM'
---

# Scaling System

## Introduction

The Scaling system is the mathematical engine that powers all dynamic value calculations in Ascend from Nine Mountains. Whether you are creating techniques that deal damage, buffs that modify stats, or crafting effects that scale with player progression, understanding scaling is essential for creating balanced, engaging content.

Every damage number, healing amount, buff strength, and stat modifier flows through this system, creating the progression curves that make cultivation feel meaningful.

## Core Architecture

### The Scaling Interface

This excerpt covers author-controlled amount settings. Import `Scaling` from `afnm-types` to use the complete type.

```typescript
interface Scaling {
  value: number;          // Base multiplier
  /** When false, this stat remains active but is omitted from buff tooltips. */
  tooltipCondition?: string;
  stat:                   // Stat to scale off. Normally 'power' or undefined
    | PhysicalStatistic
    | SocialStatistic
    | CombatStatistic
    | CraftingStatistic
    | TechniqueElement
    | undefined;
  scaling?: string;       // Special scaling mode (e.g. 'stacks', 'consumed', or a buff name)
  eqn?: string;           // Expression MULTIPLIED onto the result
  // When true, the eqn is INCLUDED in tooltip display. Default strips eqn so the
  // shown amount is just the base (value * stat), which is often zero outside combat.
  keepEqnForTooltip?: boolean;
  additiveEqn?: string;   // Expression ADDED to the result (after eqn multiplication)
  customScaling?: {       // Additional multiplier, e.g. '+30% per stack of a buff'
    multiplier: number;
    scaling: string;      // Same as scaling above (e.g. buff name)
    upgradeKey?: string;
  };
  multiplier?: Scaling;   // Scale the amount in steps without adding hits
  max?: Scaling;          // Cap the final value
  scalingMax?: Scaling;   // Cap the resolved scaling multiplier before it is multiplied onto value
  divideByStanceLength?: boolean; // Divide the result by the number of techniques in the stance
  multiplyByStanceLength?: boolean; // Multiply the result by the number of techniques in the stance
  upgradeKey?: string;    // Links to mastery upgrades
  increment?: number;     // For hit-based scaling: each subsequent hit costs this much more of the scaling buff
  cantUpgrade?: boolean;  // When true, this scaling value cannot be improved by technique mastery upgrades
  isItem?: boolean;       // When true, the result is additionally multiplied by (1 + itemEffectiveness * 0.01). Set on pills, concoctions, and formation parts.
  roundToInteger?: boolean; // Round the final scaled result to a whole number
  scalesWithRoomEffectiveness?: boolean; // Apply the source room bonus carried by a character buff
  /** When true, the result is additionally scaled by the Charisma multiplier in scope. */
  scalesWithCharisma?: boolean;
  /** Value that Charisma scales away from. Defaults to 0; inverse percentages use 100. */
  charismaScalingPivot?: number;
}
```

The examples below are `Scaling` fragments to place in a technique effect's `amount` or a buff's `stats` entry. Always supply `stat`, including `stat: undefined` when the amount should not multiply a character statistic. Nested caps such as `max` are also `Scaling` objects and require their own `stat`. For a flat stack grant, choose `undefined`. For damage that grows with the user's combat strength, choose `'power'`. Equations and stack multipliers still apply when `stat` is `undefined`.

Define the surrounding content using [Techniques](../combat/techniques) or [Buffs](../combat/buffs), then register the technique with [addTechnique](modapi#cultivation-content). Buff definitions are attached to effects such as `buffSelf`, rather than registered separately. Build and install using [Packaging & Testing](../guides/packaging-testing). Test with zero and several stacks, and at different power values, to distinguish flat amounts from power-scaled amounts.

### Valid `stat` Values

The `stat` field accepts any **combat statistic**, **crafting statistic**, **physical statistic**, **social statistic**, or **technique element**. The most commonly used values are:

**Combat:** `'power'`, `'defense'`, `'barrier'`, `'artefactpower'`, `'maxhp'`, `'hp'`, `'toxicity'`, `'maxtoxicity'`, `'critchance'`, `'critmultiplier'`, `'lifesteal'`, `'vulnerability'`, `'qiDroplets'`

**Crafting:** `'control'`, `'intensity'`, `'maxpool'`, `'pool'`, `'resistance'`, `'itemEffectiveness'`

**Physical:** `'muscles'`, `'dantian'`, `'meridians'`, `'flesh'`, `'digestion'`, `'eyes'`

**Elements:** `'blood'`, `'blossom'`, `'fist'`, `'cloud'`, `'weapon'`, `'celestial'`, `'none'`

### Evaluation Formula

For the common amount fields below, each operation uses the result of the preceding one.

```
output = value
output *= stat                          // if stat is set
output *= scalingValue                  // if scaling is set; bounded by scalingMax if present
output *= eqn                           // if eqn is set
output *= (1 + itemEffectiveness * 0.01) // if isItem is true
output *= (1 + customScaling.multiplier * customScalingValue) // if customScaling is set
output += additiveEqn                  // if additiveEqn is set
output *= multiplier                   // if multiplier is set
output = apply max cap                 // if max is set
```

The key implication is that `isItem` and `customScaling` are applied **after** `eqn`, meaning they compound on top of any equation-based multiplier rather than being part of it.

## Deep Dive: Scaling Patterns

### Pattern 1: Flat Values

**When to use**: Fixed effects, utility abilities, resource generation that should not scale with combat stats.

```typescript
// Always grants exactly 3 stacks
{
  value: 3,
  stat: undefined  // No stat multiplication
}

// Fixed damage (rare, usually for utility)
{
  value: 100,
  stat: undefined
}

// Equation-only calculation
{
  value: 1,
  stat: undefined,
  eqn: 'toxicity * 2'  // Result comes entirely from equation
}
```

**Real Example**: Concentrate Force scales only with Ripple Force stacks:

```typescript
amount: {
  value: 1,
  stat: undefined,
  scaling: rippleForce.name,  // 1 damage per stack, no stat scaling
  max: { value: 7, stat: undefined, upgradeKey: 'maxStacks' }
}
```

### Pattern 2: Basic Stat Scaling

**When to use**: Standard techniques, straightforward damage/healing effects.

```typescript
// 150% of player's power as damage
{
  value: 1.5,
  stat: 'power'
}

// Barrier equal to 300% of defense
{
  value: 3,
  stat: 'defense'
}

// Crafting perfection based on control
{
  value: 0.8,
  stat: 'control'
}
```

**Real Example**: Sun Blast technique:

```typescript
amount: {
  value: 2,              // 200% of power
  stat: 'power',
  upgradeKey: 'power'    // Improves with mastery
}
```

### Pattern 3: Stack-Based Scaling

**When to use**: Buff effects that scale with accumulated stacks, combo systems.

```typescript
// Damage per buff stack
{
  value: 0.3,        // 30% power per stack
  stat: 'power',
  scaling: 'stacks'
}

// Fixed amount per stack (no stat scaling)
{
  value: 10,         // 10 damage per stack
  stat: undefined,
  scaling: 'stacks'
}
```

**Real Example**: Blossom technique scaling with Vitality:

```typescript
amount: {
  value: 0.3,
  stat: 'power',
  scaling: 'stacks'  // 30% power x Vitality stacks
}
```

#### Barrier Resistance per stack

To make a barrier last longer under attack, set `stats.barrierDR` on a [buff](../combat/buffs) applied by your technique. Use `value` in percentage points and add `scaling: 'stacks'` to apply that percentage for each stack. Each stack reduces the remaining barrier cost by its percentage. Separate sources also multiply. Use one fixed bonus by omitting `scaling` when stacking the buff should leave its resistance unchanged.

```typescript
stats: {
  barrierDR: { value: 25, stat: undefined, scaling: 'stacks' },
}
```

Two stacks leave 56.25% of the original barrier cost (75% × 75%). With enough barrier to absorb a hit that would otherwise spend 160 barrier, it spends 90. The stat affects damage absorbed by barrier. To give a fighter barrier to protect in the first place, use a [`barrier` effect](../combat/effects#barrier).

### Pattern 4: Game State Scaling

**When to use**: Effects that respond to dynamic game conditions like toxicity, health, etc.

```typescript
// Final value = 0.1 * power * toxicity
{
  value: 0.1,
  stat: 'power',
  scaling: 'toxicity'
}
```

**Real Example**: Lianjin Bandolier toxicity scaling:

```typescript
stats: {
  power: {
    value: 0.005,        // 0.5% power per toxicity point
    stat: 'power',
    scaling: 'toxicity',
    max: { value: 1, stat: 'power' }  // Capped at 100% bonus
  }
}
```

### Pattern 5: Cross-Buff Scaling

**When to use**: Synergies between different buffs, combo effects that reward specific buff combinations.

```typescript
// Scale with specific buff stacks
{
  value: 1,
  stat: undefined,
  scaling: specificBuffName  // Uses that buff's current stacks
}

// Scale with target's debuffs
{
  value: 2,
  stat: 'power',
  scaling: 'target.' + debuffName  // Enemy's debuff stacks
}
```

**Real Example**: Celestial Discordance:

```typescript
amount: {
  value: 1,
  stat: undefined,
  scaling: 'target.' + harmonicDiscord.name  // Damage per target's discord
}
```

### Pattern 6: Complex Equations

**When to use**: Percentage calculations, conditional logic, multi-variable formulas.

In a combat technique's damage amount, use `stanceLength` in `eqn` to scale damage with the user's realm. It counts available technique slots, even if some are empty. For example, `{ value: 0.1, stat: 'power', eqn: 'stanceLength' }` gives base damage equal to 40% of Power at four slots.

```typescript
// Toxicity percentage bonus
{
  value: 3,
  stat: 'power',
  eqn: 'toxicity/maxtoxicity'  // Scales with toxicity %
}

// Conditional damage boost
{
  value: 1,
  stat: 'power',
  eqn: 'qi < maxqi * 0.3 ? 2 : 1'  // Double power when low on qi
}

// Multi-buff synergy
{
  value: 4,
  stat: undefined,
  eqn: `${flag(buff1.name)} + ${flag(buff2.name)}`  // Sum of two buffs
}
```

### Pattern 7: Capped Scaling

**When to use**: Preventing runaway scaling, maintaining game balance.

```typescript
// Stat scaling with hard cap
{
  value: 0.05,         // 5% per stack
  stat: 'power',
  scaling: 'stacks',
  max: { value: 2, stat: 'power' }  // Max 200% power bonus
}

// Fixed numerical cap
{
  value: 10,
  stat: undefined,
  scaling: 'stacks',
  max: { value: 100, stat: undefined }   // Never exceeds 100
}
```

**Real Example**: Ripple Force power bonus:

```typescript
stats: {
  power: {
    value: 0.05,          // 5% per stack
    stat: 'power',
    scaling: 'stacks',
    max: {
      value: 2,           // Caps at 200% power
      stat: 'power'
    }
  }
}
```

### Pattern 8: Stance Length Adjustment

**When to use**: Effects that need to stay constant regardless of stance size (divide) or that should compound with longer stances (multiply).

```typescript
// Total output stays constant regardless of stance size
// (e.g. a technique that deals 300% power total, split across all techniques)
{
  value: 3,
  stat: 'power',
  divideByStanceLength: true
}

// Total output grows with stance size
// (e.g. a technique that deals 50% power per technique in the stance)
{
  value: 0.5,
  stat: 'power',
  multiplyByStanceLength: true
}
```

### Pattern 9: Hit-Based Increment

Use `amount.multiplier` when a single effect should become stronger at stack thresholds. Use [`hits`](../combat/effects#damage) when you want separate hits, each with its own amount. Both fields accept a `Scaling` object.

To set a stack threshold, use `stat: undefined`, set `scaling` to the exact buff name, and use a fraction between zero and one for `value`. The first step needs the reciprocal of that fraction rounded down. Without `increment`, each extra step requires the same number of stacks. A positive `increment` increases the number of additional stacks needed for each successive step. Missing stacks count as zero. Use `additiveEqn: '1'` inside the multiplier to retain the base amount below the first threshold. Stack counts are read when the effect runs. Use a separate consume effect if you want the attack to spend stacks.

```typescript
{
  kind: 'damage',
  amount: {
    value: 0.5,
    stat: 'power',
    multiplier: {
      value: 1 / 10,
      stat: undefined,
      scaling: flow.name,
      increment: 5,
      additiveEqn: '1',
    },
  },
}
```

With an existing `flow` buff, this deals 50% of power below 10 stacks, 100% at 10, and 150% at 25. The next step is at 45 stacks. Putting the same inner object in `hits` instead produces one, two, or three hits of 50% power at those first three levels. An outer `amount.max`, if supplied, caps the multiplied amount.

### Pattern 10: Item-Effectiveness Scaling

**When to use**: Combat consumable effects that should benefit from the user's Item Effectiveness statistic. Set `isItem: true` on each affected amount. Leaving it unset does not apply that bonus. This is separate from choosing the item's rarity or realm.

```typescript
// A healing pill that benefits from item effectiveness
{
  value: 500,
  stat: undefined,
  isItem: true  // Multiplies by (1 + itemEffectiveness * 0.01)
}

// A formation part that scales with both artefactpower and item effectiveness
{
  value: 1,
  stat: 'artefactpower',
  isItem: true
}
```

Use one Item Effectiveness multiplier per amount. For example, a base amount of 500 becomes 750 at 50 Item Effectiveness, before other effect modifiers. Adding the same multiplier in `eqn` as well as setting `isItem` would compound the bonus. For a formation part, apply `isItem` to its damage or other intended output, not to the amount that creates the formation buff unless that stack count should also grow.

Place these amounts in the `effects` of a [combat pill](../items/item-types/pill), [concoction](../items/item-types/concoction), or combat consumable. Register the item with [addItem](modapi#items-and-equipment) and distribute it through [the item registration and shop example](../guides/mod-development#your-first-item---step-by-step). Test the item with different Item Effectiveness values while holding its other scaling inputs constant. Check both immediate effects and any attached buff's later effects.

## Standard scaling

To keep numbers consistent, there are a few standard patterns for scaling you want to follow:

### For technique effects

Anything that creates a direct effect (damage, healing, barrier) on techniques should scale from power:

```typescript
{
  value: 1, // 100% of power
  stat: "power"
}
```

### For stacks of buffs

Anything that produces stacks of buffs should not scale off any stat, but can scale off other fields to increase those stacks:

```typescript
{
  value: 1, // Create 1 stack
  stat: undefined,
  scaling: "Flow" // Multiply by the flow stacks
}
```

### For items

Consumables should normally have a flat scaling to ensure that lower realm items are not excessively powerful in higher realms.

```typescript
{
  value: Math.floor(window.modAPI.utils.getExpectedHealth("bodyForging", "Late") * 0.5), // A flat 50% of the players expected hp in the Body Forging realm
  stat: undefined,
  isItem: true, // Apply the user's Item Effectiveness bonus once
}
```

### For artefacts / formation parts

Externally controlled / powered items like artefacts and formation parts should scale off artefact power, not power:

```typescript
// Artefact effect
{
  value: 1,
  stat: 'artefactpower'
}

// Formation-part effect that also benefits from Item Effectiveness
{
  value: 1,
  stat: 'artefactpower',
  isItem: true
}
```

## Practical Examples by School

### Fist School: Stack Accumulation

```typescript
// Generate Flow stacks
{
  kind: 'buffSelf',
  buff: flow,
  amount: { value: 1, stat: undefined }  // Always 1 stack
}

// Convert Flow to damage
{
  kind: 'damage',
  amount: {
    value: 0.8,           // 80% power per Flow stack
    stat: 'power',
    scaling: flow.name
  }
}
```

### Weapon School: Progressive Momentum

```typescript
// Momentum builds over turns
stats: {
  power: {
    value: 0.02,          // 2% power per stack
    stat: 'power',
    scaling: 'stacks',
    max: { value: 0.5, stat: 'power' }  // 50% power cap
  }
}
```

### Celestial School: Dual Attunement

```typescript
// Power from both light and dark
stats: {
  celestialBoost: {
    value: 4,
    stat: undefined,
    eqn: `${flag(lunarAttunement.name)} + ${flag(solarAttunement.name)}`
  }
}
```

### Blood School: Risk/Reward

```typescript
// Low health = high power
{
  value: 2,
  stat: 'power',
  eqn: '1 - (hp / maxhp)',   // max power at 0 hp
}
```

## Advanced Techniques

### Upgrade Key Integration

Link scaling to mastery progression:

```typescript
{
  value: 0.65,
  stat: 'intensity',
  upgradeKey: 'completion'  // Improves as player masters technique
}

// Upgrade affects caps
{
  value: 3,
  stat: undefined,
  scaling: 'stacks',
  max: {
    value: 5,
    stat: undefined,
    upgradeKey: 'maxStacks'  // Max stacks increase with mastery
  }
}

// Prevent upgrade on specific scaling values
{
  value: 1.5,
  stat: 'power',
  cantUpgrade: true  // This specific value will not be improved by mastery
}
```

### State-Dependent Effects

Use a conditional `eqn` to apply the crafting effect only below a stability threshold. The equation multiplies the base amount. This sets a base gain of 20 perfection below 30 stability and zero at 30 or higher. See [Crafting Techniques](../crafting/techniques) for the surrounding definition.

```typescript
// Desperation bonus
{
  kind: 'perfection',
  amount: {
    value: 20,
    stat: undefined,
    eqn: 'stability < 30 ? 1 : 0'
  }
}
```

## Tips and Best Practices

### Scaling Guidelines

**Damage Multipliers:**

- Basic attacks: 0.5-1.2x stat
- Strong techniques: 1.5-2.5x stat
- Ultimate abilities: 3.0-4.0x stat
- Per-stack scaling: 0.05-0.1x stat per stack

### When to Use Each Pattern

1. **Flat Values** (`stat: undefined`):

   - Utility effects (cleanse, dispel)
   - Resource generation/consumption
   - Equation-only calculations
   - Upgrade-driven progression

2. **Basic Stat Scaling**:

   - Standard damage and healing
   - Straightforward stat bonuses
   - Effects that should grow with character power

3. **Stack Scaling**:

   - Combo systems and buff interactions
   - Resource accumulation mechanics

4. **Equation Scaling**:
   - Complex conditional logic
   - Percentage-based effects
   - Multi-variable calculations

5. **`divideByStanceLength`** and **`multiplyByStanceLength`**:
   - Total-budget effects that should not compound as stances grow longer (`divideByStanceLength`)
   - Effects that should grow with stance size (`multiplyByStanceLength`)

6. **`increment`**:
   - Stack thresholds that grow farther apart as the amount or hit count increases

### Balance Considerations

- **Always cap percentage scaling** to prevent exponential growth
- **Use meaningful stat relationships** (power for damage, control for crafting)
- **Test edge cases thoroughly**, especially with equations
- **Consider upgrade keys** for meaningful progression
- **Make patterns intuitive** - players will optimize around your systems
- **Use `cantUpgrade`** on effects that are already balanced at their base value and should not grow further

### Common Pitfalls

1. **Uncapped scaling** - Leads to broken balance
2. **Illogical stat relationships** - Confuses players
3. **Overly complex equations** - Hard to debug and understand
4. **Missing progression** - Static effects feel unrewarding
5. **Inconsistent patterns** - Makes the system unpredictable

The scaling system is powerful and flexible. Master these patterns, and you will create techniques and effects that feel both impactful and balanced, scaling naturally with player progression while maintaining strategic depth.
