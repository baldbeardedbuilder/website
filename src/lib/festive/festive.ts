/*
  Entry point for the seasonal decorations, imported only when Festive.astro's date check
  says we might be in season. Both seasons ship in this one bundle on purpose: splitting
  them pulls Vite's preload helper into the date check, which would then cost every page
  script all year.
*/
import shared from '../../styles/festive.css?url';
import { christmas, styles as christmasStyles } from './festive-christmas';
import { loadStyles, now, seasonFor, start } from './festive-core';
import { newyear, styles as newyearStyles } from './festive-newyear';

const id = seasonFor(now());
if (id) {
  const [season, styles] = id === 'christmas' ? [christmas, christmasStyles] : [newyear, newyearStyles];
  Promise.all([loadStyles(shared), loadStyles(styles)]).then(() => start(season));
}
