// Type surface for released SDKs that predate the progression API.
import type {
  ModAPI,
  ModOptionsFC,
  PhysicalStatistic,
  PlayerEntity,
  WorldAspect,
  Realm,
  Breakthrough,
  BreakthroughState,
  Background,
  CharactersState,
  RootState,
  InventoryState,
} from 'afnm-types';
export function supportsProgression(api: ModAPI): api is ModAPI & {
  progression: ModProgression;
  actions: {
    registerOptionsUI: (
      ui: ModOptionsFC,
      options: { saveOnly: boolean },
    ) => void;
  };
} {
  return 'progression' in api && !!api.progression;
}
interface ModProgression {
  stats: readonly PhysicalStatistic[];
  statNames: Record<PhysicalStatistic, string>;
  initialStats: PlayerEntity['physicalStats'];
  birthNames: readonly string[];
  mainAspects: readonly WorldAspect[];
  realms: readonly Realm[];
  remainingStatPoints: (stats: PlayerEntity['physicalStats']) => number;
  adjustStartingStat: (
    stats: PlayerEntity['physicalStats'],
    stat: PhysicalStatistic,
    change: -1 | 1,
  ) => PlayerEntity['physicalStats'];
  birthName: (stats: PlayerEntity['physicalStats']) => string;
  pillUsageFlag: (name: string) => string;
  minorPoints: (flags: Record<string, number>) => number;
  eligible: (
    definition: Breakthrough,
    player: PlayerEntity,
    bt: BreakthroughState,
  ) => boolean;
  resolve: (
    definition: Breakthrough,
    player: PlayerEntity,
    bt: BreakthroughState,
  ) => NonNullable<BreakthroughState['previous'][Realm]>;
  adjustStats: (
    player: PlayerEntity,
    grant: Pick<Background, 'physicalStats' | 'socialStats'>,
    direction: 1 | -1,
  ) => PlayerEntity;
  maxHp: (
    player: PlayerEntity,
    characters: CharactersState,
    bt: BreakthroughState,
  ) => number;
  exchangeItems: (
    inventory: InventoryState,
    take: { name: string; stacks: number }[],
    give: { name: string; stacks: number }[],
  ) => InventoryState | undefined;
  previewPillar: (
    state: RootState,
    layout: NonNullable<BreakthroughState['pillarCreation']>,
  ) =>
    | {
        pillar: NonNullable<BreakthroughState['pillarCreation']>;
        inventory: InventoryState;
        stability: number;
        negativeStability: number;
      }
    | undefined;
}
