# Games & Apps

Publish the root of the gh-pages branch with GitHub Pages. The landing page uses relative links so it also works under /web-apps/.

To add a project, give it its own directory and index.html. Add an article to the root index.html linking to that directory. Keep service workers inside each app directory and use distinct cache names.

Stillwater supports offline play after its first online load. To install, open Stillwater itself, then choose Add to Home Screen in Safari or Install in Firefox on Android. Open the installed app once online. The landing page also links to a standalone HTML download for browsers that run local files.

Mountainhome is plain ES modules with no build step, so it needs a web server (any static one) rather than a local file. The simulation in `mountainhome/sim.js` has no DOM code: run its checks with `node mountainhome/tests/sim.test.js` or `gjs -m mountainhome/tests/sim.test.js`. Raise the version in `mountainhome/sw.js` with every release. The dwarf sprites are third-party art outside the MIT licence; see `mountainhome/CREDITS.md`.

Drop Republic is plain ES modules too, and needs a web server. The rules live in `sim.js`, `ai.js`, `battle.js`, `campaign.js` and `data.js`, none of which touch the DOM: check them with `node drop-republic/tests/sim.test.js`, and try a change of balance with `node drop-republic/tests/bot.js [games] [small|medium|large] [recruit|trooper|veteran|marshal] [enemies]`, which plays whole wars against the AI. Raise the version in `drop-republic/sw.js` with every release. The sprites, music and sound effects are generated: `drop-republic/tools/bake.py` renders the art (Python with numpy, Pillow, fonttools and brotli) and `drop-republic/tools/bake_audio.py` performs the score (numpy, scipy, numba, fluidsynth, the FluidR3 GM soundfont and ffmpeg). Neither is needed to run the game. See `drop-republic/CREDITS.md`.
