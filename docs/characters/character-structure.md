---
layout: default
title: Character Structure
parent: Character System
nav_order: 1
---

# Character Structure

The `Character` interface defines the core structure for all NPCs in the game, from simple merchants to complex companions.

For an NPC with a `sparInteraction`, set `isGeneric: true` on the `Character` to award 3% of the Qi for the NPC's realm and progress on a sparring victory. Omit it or set it to `false` for 15%. The game rounds down and grants this reward before running your `victorySteps`.

## Core Character Interface

```typescript
interface Character {
  name: string; // Unique identifier
  talkLocation?: string;
  isGeneric?: boolean; // Set true for generic sparring partners, even those with personal names
  battleLoadout?: BattleArtLoadout; // Authored army-battle arts, equipped according to the character's current rank or realm
  displayName?: Translatable; // Optional display name (localisation key or plain string)
  allegiance: string | undefined; // Faction affiliation
  bio?: string; // Character description (optional)
  manualDescription?: string; // Alternate description used in certain UI contexts

  /** If present, this character is discovered as an authored sect roster member. */
  sectMembership?: SectCharacterMembership;

  condition: string; // When character appears

  /** Required grammatical gender, used for localization and romantic relationship filtering. */
  gender: 'male' | 'female' | 'neutral';

  /** Always active while following, without occupying a companion slot. */
  ignoresCompanionLimit?: boolean;
  /** Whether this character contributes to expedition entry costs when following. */
  paysExpeditionCost?: boolean;

  definitions: CharacterDefinition[]; // Realm-based definitions
  locationOverrides?: { condition: string; location: string }[]; // Story assignments, last match wins
  relationship?: CharacterRelationshipDefinition[]; // Companion only
  relationshipPaths?: Record<string, CharacterRelationshipDefinition[]>; // Named alternate relationship branches

  /** If set, this character can appear as an auction bidder when their condition is met. */
  auctionAppearance?: CharacterAuctionAppearance;

  followInteraction?: FollowCharacterDefinition; // Party mechanics

  portrait: string; // Portrait image path
  image: string; // Full character image
  imageScale?: number; // Image scaling factor
  combatIdleImage?: string; // Combat idle artwork, see Separate Combat Artwork below

  // Optional stance-specific pose images (used during combat display)
  supportImage?: { image: string; scale: number };
  defensiveImage?: { image: string; scale: number };
  utilityImage?: { image: string; scale: number };
  aggressiveImage?: { image: string; scale: number };
  offensiveImage?: { image: string; scale: number };
  hitImage?: { image: string; scale: number };

  // Optional conditional image override (replaces portrait, image, and pose images when condition is true)
  imageOverride?: {
    image: string;
    portrait: string;
    supportImage?: { image: string; scale: number };
    defensiveImage?: { image: string; scale: number };
    utilityImage?: { image: string; scale: number };
    aggressiveImage?: { image: string; scale: number };
    offensiveImage?: { image: string; scale: number };
    hitImage?: { image: string; scale: number };
    condition: string; // When this override is active
  }[];
}
```

