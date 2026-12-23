# Games & Apps

Publish the root of the gh-pages branch with GitHub Pages. The landing page uses relative links so it also works under /web-apps/.

To add a project, give it its own directory and index.html. Add an article to the root index.html linking to that directory. Keep service workers inside each app directory and use distinct cache names.

Stillwater supports offline play after its first online load. To install, open Stillwater itself, then choose Add to Home Screen in Safari or Install in Firefox on Android. Open the installed app once online. The landing page also links to a standalone HTML download for browsers that run local files.

Mountainhome is plain ES modules with no build step, so it needs a web server (any static one) rather than a local file. The simulation in `mountainhome/sim.js` has no DOM code: run its checks with `node mountainhome/tests/sim.test.js` or `gjs -m mountainhome/tests/sim.test.js`. Raise the version in `mountainhome/sw.js` with every release. The dwarf sprites are third-party art outside the MIT licence; see `mountainhome/CREDITS.md`.
