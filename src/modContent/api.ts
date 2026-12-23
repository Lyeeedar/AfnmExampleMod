// Declarations for game exports added since the installed SDK.
import type {
  ModAPI,
  ModOptionsFC,
  PlayerEntity,
  PhysicalStatistic,
  Realm,
  RealmProgress,
  WorldAspect,
  Background,
  Breakthrough,
  RequirementArgs,
  CharactersState,
  BreakthroughState,
  InventoryState,
  InventoryItemState,
  PillarShardItem,
  PositionAndRotation,
  Beam,
} from 'afnm-types';
export function supported(api: ModAPI): api is ModAPI & {
  actions: {
    registerOptionsUI: (
      ui: ModOptionsFC,
      options: { saveOnly: boolean },
    ) => void;
  };
  gameData: {
    physicalStatistics: readonly PhysicalStatistic[];
    physicalStatToName: Readonly<Record<PhysicalStatistic, string>>;
    realms: readonly Realm[];
    realmProgress: readonly RealmProgress[];
    initialStartingStats: PlayerEntity['physicalStats'];
    statBirthBackgrounds: readonly Pick<Background, 'name' | 'description'>[];
    majorWorldAspects: readonly WorldAspect[];
  };
  utils: {
    remainingStatPoints: (stats: PlayerEntity['physicalStats']) => number;
    adjustStartingStat: (
      stats: PlayerEntity['physicalStats'],
      stat: PhysicalStatistic,
      change: 1 | -1,
    ) => PlayerEntity['physicalStats'];
    getStatBirthBackground: (
      stats: PlayerEntity['physicalStats'],
    ) => Pick<Background, 'name' | 'description'>;
    pillUsageFlag: (name: string) => string;
    applyBreakthroughDynamicStats: (
      definition: Breakthrough,
      args: RequirementArgs,
    ) => Breakthrough;
    adjustCharacterStats: (
      player: PlayerEntity,
      grant: Pick<Background, 'physicalStats' | 'socialStats'>,
      direction: 1 | -1,
    ) => PlayerEntity;
    getOutOfCombatMaxHp: (
      player: PlayerEntity,
      characters: CharactersState,
      bt: BreakthroughState,
    ) => number;
    /** Mutates the supplied inventory. Use a writable copy for previews. */
    doAddItemBatch: (
      inventory: InventoryState,
      items: InventoryItemState[],
    ) => void;
    /** Mutates the supplied inventory. Use a writable copy for previews. */
    doRemoveItemBatch: (
      inventory: InventoryState,
      items: InventoryItemState[],
    ) => void;
    planPillarBoardEdit: (
      pillar: NonNullable<BreakthroughState['pillarCreation']>,
      items: InventoryItemState[],
      layout: Pick<
        NonNullable<BreakthroughState['pillarCreation']>,
        'grid' | 'shards'
      >,
      flags: Record<string, number>,
      skipMissing?: boolean,
    ) =>
      | {
          payload: {
            pillar: NonNullable<BreakthroughState['pillarCreation']>;
            consumed: InventoryItemState[];
            returned: InventoryItemState[];
          };
        }
      | undefined;
    simulateGrid: (
      grid: string[],
      placements: {
        shard: PillarShardItem;
        pos: PositionAndRotation;
        variantIndex?: number;
      }[],
    ) => {
      beams: Beam[];
      activatedShards: NonNullable<
        BreakthroughState['pillarCreation']
      >['activatedShards'];
    };
    getPillarCreationStats: (bt: BreakthroughState) => {
      stability: number;
      positiveStability: number;
      negativeStability: number;
      stats: PlayerEntity['physicalStats'];
      socialStats: Partial<PlayerEntity['socialStats']>;
    };
  };
} {
  return (
    !!api.utils &&
    'applyBreakthroughDynamicStats' in api.utils &&
    'planPillarBoardEdit' in api.utils
  );
}
export const game = window.modAPI;
export function exportsForGame() {
  if (!supported(game)) throw Error('Update the game to use Respec.');
  return game;
}
