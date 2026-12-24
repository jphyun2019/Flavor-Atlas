import './fonts.css';
import './styles.css';
import './motion.css';
import './visit.css';
import './share.css';
import './post.css';
import './recap.css';
import { startCover } from './cover';
import { initPress } from './motion';
import { loadPlayer } from './player';

// The map modules read the player's dishes and progress when they load, so load the save first.
startCover();
initPress();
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
