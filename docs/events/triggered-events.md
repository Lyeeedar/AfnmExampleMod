---
layout: default
title: Triggered Events
parent: Events System
nav_order: 3
description: 'Automatic event triggering system'
---

# Triggered Events

## Introduction

Triggered Events provide a powerful system for automatically starting [Events](events) based on specific conditions and player context. They watch for opportunities to fire events when players are on certain screens, at specific locations, or when particular conditions are met.

This system enables dynamic, responsive content that enhances the player experience without requiring manual interaction - from location introductions and random encounters to progression gates and recurring seasonal events.

## Understanding Triggered Events

A **TriggeredEvent** wraps a [GameEvent](events) with trigger conditions that control when and where it activates automatically:

```typescript
import {
  TriggeredEvent,
  GameEvent,
  GameScreen,
  RootState,
} from 'afnm-types';

interface TriggeredEvent {
  event: GameEvent; // Event content and location
  prepareEvent?: (state: RootState) => GameEvent; // Build content when the trigger fires
  name: string; // Unique identifier for this trigger
  trigger: string; // Condition expression for when to trigger
  screens: GameScreen[]; // Which game screens this can activate on
  locations?: string[]; // Optional: specific locations for triggering
  triggerChance?: number; // Optional: random chance (0.0-1.0) to trigger
  resetMonths?: {
    // Optional: cooldown between triggers. If not specified, a trigger can only ever run once
    min: number;
    max: number;
  };
  minLocationCharacters?: number; // Minimum eligible NPCs at the current location
  requiredLocationCharacters?: string[]; // All named NPCs must be at the current location
  usesCooldown?: boolean; // Optional: uses global encounter cooldown (3 days)
  repeatPenaltyMonths?: number; // Optional: soft decay window (months) applied each time this event fires (default 72, i.e. 6 years)
}
```

## Deep Dive: Trigger Mechanics

### How Triggered Events Work

1. **Context Evaluation** - Game checks all TriggeredEvents for current screen/location combination
2. **Condition Testing** - Evaluates `trigger` expression using current [flags](../concepts/flags) and game state
3. **Random Chance** - Applies `triggerChance` probability if specified
4. **Cooldown Verification** - Ensures cooldown period has passed since last trigger
5. **Event Execution** - Processes the GameEvent's steps in sequence if all conditions pass

### Prepare content when the trigger fires

Use `prepareEvent` on a definition registered with `window.modAPI.actions.addTriggeredEvent` when the scene needs to refer to something that can change during play, such as the player's current equipment. After the trigger checks pass, the callback receives the current game state and returns the `GameEvent` to start. Read that state to build the event and use event steps for any changes the scene should make. The required `event` supplies the location even when you provide a callback. Set `event.location` to an empty string to use the player's current location. When you omit the callback, the game uses `event` for the content as well.

### Repeat Penalty

Each time a TriggeredEvent fires, the game applies a repeat penalty that temporarily reduces its triggerChance. This prevents the same event from monopolising a locations trigger slots by making it progressively rarer after it fires, before gradually recovering over time.

The penalty works as follows:

1. On fire - the events trigger chance is scaled down by up to 90% immediately after it fires
2. Decay - the penalty linearly recovers back to 0 over repeatPenaltyMonths (default: 72 months, i.e. 6 years)
3. Stacking - each subsequent fire resets the decay window and applies a fresh penalty

This is a soft mechanism: it reduces the probability of re-triggering rather than blocking it outright. The resetMonths cooldown (if set) still provides a hard lockout window, and the repeat penalty applies on top of it once the cooldown expires.

Use repeatPenaltyMonths to override the default decay window for a specific event:
```typescript
// Decay back to full chance in 12 months instead of 72
repeatPenaltyMonths: 12,
```

The repeat penalty only applies to TriggeredEvent. LocationEvent uses a separate repeat-suppression system and is unaffected.

### Trigger Conditions

The `trigger` field uses [flag expressions](../concepts/flags) to determine when an event can fire:

