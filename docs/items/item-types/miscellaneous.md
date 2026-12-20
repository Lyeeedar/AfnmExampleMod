---
layout: default
title: Miscellaneous
parent: Item Types
grand_parent: Item System
nav_order: 20
---

# Miscellaneous Item Types

Several item types in AFNM use only the base ItemBase interface without additional fields or mechanics. These items rely on their name, description, rarity, and realm to convey their purpose.

## Simple Item Types

### Breakthrough Items
```typescript
export interface BreakthroughItem extends ItemBase {
  kind: 'breakthrough';
  // No additional fields
}
```
**Purpose**: Required consumables for realm advancement
**Usage**: Consumed during cultivation breakthroughs

### Token Items
```typescript
export interface TokenItem extends ItemBase {
  kind: 'token';
  // No additional fields
}
```
**Purpose**: Currency or exchange items
**Usage**: Trade, quests, or special vendors

To let players sell a token for spirit stones, set a positive [`valueTier`](../item-structure.md) on the token, for example `valueTier: 1` for the base price multiplier. Omit it or set it to `0` to reserve the token for exchanges.

### Trophy Items
```typescript
export interface TrophyItem extends ItemBase {
  kind: 'trophy';
  hint: string;           // Hint about how to earn
  achievementID: string;  // Achievement system link
}
```
**Purpose**: Achievement rewards and collectibles
**Usage**: Display accomplishments, unlock achievements

### Treasure Items
```typescript
export interface TreasureItem extends ItemBase {
  kind: 'treasure';
  isCollectible?: boolean;  // Optional collection tracking
}
```
**Purpose**: Valuable items from enemies or exploration
**Usage**: Selling, crafting materials, or collections

### Upgrade Items
```typescript
export interface UpgradeItem extends ItemBase {
  kind: 'upgrade';
  // No additional fields
}
```
**Purpose**: Equipment enhancement materials
**Usage**: Improve existing items' stats or quality

### Flare Items
```typescript
export interface FlareItem extends ItemBase {
  kind: 'flare';
  // No additional fields
}
```
**Purpose**: Used to explore the mine
**Usage**: Spendable resource

### Recuperation Items
```typescript
export interface RecuperationItem extends ItemBase {
  kind: 'recuperation';
  // No additional fields
}
```
**Purpose**: Healing/recovery consumables
**Usage**: Restore health between combats

### Elixir Items
```typescript
export interface ElixirItem extends ItemBase {
  kind: 'elixir';
  qi: number;  // Amount of qi restored
}
```
**Purpose**: Qi restoration consumables
**Usage**: Replenish qi during cultivation

### Transport Seal Items
```typescript
export interface TransportSealItem extends ItemBase {
  kind: 'transport_seal';
  destination: string;  // Location identifier
}
```
**Purpose**: Fast travel consumables
**Usage**: Teleport to specific locations

## Combine fragments into an item

Use `MiscItem.combine` when a mod-owned fragment should be exchanged directly from the inventory for a finished item. This suits repeated encounter rewards that accumulate toward a fixed prize. Use a [crafting recipe](../../crafting/recipes.md) instead when you want ingredient choices or a crafting challenge.

```typescript
interface MiscItem extends ItemBase {
  kind: 'misc';
  combine?: { amount: number; result: ItemDesc };
}
```

- `amount` is the number of matching fragments consumed for one exchange. Choose a positive whole number. For example, ten fragments per result lets you spread one prize across several encounters. This is an authoring recommendation, not an automatic validation rule.
- `result` is an item descriptor whose `name` identifies a registered item. `result.stacks` sets the output quantity and defaults to `1` when omitted. Choose a positive whole number for this quantity too.
- Omitting `combine` leaves a miscellaneous item without this exchange action. The field provides one fixed conversion, without a crafting session or extra currency cost.

First create your fragment as a `MiscItem` and your finished item using the appropriate [item definition](../item-structure.md). In a content module loaded by `src/mod.ts`, register the finished item and the fragment with its conversion. This snippet assumes `fragment` and `finishedItem` are your complete item definitions, including their icons and descriptions:

```typescript
import type { MiscItem } from 'afnm-types';

window.modAPI.actions.addItem(finishedItem);

const combinableFragment: MiscItem = {
  ...fragment,
  combine: {
    amount: 10,
    result: { name: finishedItem.name, stacks: 1 },
  },
};
window.modAPI.actions.addItem(combinableFragment);
```

