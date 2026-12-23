import { game, recordStart } from './allocation';
import { supportsProgression } from './api';
import { Options } from './Options';

if (supportsProgression(game)) {
  game.actions.registerOptionsUI(Options, { saveOnly: true });
  game.hooks.onNewGame((intent) => {
    const flags = { ...intent.flags };
    recordStart(intent.player, flags);
    return { ...intent, flags };
  });
} else if (game.components) {
  throw Error('Respec Character needs a game build with the progression API.');
}