```typescript
// Simple conditions
trigger: '1'; // Always trigger when other conditions met
trigger: 'tutorialComplete == 0'; // Only if tutorial hasn't been completed
trigger: 'realm >= coreFormation'; // Only for Core Formation realm or higher

// Complex conditions
trigger: 'realm >= qiCondensation && visitedLocation == 0'; // High realm, first visit
trigger: 'power >= 100 && hasSpecialItem == 1'; // Strong with specific item
trigger: 'yearMonth >= 6 && yearMonth <= 8'; // Summer months only
```

To start a commission only after the player owns a sufficiently high-quality piece, use a condition such as `trigger: 'highestOwnedQuality >= 15'`. This flag is the highest Harmony quality value among items in inventory, storage, equipped gear, and the player's active condensation art. It is `0` if none have a positive value. To test the gate, enter an allowed screen with a fresh save below the threshold, then enter it again with a qualifying item.

### Screen and Location Targeting

**Screen Targeting** - Set `screens` to the `GameScreen` identifiers where the encounter should be allowed to interrupt play. Use `'location'` for an exploration encounter, `'market'` for a shopping encounter, or `'recipe'` for an encounter on the recipe screen. The array permits several screens:

```typescript
screens: ['location']; // Only while on the location screen
screens: ['location', 'market']; // At either of these screens
screens: ['recipe']; // At the recipe screen
```

These values must be members of `GameScreen` from `afnm-types`. Select the screen where the encounter belongs rather than a component name or a label visible in the interface. Active crafting is not an allowed `TriggeredEvent.screens` target. For events tied to a crafting challenge, use a [Crafting Step](steps/crafting) in an event instead.