Distribute the fragment through an [Add Item step](../../events/steps/additem.md) or your encounter rewards, referencing `combinableFragment.name`. Registration makes the definition available, but does not give the player fragments. The conversion spends fragments held in the inventory, not storage. Different item variants are not pooled, so avoid distributing differently enchanted or otherwise distinct fragments if you intend them to combine together. Output properties come from `result` and its registered definition, rather than inheriting the consumed fragment's properties.

On a test save, grant nine matching fragments and verify the exchange is unavailable. Add one more, combine, and check that ten fragments disappear and one finished item is received. Repeat with eleven fragments to check the remainder. If you set `result.stacks`, verify that output quantity as well, and test storage-only fragments and any variants you distribute.

## Life Essence Items

Life essence items are cultivation resources tied to the life system. Each essence levels up as the player invests in it, granting new buffs and techniques at each threshold.

```typescript
export interface LifeEssenceItem extends ItemBase {
  kind: 'life_essence';
  thresholds: {
    level: number;      // Level at which this threshold activates
    buffs: Buff[];      // Buffs granted permanently at this level
    techniques: Technique[]; // Techniques unlocked at this level
  }[];
}
```

**Fields**:
- `thresholds` — ordered list of level milestones. Each threshold fires once when the essence reaches that level, permanently applying the listed buffs and unlocking the listed techniques.

**Example**:
```typescript
export const myEssence: LifeEssenceItem = {
  color: '#ffffff',
  kind: 'life_essence',
  name: 'Ember Essence',
  description: 'A concentrated fragment of living flame, warm to the touch.',
  icon: emberIcon,
  stacks: 1,
  rarity: 'empowered',
  realm: 'bodyForging',
  thresholds: [
    {
      level: 1,
      buffs: [hearthwardBuff],
      techniques: [],
    },
    {
      level: 5,
      buffs: [],
      techniques: [flameTouchTechnique],
    },
  ],
};
```

## Device Items

Device items are functional farm objects. When placed, they operate automatically based on their `deviceEffects`.

```typescript
export interface DeviceItem extends ItemBase {
  kind: 'device';
  deviceEffects: Array<{
    type: 'harvester' | 'growthBoost' | 'yieldBoost' | 'universalSoil';
    harvestInterval?: number;  // For 'harvester': days between auto-harvests
    boostAmount?: number;      // For 'growthBoost'/'yieldBoost': fractional boost (e.g. 0.25 = 25%)
    soilConditions?: string[]; // For 'universalSoil': soil condition IDs to provide
  }>;
}
```

**Effect types**:
- `harvester` — automatically collects mature plants every `harvestInterval` days
- `growthBoost` — speeds up plant growth by `boostAmount`
- `yieldBoost` — increases harvest yield by `boostAmount`
- `universalSoil` — provides the listed soil conditions to all plants in the plot

**Example**:
```typescript
export const autoHarvester: DeviceItem = {
  kind: 'device',
  name: 'Spirit Harvester',
  description: 'Golden blades hum as they collect mature essence from nearby plants.',
  icon: harvesterIcon,
  stacks: 1,
  rarity: 'resplendent',
  realm: 'bodyForging',
  valueTier: 2,
  deviceEffects: [{ type: 'harvester', harvestInterval: 30 }],
};
```


### Ore Extractor Items

Ore extractors are automated mining devices that can be installed into vein chambers inside mines. Once installed, an extractor bores into the vein each month and delivers ore to the mine screen automatically, without requiring the player to revisit the chamber. They are differentiated from standard `device` items (which operate on house farms) by the dedicated `ore_extractor` kind and are primarily used in the delve/mine system rather than house building.

```typescript
export interface OreExtractorItem extends ItemBase {
  kind: 'ore_extractor';
  /** Ores mined per month once installed in a vein chamber. Fractional amounts accumulate. */
  extractionSpeed: number;
}
```

**Fields:**
- `kind` — Always `'ore_extractor'`
- `extractionSpeed` — Number of ore units mined per month. Fractional values accumulate over time; e.g., an extractor yielding 0.5 ore/month delivers 1 ore after two months.

Ore extractors are offered to the player via the [oreExtractor event step](../events/steps/oreExtractor). The event step presents the player with a choice of all compatible extractors in their inventory, filtered by vein realm. Higher extractor grades (resplendent base, incandescent +, transcendent S) multiply the base extraction rate for that realm.

