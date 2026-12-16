import './fonts.css';
import './styles.css';
import { loadPlayer } from './player';

// The map modules read the player's dishes and progress when they load, so load the save first.
void (async () => {
  await loadPlayer();
  await import('./core');
  await import('./sprites');
  await import('./world');
  await import('./physics');
  await import('./land');
  await import('./view');
  await import('./input');
  await import('./ui');
  await import('./draw');
  await import('./boot');
})();