To test the screen restriction, register the definition with `window.modAPI.actions.addTriggeredEvent` as shown in the [location introduction example](#location-introduction-event). Use a fresh save for a one-time trigger, meet its location and flag conditions, and visit both an allowed screen and an excluded screen. Leave `triggerChance` unset while isolating screen restrictions, then restore the intended probability for encounter testing. The `screens` restriction does not replace `locations` or `trigger`. All must permit the encounter.

**Location Targeting** - The optional `locations` array restricts triggering to specific places:

```typescript
locations: ['Crystal Shore']; // Only at Crystal Shore
locations: ['Sect Grounds', 'Ancient Library']; // Multiple specific locations
// Omit locations array = can trigger anywhere (if screen matches)
```

### Require NPCs to Be Present

Use `requiredLocationCharacters` when an encounter needs specific speakers to be physically present, and `minLocationCharacters` when it needs a crowd of any eligible NPCs. These checks restrict when the event can start. They do not move or spawn characters. Register your NPCs with `window.modAPI.actions.addCharacter` and configure their [appearance conditions and locations](../characters/character-structure) before registering the encounter.

- `requiredLocationCharacters` is an array of exact registered character names. Every named character must have initialized character data, pass their appearance condition, and resolve to the player's current location. A missing or unavailable name blocks the encounter. Omit the field or use `[]` if no specific NPC is needed.
- `minLocationCharacters` is a minimum count of eligible registered NPCs, excluding the player. Use a positive integer, such as `2`, for an encounter needing at least two NPCs. Counted characters must pass their appearance conditions and have initialized data and a current definition. Beaten enemy definitions do not count. Omit the field or use `0` for no minimum.

Following characters resolve to the player's current location for these checks, provided their appearance conditions still pass. Other NPCs use their configured locations, including applicable story and relationship assignments. Named requirements do not apply the count's beaten-enemy exclusion, so use them for the specific participants you need rather than as a substitute for a crowd requirement. When both fields are supplied, both must pass. Named participants can also contribute to the minimum count if eligible.

For example, to make the [library introduction below](#location-introduction-event) wait for its librarian, add the named requirement to that definition:

```typescript
const staffedLibraryIntro: TriggeredEvent = {
  ...libraryIntroTrigger,
  name: 'exampleModStaffedLibraryIntro',
  requiredLocationCharacters: ['Ancient Librarian'],
};

window.modAPI.actions.addTriggeredEvent(staffedLibraryIntro);
```

Place this snippet after the `libraryIntroTrigger` definition below and register this version instead of `libraryIntroTrigger`. Ensure the mod's content entry point imports its module, and register Ancient Librarian at Ancient Library using the exact names in the example. Add `minLocationCharacters: 2` only if the scene also requires another eligible NPC. This additional minimum is a design choice, not a requirement for dialogue.

Test on fresh saves before the one-time trigger has fired. First make a required NPC absent or make their appearance condition fail, and confirm the encounter stays blocked. Then place all required NPCs at the location and confirm it can start. If using a minimum count, repeat with one fewer than the required number and then with enough NPCs. Test a follower separately if the encounter is meant to work while that character travels with the player. Keep screen, location, flag and chance restrictions permissive while isolating these checks.

## Practical Examples

### Location Introduction Event

Perfect for first-time location visits:

```typescript
import { GameEvent, TriggeredEvent } from 'afnm-types';

const ancientLibraryIntro: GameEvent = {
  location: 'Ancient Library',
  steps: [
    {
      kind: 'text',
      text: 'Towering shelves stretch into shadow, filled with countless scrolls and tomes. The air itself seems heavy with accumulated knowledge.',
    },
    {
      kind: 'speech',
      character: 'Ancient Librarian',
      text: 'Welcome, seeker. These halls have waited long for one with your... potential.',
    },
    {
      kind: 'flag',
      flag: 'discoveredAncientLibrary',
      value: '1',
      global: true,
    },
  ],
};

const libraryIntroTrigger: TriggeredEvent = {
  event: ancientLibraryIntro,
  name: 'ancientLibraryFirstVisit',
  trigger: 'discoveredAncientLibrary == 0', // First visit only
  screens: ['location'],
  locations: ['Ancient Library'],
};

// Register with your mod
window.modAPI.actions.addTriggeredEvent(libraryIntroTrigger);
```

### Random Encounter System

Create chance-based encounters while exploring:

```typescript
import { GameEvent, TriggeredEvent } from 'afnm-types';

const mysteriousStranger: GameEvent = {
  location: 'Mountain Path',
  steps: [
    {
      kind: 'text',
      text: 'A hooded figure emerges from the mountain mists, blocking your path.',
    },
    {
      kind: 'speech',
      character: 'Mysterious Cultivator',
      text: 'Your cultivation shows promise. Perhaps you are worthy of this test...',
    },
    {
      kind: 'choice',
      choices: [
        {
          text: 'Accept the challenge',
          children: [
            //...
          ],
        },
        {
          text: 'Politely decline',
          children: [
            {
              kind: 'speech',
              character: 'Mysterious Cultivator',
              text: "Wisdom in knowing one's limits. We shall meet again.",
            },
          ],
        },
      ],
    },
  ],
};

const strangerEncounter: TriggeredEvent = {
  event: mysteriousStranger,
  name: 'mountainPathStranger',
  trigger: 'realm >= meridianOpening',
  screens: ['location'],
  locations: ['Mountain Path', 'High Peaks'],
  triggerChance: 0.15, // 15% chance when conditions met
  resetMonths: { min: 2, max: 4 }, // 2-4 months between encounters
  usesCooldown: true, // Uses global encounter cooldown
};
```

### Progression Gate Event

Trigger story events when player reaches milestones:

```typescript
const realmBreakthroughCelebration: GameEvent = {
  location: 'Sect Grounds',
  steps: [
    {
      kind: 'text',
      text: 'Your breakthrough to Core Formation sends ripples through the sect. Fellow disciples gather to witness your transformed spiritual presence.',
    },
    {
      kind: 'speech',
      character: 'Sect Master',
      text: 'Excellent progress! Your dedication has earned you access to the Inner Sanctum.',
    },
    {
      kind: 'unlockLocation',
      location: 'Inner Sanctum',
    },
    {
      kind: 'addItem',
      item: { name: 'Core Formation Recognition Token' },
      amount: '1',
    },
  ],
};

const breakthroughTrigger: TriggeredEvent = {
  event: realmBreakthroughCelebration,
  name: 'coreFormationCelebration',
  trigger: 'realm >= coreFormation && coreFormationCelebrated == 0', // Just reached Core Formation
  screens: ['location'],
  locations: ['Sect Grounds'],
};
```

### Seasonal/Timed Events

Create events that occur during specific time periods:

```typescript
const springFestival: GameEvent = {
  location: 'Village Square',
  steps: [
    {
      kind: 'text',
      text: 'The annual Spring Blossom Festival fills the village with celebration. Colorful banners flutter in the warm breeze.',
    },
    {
      kind: 'choice',
      choices: [
        {
          text: 'Participate in the cultivation contest',
          children: [
            {
              kind: 'text',
              text: 'You demonstrate your techniques to enthusiastic crowds.',
            },
            {
              kind: 'flag',
              flag: 'springFestivalParticipant',
              value: '1',
              global: true,
            },
          ],
        },
        {
          text: 'Enjoy the festivities quietly',
          children: [
            {
              kind: 'text',
              text: 'You find peace in observing the joyful celebrations.',
            },
          ],
        },
      ],
    },
  ],
};

const festivalTrigger: TriggeredEvent = {
  event: springFestival,
  name: 'springBlossomFestival',
  trigger: 'yearMonth == 3', // The third month, once per year
  screens: ['location'],
  locations: ['Village Square'],
  resetMonths: { min: 12, max: 12 }, // Annual event
};
```

## Advanced Techniques

### Multi-Stage Story Events

Use flags to create continuing storylines:

```typescript
// First encounter
const mysteryBegins: TriggeredEvent = {
  event: {
    location: 'Forest Path',
    steps: [
      {
        kind: 'text',
        text: 'You discover strange tracks leading deeper into the forest.',
      },
      { kind: 'flag', flag: 'mysteryTracks', value: '1', global: true },
    ],
  },
  name: 'mysteryTracksDiscovery',
  trigger: 'mysteryTracks == 0',
  screens: ['location'],
  locations: ['Forest Path'],
  triggerChance: 0.3,
};

// Follow-up encounter
const mysteryDeepens: TriggeredEvent = {
  event: {
    location: 'Deep Forest',
    steps: [
      {
        kind: 'text',
        text: "The tracks lead to an abandoned cultivator's retreat.",
      },
      { kind: 'flag', flag: 'foundRetreat', value: '1', global: true },
    ],
  },
  name: 'mysteryRetreatDiscovery',
  trigger: 'mysteryTracks >= 1 && foundRetreat == 0',
  screens: ['location'],
  locations: ['Deep Forest'],
};
```

### Conditional Complexity

Create sophisticated triggering logic:

```typescript
const masterEncounter: TriggeredEvent = {
  event: masterTeachingEvent,
  name: 'hiddenMasterAppears',
  trigger: `
    realm >= coreFormation && 
    power >= 200 && 
    (helpedVillagers >= 5 || defeatedBandits >= 3) &&
    visitedAllBasicLocations == 1 &&
    masterEncountered == 0
  `, // Complex multi-condition trigger
  screens: ['location'],
  triggerChance: 0.4,
  resetMonths: { min: 6, max: 12 },
};
```

### Dynamic Location Targeting

Use arrays for flexible location targeting:

```typescript
const wanderingMerchant: TriggeredEvent = {
  event: merchantEvent,
  name: 'wanderingMerchantAppears',
  trigger: '1', // Always available
  screens: ['location'],
  locations: [
    'Village Square',
    'Town Center',
    'Crossroads',
    'Market District',
    'Sect Gates',
  ], // Can appear at multiple trading locations
  triggerChance: 0.05, // Rare encounter
  resetMonths: { min: 1, max: 3 },
};
```

## When to Use Triggered Events

Triggered Events are ideal for:

### **Location Introductions**

First-time visit events that set atmosphere and context

### **Random Encounters**

Chance-based events that add unpredictability to exploration

### **Progression Gates**

Events that fire when players reach certain milestones or achievements

### **Recurring Events**

Events that repeat with cooldowns - seasonal festivals, merchant visits, etc.

### **Contextual Events**

Events specific to certain screens, locations, or game states

### **Atmospheric Events**

Background events that enhance immersion without requiring direct interaction

## Alternative Event Triggering

Remember, TriggeredEvents are just one way to start events. Events can also be initiated through:

- **Character Interactions** - Talking to, trading with, or fighting NPCs
- **Location Events** - Built into location definitions for guaranteed triggers
- **Quest Steps** - Events as part of structured quest progression
- **Calendar Events** - Scheduled events tied to specific dates
