# Isle website

One page, no build step, nothing loaded from outside. The notch at the top of the page is the real component
from the Electron Isle (`notch.js`, `notch.css`, `motion.css`, `icons.js`), fed with pretend data by `site.js`.
The page's colours are the notch's own style variables, so picking a style restyles the whole page.

- `./build.sh` copies the notch code, the 14 styles, the icon and the logo from `~/isle-electron` and `~/isle`.
- Preview: the "isle-site" entry in `~/.claude/launch.json` (port 8794), or `python3 -m http.server 8794`.
- The download button says "coming soon" until there is a release.
- Not online yet. Going online is Peter's call.

## How the page moves

The motion is not made up for this site. It is Peter's Springy animations set, copied from Chalkboard
(`ui/ui.css`, the springy block) and Picture Machines (`docs/style.css` + `docs/app.js`):

- `springy.css`: the two spring curves, the times, the keyframes (rise, arrive, turn, drip, draw, icopop) and the
  rules for buttons, rows of choices, cards, icons and panels. Classes start with `sp-`.
- `springy.js`: pull and stretch for pills (`pullFrames`, `placePill`, `glideCard`), buttons that lean toward the
  pointer, icons that pop. The one thing added: a panel below the fold waits until you scroll to it.

To use the set on another page: copy the two files, add the `sp-` classes, call `Springy.reveal()`.
The notch at the top keeps its own motion (`motion.css`), the same as in the app.
