// client:paint, an Astro client directive for the chapter players: show the text first, then load the player's code.
// With client:load the scripts compete with the first paint on a phone (largest paint about 3.0 s instead of 2.2 s).
// Order: first painted frame, then the fonts that frame asked for, then hydrate. The timer covers hidden tabs and lost fonts.
import type { ClientDirective } from 'astro';

const paint: ClientDirective = (load) => {
  let done = false;
  const go = async () => {
    if (done) return;
    done = true;
    await (await load())();
  };
  setTimeout(go, 2000);
  requestAnimationFrame(() => setTimeout(() => document.fonts.ready.then(() => requestAnimationFrame(() => setTimeout(go)))));
};

export default paint;
