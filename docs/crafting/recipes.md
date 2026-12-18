---
layout: default
title: Crafting Recipes
parent: Crafting System
nav_order: 2
description: 'How to define and register crafting recipes in AFNM'
---

# Crafting Recipes

Recipes are items that unlock crafting at the crafting hall. Each recipe defines what it produces, what ingredients are required, and how difficult the craft is.

## RecipeItem Structure

```typescript
interface RecipeItem {
  kind: 'recipe';
  name: string;        // Recipe item name (e.g. "Radiant Focus Pill Recipe")
  description: string; // Flavour text shown in the compendium
  icon: string;        // Icon image import
  rarity: Rarity;      // Item rarity
  realm: Realm;        // Minimum realm to obtain/view this recipe
  stacks: number;      // Stack size (almost always 1)

  baseItem: Item;      // Basic-quality crafted result
  perfectItem: Item;   // Perfect-quality crafted result
  sublimeItem?: Item;  // Optional sublime-quality crafted result

  realmProgress: 'Early' | 'Middle' | 'Late'; // Complexity within the realm
  difficulty: RecipeDifficulty;

  ingredients: {
    item: Item;
    quantity: number;
  }[];

  // Optional overrides
  conditionEffectOverride?: RecipeConditionEffect; // Override default condition type
  harmonyTypeOverride?: RecipeHarmonyType;         // Override default harmony system
  perfectionEffectOverride?: 'none' | 'quality' | 'stacks'; // Reward for extra Perfection

  // Optional presentation and behaviour flags
  displayPerfect?: boolean;       // Show the perfect result in the compendium
  displaySublime?: boolean;       // Show the sublime result, takes precedence over displayPerfect
  hideFromCompendium?: boolean;   // Keep the recipe out of the compendium
  disableInstantCraft?: boolean;  // Require the manual crafting process even when instant crafting is unlocked
  instantCraftUnlockFlag?: string; // Lift the recipe's instant-craft block when this flag is 1
  baseDaysOverrideAfterFlag?: { flag: string; value: number }; // Replace base crafting days when the flag is 1
  forceSublimeCrafting?: boolean; // Forces manual crafts to use a harmony and removes the basic craft option
  complexityMultiplier?: number;  // Scales the Completion and Perfection this recipe demands

  // Optional custom quality threshold
  customThreshold?: CraftCustomThreshold; // A named quality mark shown as its own bar above Completion

  /** Fixed starting stability for recipes with a restricted crafting window. */
  startingStability?: number;
}
```

## Recipe Difficulty

```typescript
type RecipeDifficulty = 'easy' | 'medium' | 'hard' | 'veryhard' | 'veryhard+' | 'extreme';
```