The three standard grades are defined in `src/data/items/oreExtractor/oreExtractors.ts`:
```typescript
// Resplendent base grade — e.g. Ore Extractor (Qi Condensation) yields 0.50 ore/month
export const oreExtractorMap: Record<Realm, OreExtractorItem>

// Incandescent + grade — 1.5x base rate
export const oreExtractorMapPlus: Record<Realm, OreExtractorItem>

// Transcendent S grade — 2.0x base rate
export const oreExtractorMapS: Record<Realm, OreExtractorItem>
```

Register a custom extractor recipe with `window.modAPI.actions.addRecipe`, targeting one of the three ore extractor item names from `oreExtractorList` as the output.
## Manual Items

Manual items contain a full combat style: a set of named stances each containing an ordered list of technique names. When the player reads a manual, they gain access to all stances defined within it.

```typescript
export interface ManualItem extends ItemBase {
  kind: 'manual';
  style: ManualStyle;
}

interface ManualStyle {
  name: string;           // Style name (usually matches the manual's display name)
  stances: ManualStance[];
}

interface ManualStance {
  name: string;           // Stance name shown to the player
  stance: string[];       // Ordered list of technique names in this stance
  stanceRule?: StoredRule; // Optional auto-switch rule (see below)
}
```

**Stance rules** control automatic stance switching during combat. Without a rule, the stance is always available for the player to select manually. With a rule, the game may switch stances automatically based on combat state.

## Rule Types

### Opener

Places the technique at a fixed position at the start of combat:

```typescript
stanceRule: {
  kind: 'opener',
  position: 0,  // 0-indexed position in the opener sequence
}
```

### Rotation

Cycles through techniques at a fixed position each round:

```typescript
stanceRule: {
  kind: 'rotation',
  position: 0,  // 0-indexed position in the rotation cycle
}
```

### Conditional

Evaluates one or more conditions to decide whether to use this stance. Supports complex multi-condition logic with AND/OR grouping:

```typescript
stanceRule: {
  kind: 'conditional',
  blocks: [
    {
      // AND group: all conditions in a block must be true
      conditions: [
        { condition: 'Health', check: '<', value: 50 },
        { condition: 'Iron Shell', check: '>=', value: 3 },
      ],
    },
  ],
  rootOperator: 'AND',    // 'AND' or 'OR' — how blocks combine
  maxCount: 5,           // Optional: max uses per combat (unlimited if omitted)
}
```

**Available condition names:**

| Condition | Meaning |
|---|---|
| `Health` | Player HP percentage (0–100) |
| `Temporary Health` | Player temporary Health percentage (0–100) |
| `Total Health` | Player current Health plus temporary Health percentage. Can read above 100% while temporary Health is held |
| `Enemy Health` | Enemy HP percentage (0–100) |
| `Toxicity` | Player toxicity percentage |
| `Barrier` | Player barrier percentage |
| `Qi Droplets` | Player qi droplet count |
| `Missing Qi Droplets` | Player missing qi droplets |
| `Active Pill Effects` | Number of distinct active buff names in the `Pill` buff type, not their total stacks |
| `Round` | Current combat round number (1-based; 0 before round 1) |
| `Weapon Boost`, `Fist Boost`, etc. | Element boost percentages |
| `Weakest <group>` | HP percentage of lowest-health entity in a guardian group |
| `Average <group>` | Average HP percentage of a guardian group |
| `Target: <buff>` | Stack count of a debuff on the enemy |
| `Flag: <name>` | Value of a global flag |
| `Trigger: <name>` | Value of a trigger flag |
| `(Any) <buff>` | Whether any instance of a multi-instance buff meets the condition |

Percent-based conditions (Health, Temporary Health, Total Health, Toxicity, Barrier, Enemy Health, element boosts, guardian groups) display a `%` suffix in the UI. All other conditions compare raw values.

Temporary Health absorbs incoming damage after reductions are applied. Before each technique, it normally loses 15% of its current amount, rounded up. Temporary Health Decay Reduction reduces that loss. Account for this when choosing a Temporary Health threshold for a stance that should remain usable across several techniques.

`Active Pill Effects` compares a raw count and resolves to the combat expression variable `unique_Pill`. Repeated applications of the same buff name count once. It can also be used as `valueBuff` when comparing another condition against the active pill-effect count:

```typescript
// Activate while fewer than three distinct pill effects are active
{ condition: 'Active Pill Effects', check: '<', value: 3 }

// Compare pill replication against the active pill-effect count
{ condition: 'Pill Replication', check: '<', value: 0, valueBuff: 'Active Pill Effects' }
```

