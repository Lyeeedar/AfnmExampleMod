import type { ModAPI } from 'afnm-types';

// Older game builds and the translation extractor may lack these utilities.
export function supported(api: ModAPI): boolean {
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
