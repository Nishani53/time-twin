# Time Twin

**Which country's past looks most like your country today?**

Nepal today looks most like Vietnam in 2004. India looks like China in 2001. Poland looks like Portugal in 2006.

**Try it: https://nareshkhanal.com.np/time-twin/**

![Nepal today looks like Vietnam in 2004](https://nareshkhanal.com.np/time-twin/nepal/twin.png)

## The method

Each country in each year since 1960 is described by seven World Bank measures:

| Measure | World Bank code | Weight | Log scale |
|---|---|---|---|
| Income per person (GDP, 2015 US$) | NY.GDP.PCAP.KD | 1.5 | yes |
| Life expectancy | SP.DYN.LE00.IN | 1.0 | |
| Children per woman | SP.DYN.TFRT.IN | 1.0 | |
| Child deaths before age 5 | SH.DYN.MORT | 0.7 | yes |
| Farming, share of the economy | NV.AGR.TOTL.ZS | 1.0 | yes |
| People under 15 | SP.POP.0014.TO.ZS | 0.6 | |
| People 65 and older | SP.POP.65UP.TO.ZS | 0.6 | yes |

The measures are put on one common scale. The twin is the nearest neighbour: the country and year with the smallest weighted distance, in another country, at least 15 years ago.

Some choices, and why:

- **No phones or internet.** Nobody had them in 1970, so they would hide every older match.
- **No city share.** Each country decides what a city is. In Nepal the share doubled in ten years because places were given a new label.
- **A twin needs a million people or more.** Very small countries jump around too much.
- **No crisis years.** A year is left out if life expectancy fell by two years or more from its best level in the ten years before.
- **Gaps** of up to three years are filled with a straight line. The newest number is carried forward for at most two years.

## Choices on the page

- **Compare by** one number, several, or everything. With one number only, the years 5 and 10 years before count too, so a twin had the same level and was moving at the same speed.
- **Year:** go back to 1980 and see the twin of that time. The dotted line shows what really happened next.
- The link in the address bar remembers the choices, for example `/time-twin/nepal/?by=life&year=1990`.

## How good is it?

Run `python twin.py check` to repeat these tests.

**Is a match an accident of the weights?** Every weight was changed at random by up to 60%, 40 times. The same twin came first 83% of the time, and it was still in the top five almost every time.

**Does a twin tell you the future?** The program stood in each year from 1990 to 2003, used only what was known then, and guessed the next 20 years from the five nearest twins. Average error:

| Way to guess | Life expectancy (years) | Children per woman | Income (log) |
|---|---|---|---|
| Nothing changes | 5.90 | 0.88 | 0.41 |
| Same change as the 20 years before | 4.38 | 0.94 | 0.37 |
| Every country changes the same | 2.94 | 0.76 | **0.27** |
| Five nearest twins | **2.61** | **0.64** | 0.31 |

Twins help a little with health and family size. For income they do worse than a simple average, so the page does not use them as a forecast. These tests overlap in time, so they are weaker evidence than their number (about 2,000) suggests.

A twin has similar numbers. It does not have the same culture, history or future, and it does not mean that one country is ahead or behind.

## Run it yourself

```
pip install -r requirements.txt      # pictures also need rsvg-convert (librsvg)
python twin.py                       # print every twin
python build.py                      # make the website in the folder site
python -m unittest test_twin
```

On the 3rd of each month GitHub downloads the newest numbers (`data.py`), checks them and builds the site again. If the numbers look wrong, the old ones stay.

## Sources

- Data: [World Bank, World Development Indicators](https://data.worldbank.org/), CC BY 4.0. The first file came through the [open-numbers](https://github.com/open-numbers/ddf--open_numbers--world_development_indicators) copy.
- Map: [Natural Earth](https://www.naturalearthdata.com/) through [world-atlas](https://github.com/topojson/world-atlas). Borders are simplified.
- Flags: [circle-flags](https://github.com/HatScripts/circle-flags), MIT.
- Fonts: [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) and [Archivo](https://github.com/Omnibus-Type/Archivo), SIL Open Font License.

The code is under the MIT License.