**Condition operators:** `<' `>`, `<=`, `>=`, `==`, `!=`

For realm-specific buffs (pillar shard buffs, condensation art buffs, persistent month-buffs), the condition picker in-game surfaces them automatically once you have unlocked the relevant content. You can target them by name in conditions exactly as you would a technique-generated buff.

**Expression-based conditions** — use `round` as a variable to gate round-specific behaviour:
```typescript
// Switch stance at round 5 or later
{ condition: 'Round', check: '>=', value: 5 }
```

**Example:**
```typescript
export const ironFistManual: ManualItem = {
  kind: 'manual',
  name: 'Iron Fist Canon',
  description: 'A worn manual dense with diagrams of striking postures.',
  icon: fistManualIcon,
  stacks: 1,
  rarity: 'empowered',
  realm: 'bodyForging',
  style: {
    name: 'Iron Fist',
    stances: [
      {
        name: 'Crushing Advance',
        stance: ['Iron Strike', 'Bone Crack', 'Iron Guard', 'Smashing Blow'],
      },
      {
        name: 'Defensive Hold',
        stance: ['Iron Guard', 'Iron Guard', 'Iron Strike', 'Bone Crack'],
        stanceRule: {
          kind: 'conditional',
          blocks: [
            {
              conditions: [
                { condition: 'Iron Shell', check: '<', value: 3 },
              ],
            },
          ],
          rootOperator: 'AND',
        },
      },
      {
        name: 'Counter Stance',
        stance: ['Iron Strike', 'Iron Strike', 'Iron Guard', 'Iron Guard'],
        stanceRule: {
          kind: 'conditional',
          blocks: [
            {
              conditions: [
                { condition: 'Round', check: '>=', value: 5 },
                { condition: 'Health', check: '>=', value: 75 },
              ],
            },
          ],
          rootOperator: 'AND',
          maxCount: 3,  // Use at most 3 times per combat
        },
      },
    ],
  },
};
```

Techniques referenced in `stance` arrays must already exist in the game (either from the base game or registered by your mod). Register a manual with:
```typescript
window.modAPI.actions.addManual(ironFistManual);
```

## Common Properties

All these items inherit from ItemBase:
- `kind`: The item type identifier
- `name`: Display name
- `description`: Flavor text and usage hints
- `icon`: Visual representation
- `stacks`: Stack size
- `rarity`: Item quality tier
- `realm`: Associated cultivation realm
- `valueTier?`: Optional economic value indicator

## Implementation Example

```typescript
// Simple breakthrough item
export const meridianNeedle: BreakthroughItem = {
  kind: 'breakthrough',
  name: 'Meridian Cleansing Needle',
  description: 'Clears impurities from meridians during breakthrough.',
  icon: needleIcon,
  stacks: 1,
  rarity: 'qitouched',
  realm: 'meridianOpening'
};

// Trophy with achievement link
export const bossDefeatTrophy: TrophyItem = {
  kind: 'trophy',
  name: 'Demon Lord\'s Crown',
  description: 'Proof of defeating the Demon Lord.',
  icon: crownIcon,
  stacks: 1,
  rarity: 'resplendent',
  realm: 'coreFormation',
  hint: 'Defeat the Demon Lord in single combat',
  achievementID: 'ACH_DEMON_LORD'
};

// Collectible treasure
export const ancientCoin: TreasureItem = {
  kind: 'treasure',
  name: 'Ancient Spirit Coin',
  description: 'Currency from a lost cultivation empire.',
  icon: coinIcon,
  stacks: 99,
  rarity: 'mundane',
  realm: 'any',
  isCollectible: true
};

// Qi restoration elixir
export const minorQiElixir: ElixirItem = {
  kind: 'elixir',
  name: 'Minor Qi Elixir',
  description: 'Restores a small amount of qi.',
  icon: elixirIcon,
  stacks: 10,
  rarity: 'mundane',
  realm: 'bodyForging',
  qi: 50  // Restores 50 qi
};

// Transport seal for fast travel
export const marketSeal: TransportSealItem = {
  kind: 'transport_seal',
  name: 'Market District Seal',
  description: 'Instantly transports you to the Market District.',
  icon: sealIcon,
  stacks: 1,
  rarity: 'mundane',
  realm: 'any',
  destination: 'market_district'
};
```

## Design Notes

These item types are intentionally simple:
- **No complex mechanics**: Functionality comes from game systems, not item properties
- **Flexible usage**: Can be repurposed for various game features
- **Easy to extend**: New items just need base properties
- **Clear purpose**: Name and description convey all necessary information

For items requiring special mechanics or additional data, use the more complex item types like `pill`, `technique`, `artefact`, etc.
