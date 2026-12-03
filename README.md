# Poolside: the towel race

A static browser game with no dependencies, build step or backend. Open `index.html` directly in a modern browser.

## How to play

- Press **Start** and click a free lounger. Your character walks around the pool and only claims the lounger on arrival.
- Five opponents claim random loungers: **Fortnox, Visma, Exact, SnelStart and AFAS**. Each player has six towels. Yours are white with the orange Bjorn Lunden logo; each opponent has a distinct towel colour.
- After placing their sixth towel, opponents automatically walk to their own seat in the Breakfast Bistro. The dining room has a buffet and set tables; the player overview shows who is heading to breakfast or dining.
- Whoever arrives first wins the lounger. Choose another one if you are too late. Placed towels cannot be removed by players.
- After placing six towels, click **Breakfast**. Once all 35 loungers are claimed, the attendant removes every towel and throws it into the pool. A new round starts automatically with a new layout.
- There are 36 towels for 35 loungers. If all loungers are claimed before you place six towels, you lose the round and can **Try again**.
- On small screens, scroll the pool horizontally. Loungers can also be reached using Tab and activated with Enter or Space.

The pool illustration and animations are drawn locally using Canvas. All logos are bundled locally, including on carried, placed and thrown towels. The game waits for the logos to load and displays an error if an asset is unavailable. Game state lasts only while the page remains open.

## Logo sources

Company names and logos belong to their respective owners. Their use identifies the players and does not imply affiliation or endorsement. These assets are not covered by this project's code licence.

| Company | Official source | Local asset |
| --- | --- | --- |
| Bjorn Lunden | [Website wordmark](https://bjornlunden.com/wp-content/uploads/Bjorn-Lunden-logo-text-1.svg) | `img/logos/bjorn-lunden.svg` |
| Fortnox | [Website wordmark](https://www.fortnox.se/images/fortnox-text-logo-white-svg.svg) | `img/logos/fortnox.svg` |
| Visma | [Official website, inline navigation logo](https://www.visma.com) | `img/logos/visma.svg` |
| Exact | [Official website, inline navigation logo](https://www.exact.com/nl) | `img/logos/exact.svg` |
| SnelStart | [Website logo](https://www.snelstart.nl/hubfs/2024/image/Logo.svg) | `img/logos/snelstart.svg` |
| AFAS | [Website logo](https://www.afas.nl/cx/KPHeader/01dd6e50c61f20cb/afas%20logo%20website.png) | `img/logos/afas.png` |

The Bjorn Lunden wordmark is recoloured orange to match the requested white-and-orange towel. The inline Visma and Exact vectors have explicit brand-red fills so they render independently of their websites' stylesheets. Logo proportions are preserved; white or dark-green backplates provide contrast on coloured towels.

## GitHub Pages

Publish the files in the repository. Under **Settings > Pages > Build and deployment**, choose **Deploy from a branch**, select the desired branch and **/(root)**, and save. All asset references are relative, so the game also works under a GitHub Pages project path.

## Tests

With Node.js:

```text
node --test js/game.test.cjs
```
