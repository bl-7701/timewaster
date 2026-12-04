# Poolside: the towel race

A static browser game with no build step or backend. Serve the repository over HTTP (or deploy it to GitHub Pages) and open it in a modern browser with WebGL enabled. An internet connection is required to load the pinned Three.js renderer from cdnjs.

## Background music

The local `Wham - Club Tropicana.mp3` starts when **Start** is pressed and loops continuously across rounds at 35% volume. Use the audio controls beside Start to pause, mute or adjust the volume. Playback errors appear separately from game messages. Ensure you have the necessary music rights before publishing the audio on GitHub Pages; it is not covered by the project's code licence.

## How to play

- Press **Start** and click a free lounger. Your character walks around the pool and only claims the lounger on arrival.
- Five opponents claim random loungers: **Fortnox, Visma, Exact, SnelStart and AFAS**. Your character is yellow and Visma's is orange. Each player has six towels. Yours are yellow with an enlarged orange Bjorn Lunden bear logo, and Visma's towels are white; each opponent has a distinct towel colour.
- After placing their sixth towel, opponents automatically walk to their own seat in the Breakfast Bistro. The dining room has a buffet and set tables; the player overview shows who is heading to breakfast or dining.
- Each new round reduces all NPC decision waits by 10% of the previous round's duration (round 2: 90%, round 3: 81%). This applies to their initial wait, the wait after placing a towel and retries after losing a target. Walking speeds are unchanged.
- Whoever arrives first wins the lounger. Choose another one if you are too late. Placed towels cannot be removed by players.
- Adjacent beds (the immediately previous and next bed along the same side, excluding corners) cannot have towels from the same company. Each company may place at most two towels on each pool side. You walk to any selected bed, even if it is unusable or becomes claimed during the walk. Placement is checked on arrival: a refusal displays a prohibition icon for three seconds and an explanatory message, without spending a towel. Selecting another bed clears the icon. Opponents still choose only eligible beds.
- After placing six towels, click the **Breakfast Bistro dining room** (or focus it with Tab and press Enter). Its yellow outline shows when breakfast is available. Once all 36 loungers are claimed and you have gone to breakfast, a ten-second countdown precedes the poolmaster's arrival. The poolmaster removes every towel and throws it into the pool. A new round starts automatically with a new layout.
- There are 36 towels for 36 loungers. If the placement rules leave no legal moves for any player, everyone automatically heads to the dining room, even with fewer than six towels placed. After the same ten-second pause, the poolmaster collects all placed towels (leaving empty beds alone), and a fresh round starts automatically. No retry is required.
- The pool scales to the available width. Wide landscape screens put the header and player logos on the left, with rules and footer on the right, sizing the pool to the viewport height. Smaller screens use a stacked layout. Loungers can also be reached using Tab and activated with Enter or Space.

The poolside world is rendered in 3D with Three.js, including animated characters, loungers, umbrellas, palm trees, a Breakfast Bistro, and a shark swimming around the pool. All company logos are bundled locally and appear on carried, placed, and thrown towels. The game waits for the logos to load and displays an error if an asset is unavailable. Game state lasts only while the page remains open.

**Time wasted**, beside your towel score, counts active game time from Start until your character reaches their dining-room seat, including the walk to breakfast. It freezes during cleanup once you are seated and resets when the next round automatically starts. Hidden browser tabs pause game time.

Once the last thrown towel lands in the pool, the poolmaster displays a speech balloon saying **Everything unclaimed!** for five seconds before the next round starts. This also applies to blocked rounds.

## Logo sources

Company names and logos belong to their respective owners. Their use identifies the players and does not imply affiliation or endorsement. These assets are not covered by this project's code licence.

| Company | Official source | Local asset |
| --- | --- | --- |
| Bjorn Lunden | [Official bear-face logo](https://bjornlunden.com/wp-content/uploads/blg-logo-white-nose-2.svg) | `img/logos/bjorn-lunden.svg` |
| Fortnox | [Website wordmark](https://www.fortnox.se/images/fortnox-text-logo-white-svg.svg) | `img/logos/fortnox.svg` |
| Visma | [Official website, inline navigation logo](https://www.visma.com) | `img/logos/visma.svg` |
| Exact | [Official website, inline navigation logo](https://www.exact.com/nl) | `img/logos/exact.svg` |
| SnelStart | [Website logo](https://www.snelstart.nl/hubfs/2024/image/Logo.svg) | `img/logos/snelstart.svg` |
| AFAS | [Website logo](https://www.afas.nl/cx/KPHeader/01dd6e50c61f20cb/afas%20logo%20website.png) | `img/logos/afas.png` |

The Bjorn Lunden bear face is recoloured orange on a yellow towel; its white muzzle and black nose are preserved. Its logo is enlarged on placed, carried and thrown towels. The inline Visma and Exact vectors have explicit brand-red fills so they render independently of their websites' stylesheets. Logo proportions are preserved; white or dark-green backplates provide contrast on other companies' towels.

## GitHub Pages

Publish the files in the repository. Under **Settings > Pages > Build and deployment**, choose **Deploy from a branch**, select the desired branch and **/(root)**, and save. All asset references are relative, so the game also works under a GitHub Pages project path.

## Tests

With Node.js:

```text
node --test js/game.test.cjs
```