To stage Talk conversations in a fixed setting, set `talkLocation` to a registered location name, for example `talkLocation: "First Mountain - Forgelord's Workshop"`. This sets the event location for regular Talk interactions and `speakToCharacter` quest conversations. Omit it to use the current location. To show a ceremony during a conversation, insert a [location step before the ceremony dialogue](../events/steps/speech.md#properties) and another to restore the conversation setting afterwards.

## Dialogue Poses

To change an NPC's expression for a line, import the artwork as shown [below](#separate-combat-artwork) and set `poses: { smiling: smilingImage }` on the [registered character](#registering-characters), where `smilingImage` is your imported image. Set `pose: 'smiling'` on the [speech step](../events/steps/speech.md) for that speaker. The step's `character` must match the active speaker for the pose to appear.

Use a `SpeechPose` key such as `smiling`, `angry`, or `worried` in both places. The last matching `imageOverride` supplies its own `poses` map. For a costume change, put the matching expressions on that override. If the requested pose is missing, the speaker uses the active outfit's `image`.

## Separate Combat Artwork

Set `Character.combatIdleImage` when an NPC needs a battle-ready idle pose while keeping their ordinary conversation artwork. It is an optional image URL on the top-level [Character interface](#core-character-interface), alongside `image` and `portrait`. The combat idle image also applies when the character supplies a following or team-up combat buff.

Place your artwork in `src/assets/` and import it from your content module, following the template's asset-import pattern. Starting with your complete character definition, assign the imported image before [registering the character](#registering-characters):

```typescript
import battleIdle from '../assets/wei-battle-idle.png';

myCharacter.combatIdleImage = battleIdle;
window.modAPI.actions.addCharacter(myCharacter);
```

Adjust the import path to your module's location. Keep `image` and `portrait` set for conversations and character browsing. In combat, a supplied `combatIdleImage` takes priority over both `image` and a matching `imageOverride` entry's `image`. If omitted, combat uses the ordinary image selection, including conditional overrides. Use the ordinary override system when combat should share the NPC's changing outfit or story-state image, and a dedicated combat idle image when the battle pose should stay consistent across those states.

The existing `supportImage`, `defensiveImage`, `utilityImage`, `aggressiveImage`, `offensiveImage`, and `hitImage` fields still select action poses. With a dedicated combat idle image, a matching conditional override can provide these poses, and missing poses fall back to the corresponding top-level fields. The combat idle image uses the character's `imageScale`, which defaults to `1`.

To test, load the mod and check the NPC's ordinary artwork, then start a spar or a [fightCharacter event](../events/steps/fightcharacter.md) against that registered character. Confirm the idle pose and scale, then check any action poses you supplied. If the character can follow or [team up](../events/steps/teamup.md), check their combat artwork in that role too. Repeat with any relevant image-override conditions enabled to verify the intended priority.

## Give a Dual Cultivation Partner Custom Poses

Set `Character.dualCultivationImageOverrides` on a partner you have configured for [dual cultivation](relationship-system.md#dual-cultivation). Use `image` for the partner's idle pose and `receivingImages.satisfaction` or `receivingImages.pain` for a brief reaction when a technique increases the corresponding value. Pain takes precedence if both increase. If the selected entry lacks art for that reaction, the idle pose stays visible.

The last matching entry supplies the whole set of poses. An optional `condition` can check game flags or live session values such as `pain` and `painThreshold`. An optional `lastUsedTechnique` matches the exact name of the most recent technique. If you supply both selectors, both must match. Place a general entry before more specific entries. If the winning entry omits `image` or no entry matches, the partner uses their ordinary character art, including any matching `imageOverride`.

For example, add a pain reaction while keeping the partner's ordinary idle art. Import the artwork as you would for combat and assign the field before [registering the character](#registering-characters):

```typescript
import wince from '../assets/wei-wince.png';

myCharacter.dualCultivationImageOverrides = [
  { receivingImages: { pain: wince } },
];
```

Start a session with your registered partner and use a technique that increases pain. Check that the reaction appears briefly and then returns to the idle art. For the player's side of the session, see [Give a Player Sprite a Dual Cultivation Pose](player-sprites.md#give-a-player-sprite-a-dual-cultivation-pose).

## Auction Appearance

If `auctionAppearance` is set, the character can appear as a bidder at the auction house when `condition` on the character is met. The game selects dialogue based on the character's relationship flags — dialogue sets are evaluated in order and the first whose `condition` passes is used.

```typescript
interface CharacterAuctionAppearance {
  funds: { min: number; max: number }; // Gold range the character brings to the auction
  minSpend: number;                    // Minimum amount they will bid
  maxSpend: number;                    // Maximum amount they will spend total
  /** Ordered dialogue sets — first whose condition passes is used. */
  dialogue: CharacterAuctionDialogue[];
}

interface CharacterAuctionDialogue {
  /** Flag expression evaluated against game flags. Use '1' for an unconditional fallback. */
  condition: string;
  opener: {
    none: string[];    // Lines used when making no bid (just watching)
    low: string[];     // Lines used when bidding a small amount
    medium: string[];  // Lines used when bidding a medium amount
    high: string[];    // Lines used when bidding aggressively
  };
  bowOut: string[];    // Lines used when dropping out of bidding
  bid: string[];       // Lines used when placing a bid
}
```

### Example: Auction Appearance

```typescript
const merchantAuction: CharacterAuctionAppearance = {
  funds: { min: 500, max: 2000 },
  minSpend: 100,
  maxSpend: 1500,
  dialogue: [
    {
      condition: 'relationship >= 2', // Friendly
      opener: {
        none: ["Interesting items today..."],
        low: ["I could use that."],
        medium: ["This is worth something."],
        high: ["I want this one badly."]
      },
      bowOut: ["Too rich for my blood."],
      bid: ["I raise the bid.", "Going up."]
    },
    {
      condition: '1', // Fallback
      opener: {
        none: ["Hmm."],
        low: ["Worth a small bid."],
        medium: ["Fair price."],
        high: ["I will have that."]
      },
      bowOut: ["I withdraw."],
      bid: ["Bid raised.", "Higher."]
    }
  ]
};
```

## Character Definitions

Characters can have multiple definitions that activate based on conditions, typically realm progression:

```typescript
type CharacterDefinition =
  | NeutralCharacterDefinition
  | EnemyCharacterDefinition
  | CompanionCharacterDefinition;
```

### Base Definition Properties

All character definitions share these core properties:

```typescript
interface BaseCharacterDefinition {
  kind: 'neutral' | 'enemy' | 'companion';

  condition: string; // When this definition is active

  realm: Realm; // Character's cultivation realm
  realmProgress: RealmProgress; // Early/Middle/Late

  stats: CharacterStats[]; // Combat statistics
  locations: CharacterLocation[]; // Where to find character

  encounters: CharacterEncounter[]; // Random events
  breakthroughEncounter?: CharacterEncounter; // Special encounter

  customInteractions?: CustomCharacterInteractionBlock[]; // Custom actions
}
```

### Companion Definition

Companions extend the base with party mechanics, relationship progression, and optional mount:

```typescript
interface CompanionCharacterDefinition extends BaseCharacterDefinition {
  kind: 'companion';

  breakthroughInteraction?: TalkCharacterInteraction;
  talkInteraction?: TalkCharacterInteraction[];
  shopInteraction?: ShopCharacterInteraction[];
  tradeInteraction?: TradeCharacterInteraction[];
  sparInteraction?: SparCharacterInteraction[];
  giftInteraction?: GiftCharacterInteraction[];
  craftingInteraction?: CraftingCharacterInteraction[];
  challengeInteraction?: ChallengeCharacterInteraction[];
  patrolInteraction?: PatrolCharacterInteraction[];
  aidBreakthroughInteraction?: AidBreakthroughCharacterInteraction[];

  /**
   * Mount the companion rides. Use a static MountItem or a DynamicMountDefinition
   * to swap mounts based on game flags (realm, quest completion, etc.).
   * Resolved at render time by `getCharacterMount(def, variables)`.
   */
  mount?: MountItem | DynamicMountDefinition;
}

/**
 * A mount that resolves at render time from a list of condition/mount pairs.
 * Lets a companion ride different mounts depending on in-game state (e.g.
 * breakthrough realm, quest completion) without splitting the companion into
 * separate definitions per mount.
 */
interface DynamicMountDefinition {
  kind: 'dynamic';
  /**
   * Evaluated in order against the current flag scope. The first entry whose
   * `condition` is truthy (non-zero) supplies the mount. If none match, the
   * companion is treated as mountless. Conditions follow the same expression
   * syntax as event/character conditions elsewhere in the codebase.
   */
  mounts: { condition: string; mount: MountItem }[];
}
```

## Character Stats

Combat statistics for when the character is fought:

```typescript
interface CharacterStats {
  condition: string; // When these stats apply
  stats: Omit<
    EnemyEntity,
    'name' | 'image' | 'imageScale' | 'realm' | 'realmProgress'
  >;
}
```

The stats field uses the same structure as `EnemyEntity` with these key properties:

```typescript
interface EnemyEntity {
  difficulty:
    | 'veryeasy'
    | 'easy'
    | 'mediumEasy'
    | 'medium'
    | 'medium+'
    | 'mediumhard'
    | 'hard'
    | 'hard+'
    | 'veryhard'
    | 'veryhard+'
    | 'veryhard++'
    | 'veryhard+++'
    | 'veryhard++++';

  battleLength:
    | 'halfround'
    | '1round'
    | 'veryshort'
    | 'short'
    | 'medium'
    | 'long'
    | 'verylong'
    | 'verylong+'
    | 'verylong++'
    | 'verylong+++'
    | 'verylong++++';

  stances: Stance[]; // Combat stances
  stanceRotation: StanceRule[]; // Rotation logic
  rotationOverrides: SingleStance[]; // Override conditions

  drops: {
    // Loot on defeat
    item: Item;
    amount: number;
    chance?: number;
    condition?: string;
  }[];

  talismans?: ItemDesc[]; // Equipment
  artefacts?: ItemDesc[];
  affinities?: Partial<Record<TechniqueElement, number>>; // School affinities

  // Optional properties
  pillsPerRound?: number;
  pills?: {
    condition: string;
    pill: CombatPillItem | ConcoctionItem | CombatItem;
  }[];
  qiDroplets?: number;
  spawnCondition?: {
    hpMult: number;
    buffs: Buff[];
  };
  statMultipliers?: {
    hp?: number;
    power?: number;
  };
}
```

### Stance Structure

```typescript
interface Stance {
  name: string;
  techniques: Technique[]; // Array of technique objects
}

// Stance rotation rules
type StanceRule = SingleStance | RandomStance;

interface SingleStance {
  kind: 'single';
  condition?: string;
  stance: string; // Stance name to use
  repeatable?: boolean;
  alternatives?: StanceRule[];
}

interface RandomStance {
  kind: 'random';
  condition?: string;
  stances: string[]; // Random stance names
  repeatable?: boolean;
  alternatives?: StanceRule[];
}
```

## Location System

### Assign a location during a quest phase

Set `Character.locationOverrides` when a registered NPC must stay at a specific location while a story flag is active. This field belongs on the complete `Character`, alongside `definitions`. It takes priority over following the player, ready relationship events and the active definition's travel rules:

```typescript
// Apply to your complete Character before registering it.
character.locationOverrides = [
  ...(character.locationOverrides ?? []),
  {
    condition: 'myMod_meetingActive == 1',
    location: 'Liang Tiao Village',
  },
];
window.modAPI.actions.addCharacter(character);
```

Each entry requires a `condition` [flag expression](../concepts/flags.md) and an existing location name. The last matching entry wins. With no matching entry, following, relationship events and definition travel rules determine the location. Use a mod-specific flag to activate the assignment and clear it when that phase ends. Reserve this field for assignments that should also take precedence while the NPC is following the player. Use a definition's location rules for ordinary travel.

Test with the flag unset, set to `1`, and cleared again. Repeat while the NPC is following you and while a relationship event is ready. If assignments can overlap, enable both flags and confirm that the final matching entry is the intended destination. See [Registering Characters](#registering-characters) for the complete registration workflow.

Characters otherwise move through the world using four location types:

### Static Location

Character stays at one location:

```typescript
{
  kind: 'static',
  condition: '1',
  location: 'Nine Mountain Sect'
}
```

### Wander Location

Character follows a set route:

```typescript
{
  kind: 'wander',
  condition: '1',
  route: [
    {
      location: 'Nine Mountain Sect',
      duration: { min: 2, max: 4 }  // Days at location
    },
    {
      location: 'Shen Henda City',
      duration: { min: 1, max: 2 }
    }
  ]
}
```

### Random Location

Character moves randomly between locations:

```typescript
{
  kind: 'random',
  condition: '1',
  locations: [
    {
      location: 'Crossroads',
      duration: { min: 1, max: 3 }
    },
    {
      location: 'Heian Forest',
      duration: { min: 2, max: 5 }
    }
  ]
}
```

### Star Location

Use `kind: 'star'` in a character definition's `locations` to place an NPC at an active fallen-star site. For example, a trader can seek a site with little remaining threat, while a challenger can seek the most dangerous site. Selection uses the site's remaining threat percentage.

Starting with your complete `Character`, replace the locations on the definition that should follow fallen stars, then [register the character](#registering-characters):

```typescript
import type { Character } from 'afnm-types';

const starVisitor: Character = {
  ...myCharacter,
  definitions: myCharacter.definitions.map((definition) => ({
    ...definition,
    locations: [{
      kind: 'star',
      condition: '1',
      mode: 'lowest',
      fallbackLocation: 'Liang Tiao Village',
    }],
  })),
};
window.modAPI.actions.addCharacter(starVisitor);
```

This example applies the same travel rule to every definition. Edit only the relevant definition if the NPC should follow stars during one stage of progression. Keep the character and definition conditions appropriate to when the NPC should be available. Location rules use [flag expressions](../concepts/flags.md), and the last matching location rule is selected. With no matching `locationOverrides` entry, a following character travels with the player instead of using this location rule. A ready relationship progression event can also override the location, as described in [Relationship System](relationship-system.md).

Choose `mode` according to the role you want the visitor to serve:

| Mode | Site selection | Authoring use |
| --- | --- | --- |
| `highest` | Greatest remaining threat above 0%. | A challenger seeking an uncleared site. |
| `lowest` | Least remaining threat below 100%. | A trader arriving after some threat has been cleared. |
| `more` | A site with remaining threat at or above `percentage`. | An NPC restricted to sites that still pose a substantial threat. |
| `less` | A site with remaining threat at or below `percentage`. | An NPC restricted to sites that have been substantially cleared. |

For `more` and `less`, supply a positive `percentage` on the 0–100 scale, such as `70` for 70%. Zero is not supported as a threshold by the current selector. If several sites qualify, these modes select the last qualifying site in the game's site order. They do not select the nearest site or the closest percentage match, so avoid designs that depend on either ordering.

Set `fallbackLocation` to an existing location name where the NPC can be found when there are no active sites. For `highest`, the fallback also applies if all active sites have 0% threat. For `lowest`, it applies if all have 100% threat. With `more` or `less`, active sites that all fail the threshold can leave the NPC without a resolved location. Do not rely on the fallback for that case. Prefer `highest` or `lowest` when a dependable fallback matters more than a strict threshold.

To test, load the registered character in a save with no active fallen stars and check the fallback. Then check a save with active sites at different threat levels, clear some threat, and confirm that the NPC's destination follows the chosen mode. For threshold modes, also test a case where no site qualifies. Keep the NPC out of the party and avoid a ready relationship event with a location override while checking this travel rule.

## Character Encounters

Random events that trigger when meeting the character:

```typescript
interface CharacterEncounter {
  id: string; // Unique encounter ID
  condition: string; // When encounter can trigger
  event: EventStep[]; // Event content
  cooldown?: { min: number; max: number }; // Days between triggers (omit for no cooldown)
  locations?: string[]; // Specific locations only
}
```

Example encounter:

```typescript
{
  id: 'pi_lip_crafting_request',
  condition: 'realm >= meridianOpening',
  cooldown: { min: 10, max: 20 },
  event: [
    {
      kind: 'text',
      text: 'Pi Lip waves you over excitedly.'
    },
    {
      kind: 'speech',
      character: 'Pi Lip',
      text: 'I need help gathering materials!'
    }
    // More event steps...
  ]
}
```

## Complete Example

```typescript
const myCharacter: Character = {
  gender: 'male',
  name: 'Scholar Wei',
  allegiance: 'Nine Mountains',
  bio: 'A dedicated researcher of ancient cultivation techniques...',

  condition: '1',  // Always available

  portrait: 'assets/wei_portrait.png',
  image: 'assets/wei_full.png',

  definitions: [
    {
      kind: 'neutral',
      condition: '1',
      realm: 'meridianOpening',
      realmProgress: 'Middle',

      stats: [{
        condition: '1',
        stats: {
          stanceRotation: [],
          rotationOverrides: [],
          difficulty: 'medium',
          battleLength: 'medium',
          stances: [],
          drops: [
            { item: window.modAPI.gameData.items['Spirit Stone'], amount: 50, chance: 1 }
          ],
          affinities: {
            celestial: 60
          }
        }
      }],

      locations: [{
        kind: 'static',
        condition: '1',
        location: 'Sect Library'
      }],

      encounters: [],

      talkInteraction: [{
        condition: '1',
        event: [
          {
            kind: 'speech',
            character: 'Scholar Wei',
            text: 'Knowledge is the path to immortality.'
          }
        ]
      }],

      shopInteraction: [{
        condition: '1',
        stock: {
          mundane: [],
          bodyForging: [],
          qiCondensation: [],
          coreFormation: [],
          pillarCreation: [],
          lifeFlourishing: [],
          worldShaping: [],
          innerGenesis: [],
          soulAscension: [],
          meridianOpening: [
            manualItem1,
            manualItem2
          ]
        },
        costMultiplier: 1.5,
        introSteps: [],
        exitSteps: []
      }]
    }
  ]
};
```

## Registering Characters

Add characters to your mod:

```typescript
window.modAPI.actions.addCharacter(myCharacter);
```
