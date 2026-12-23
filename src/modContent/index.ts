import { recordStart } from './allocation';
import { game, supported } from './api';
import { Options } from './Options';

if (supported(game)) {
  game.actions.registerOptionsUI(Options, { saveOnly: true });
  game.hooks.onNewGame((intent) => {
    const flags = { ...intent.flags };
    recordStart(intent.player, flags);
    return { ...intent, flags };
  });
} else if (game.components) {
  throw Error(
    'Respec Character needs a game build with the latest mod utilities.',
  );
}