Higher `difficulty` increases the Completion and Perfection targets. It does not directly raise technique stability costs or lower starting stability. Choose `medium` as a starting point for an ordinary recipe and test harder settings for optional mastery challenges. See the [recipe difficulty reference](../items/recipes.md#difficulty-system) for the valid choices and their relative effects.

To build a demanding recipe, start with `realm` matching the intended crafting tier and `realmProgress` matching the intended point within that tier. Tune `difficulty` first. Use `complexityMultiplier` when you need finer control: `1.2` demands about 20% more Completion and Perfection than the same recipe without the override, while leaving starting stability unchanged. This also compounds with the chosen harmony's target multiplier on sublime crafts.

Choose [ingredients](../items/recipes.md#ingredient-system) separately from the crafting challenge. Increasing ingredient quantity changes what the player must supply, not the recipe's progress targets. As a design recommendation, test with readily obtainable ingredients first, then choose quantities and acquisition sources appropriate to how often the output should be crafted.

## Realm Progress

`realmProgress` tunes the expected crafting capability within the recipe's realm. It scales the targets rather than enforcing a cultivation-stage unlock:

| Value    | Meaning                     |
| -------- | --------------------------- |
| `Early`  | Targets tuned for realm entry |
| `Middle` | Targets tuned for mid-realm progress |
| `Late`   | Targets tuned for late-realm progress |

## Harmony Types

### Make a recipe eligible for sublime crafting

Once the player unlocks sublime crafting, a manual craft offers Harmony if the recipe can deliver a sublime reward. Configure one of these rewards:

- Set `sublimeItem` to a distinct output when the sublime craft should award a different item or a fixed larger batch.
- Use an effective [Perfection effect](#perfection-effect-override) of `stacks` with a multi-item `perfectItem` when Harmony should improve the yield of the same output.
- Use an effective Perfection effect of `quality` when Harmony should improve the perfect item's properties. The `perfectItem` must support a Harmony stat bonus or upgrade. If you pin a harmony, that specific harmony must supply the effect. With free choice, at least one harmony must supply an effect.

`forceSublimeCrafting: true` bypasses the ordinary unlock and reward checks for manual crafts and removes the basic craft option. Use it when the Harmony challenge is mandatory and configure the intended reward explicitly.

### Choose a harmony

Omit `harmonyTypeOverride` to let the player choose an unlocked harmony. The fallback when none are unlocked is `formless`. Set the override to pin a specific harmony when its action pattern is part of your recipe's intended challenge.

For example, set `harmonyTypeOverride: 'forge'` for a heat-management challenge, or use `'formless'` for a challenge without an action-pattern minigame. A sublime craft also applies the selected harmony's target multiplier, so test the override together with `difficulty` and `complexityMultiplier`. The supported identifiers are:

| Value             | Name                | Harmony rule                                                                 |
| ---------------- | ------------------- | ----------------------------------------------------------------------------- |
| `forge`           | Forge Works         | Maintain the heat of the cauldron to maintain Harmony                         |
| `alchemical`      | Alchemical Arts     | Mix the energies of different actions to maintain Harmony                     |
| `inscription`     | Inscribed Patterns  | Follow the inscribed pattern blocks to maintain Harmony                        |
| `resonance`       | Spiritual Resonance | Build the resonance of singular action types to maintain Harmony              |
| `formless`        | Formless Way        | Holds Harmony at 33 without an action pattern and multiplies Completion and Perfection targets by 1.5                                  |
| `enhancingEcho`   | Enhancing Echo      | Use your actions in echoing pairs to maintain Harmony                         |
| `eccentricDecree` | Eccentric Decree    | Pour your focus into one bar at a time to maintain Harmony, starting on Completion |
| `captivatingCadence` | Captivating Cadence | Build a Cadence by changing action types. Each chain point grants Harmony, Qi Intensity and Qi Control. Repeating the previous action type resets the chain, loses 50 Harmony and reduces max Stability by 1 |
| `returningCycle`  | Returning Cycle     | Store all Qi Pool spent. Every 10% of your starting Qi Pool spent grants 1 Charge. A Stabilize action spends the charges for Harmony and Returned Precision stacks, each of which grants crit chance |

## Perfection Effect Override

Choose `perfectionEffectOverride` when the reward for extra Perfection should differ from the output item's default. This setting controls the bonus applied to the result, not which of `baseItem`, `perfectItem` or `sublimeItem` is selected by the craft's success.

| Value | Result and authoring use |
| ----- | ------------------------ |
| `quality` | Enables Hidden Potential on perfect results and harmony augments on eligible sublime results. Use for equipment whose reward should improve the item rather than produce more copies. The output must support the chosen bonus. |
| `stacks` | Extra Perfection increases the output quantity. Use for batches of materials or consumables. Set the output item's `stacks` to a batch size greater than 1 so rounded quantity bonuses can produce extra items. |
| `none` | Adds neither the Perfection quantity bonus nor the quality bonus. Use when the authored output variants already provide the whole reward. Perfect and sublime results can still be selected. |

When omitted, the default depends on the result item's kind. Equipment such as clothing, talismans, artefacts and cauldrons uses `quality`. Pills, reagents and materials use `stacks`. Manuals, techniques and recipes use `none`. A single-item perfect output with a `stacks` mode is treated as having no extra quantity reward.

For a batch recipe, first define the output items with a useful batch size, such as `stacks: 10`, then configure the recipe:

```typescript
// Fields inside your RecipeItem definition:
perfectionEffectOverride: 'stacks',
canOvercraft: true,
```

`canOvercraft: true` allows the player to keep building Perfection beyond the normal target to earn additional bonuses. For example, a perfect batch of 10 gains 2 extra items for each additional full Perfection tier beyond the perfect-result baseline. Quantity bonuses round down. This is a design choice for repeatable supplies, so balance ingredient costs against the larger yield, not just the initial batch.

To make a batch benefit from Production, set `stacks` above 1 on the relevant result item. Manual and instant crafts apply Production to the count after Perfection bonuses, and only if that count exceeds 1. For example, if the batch of 10 reaches 12, 25% Production raises it to 15. Fractional items round down.

Register and distribute the recipe using [Registering Recipes](#registering-recipes-via-the-mod-api). Follow [Test the Recipe Challenge](#test-the-recipe-challenge) and compare a just-perfect result with an overcrafted result. Check the delivered item count for `stacks`, and the resulting item's supported bonuses for `quality`. Test sublime results separately when available, since their bonus baseline differs.

## Custom Thresholds

A custom threshold displays a quality mark as its own bar above the Completion and Perfection bars while the craft is worked. The bar shows how many quality tiers the craft has cleared versus the threshold the mark requires.

```typescript
interface CraftCustomThreshold {
  /** Title shown on the bar. */
  name: Translatable;
  /** Quality tiers the craft has to reach to clear the mark. */
  threshold: number;
  /** Tooltip for the bar. A generic line is used when this is unset.
   *  Both this and the generic line receive `{needed}` (the threshold value)
   *  and `{name}` (the bar title). */
  tooltip?: Translatable;
}
```

**How quality tiers work:** A finished craft earns quality tiers based on how well it scores on Perfection. The first tier clears the threshold and is spent reaching the perfect or sublime result; any tiers above that are bonuses. The bar fills as the player works the pot, and a cleared mark turns a distinct colour.

**In events:** When a craft comes out of a crafting event step, the event's `customThreshold` field sets the mark. See [Reward a quality target](../events/steps/crafting.md#reward-a-quality-target) to give a successful craft that reaches the mark its own outcome branch, and to require Sublime quality when the commission calls for it.

```typescript
const myThreshold: CraftCustomThreshold = {
  name: tr('Masterwork'),
  threshold: 3,
  tooltip: tr('You need <num>{needed}</num> quality tiers to earn the Masterwork designation.'),
};
```

**Requires Sublime:** Set `requiresSublime: true` on `CraftingStepCustomThreshold` to also require the Sublime quality tier in addition to the custom threshold:

```typescript
{
  kind: 'crafting',
  basicCraftSkill: 1, perfectCraftSkill: 2,
  basic: [], perfect: [], failed: [],
  recipe: vaultSlipRecipe,
  customThreshold: {
    name: tr('Vault Quality'),
    threshold: 2,
    requiresSublime: true,
    steps: [
      { kind: 'text', text: 'The vault slip resonance resonates...' },
    ],
  },
}
```

## Gate instant crafting or shorten crafting time

Use `disableInstantCraft: true` on a recipe registered with `addItem` when you want the player to craft it manually during an introductory quest. Set `instantCraftUnlockFlag` to the [global flag](../concepts/flags.md) the quest sets when finished. The recipe's block lifts only when the flag equals `1`, and the usual eligibility rules for each instant-craft tier still apply. Omit the unlock flag to keep the recipe manual.

Set `baseDaysOverrideAfterFlag` if the milestone should also change the time the recipe takes to craft. The `value` is the base duration in game days before room discounts and completion adjustments. The override applies only when its own flag equals `1` and works independently of the instant-craft gate.

```typescript
disableInstantCraft: true,
instantCraftUnlockFlag: 'myModWorkshopCertified',
baseDaysOverrideAfterFlag: { flag: 'myModWorkshopCertified', value: 2 },
```

With the flag at `1`, a learned recipe with these fields uses two base days and can be instant-crafted once the chosen tier is eligible. Test the same learned recipe with the flag unset and again after setting it to `1`.

## Starting Stability

Set `startingStability` on a `RecipeItem` to replace the default of 60 stability points. Use a smaller positive value when the recipe should offer a shorter crafting window, or a larger value when it should allow more actions before stabilization is needed. This is an absolute number of points, not a fraction of the default. Technique costs and stabilization effects still determine how long the craft lasts.

```typescript
startingStability: 40,
```

## Registering Recipes via the Mod API

### Add to the Sect Recipe Library

Register your recipe and its mod-owned output and ingredient items with `window.modAPI.actions.addItem` before adding a way to acquire it. Adding a recipe to the library makes it purchasable at the crafting hall:

```typescript
modAPI.actions.addRecipeToLibrary(myRecipe);
```

### Add to the Research System

Use `addResearchableRecipe` when obtaining an item should let the player research a recipe through the Vault of Infinite Reflections. Register the recipe and any mod-owned items with `addItem`, then pass the research item's exact `name`. The action creates a research entry for the item if needed.

```typescript
// Players who obtain ancientScroll can research myRecipe
modAPI.actions.addResearchableRecipe(ancientScroll.name, myRecipe);
```

To test the association, obtain the research item with the mod loaded and check that it can be queued at the Vault while the recipe is still unknown. Unveil the finished research and check that the recipe is learned.

## Full Example

```typescript
import type { RecipeItem } from 'afnm-types';
import recipeIcon from './assets/recipe-icon.png';
import { ironheartPill, ironheartPillPlus } from './items/ironheartPill';
import { ironwoodBark } from './items/ironwoodBark';
import { spiritCrystal } from './items/spiritCrystal';

export const ironheartPillRecipe: RecipeItem = {
  kind: 'recipe',
  name: 'Ironheart Pill Recipe',
  description: 'A tattered slip of parchment dense with alchemical notation.',
  icon: recipeIcon,
  rarity: 'mundane',
  realm: 'qiCondensation',
  stacks: 1,
  baseItem: ironheartPill,
  perfectItem: ironheartPillPlus,
  realmProgress: 'Middle',
  difficulty: 'medium',
  ingredients: [
    { item: ironwoodBark, quantity: 3 },
    { item: spiritCrystal, quantity: 1 },
  ],
};

// In a content module imported by your mod entry point:
for (const item of [ironheartPill, ironheartPillPlus, ironwoodBark, spiritCrystal]) {
  window.modAPI.actions.addItem(item);
}
window.modAPI.actions.addItem(ironheartPillRecipe);
window.modAPI.actions.addRecipeToLibrary(ironheartPillRecipe);
```

## Test the Recipe Challenge

Load the mod using the [packaging and testing guide](../guides/packaging-testing.md), obtain and learn the recipe through its configured acquisition route, and supply the listed ingredients. Start a manual craft with equipment and techniques representative of the intended tier. Check that Completion is achievable, then attempt a perfect result. If sublime crafting is available, test it separately with the intended harmony because its progress targets differ.

Change one setting at a time. Raise `difficulty` or `complexityMultiplier` when progress targets are too easy. Lower `startingStability` only when a tighter action window is the intended challenge. If you leave harmony selection open, try more than one unlocked harmony before deciding the recipe is balanced.
