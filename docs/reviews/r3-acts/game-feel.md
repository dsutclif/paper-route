# R3 game-feel seat (lines 1, 4, 9)

## Flaws before scoring
**Act 1 (attic to rooftops)**
1. bedroom-mid fly-5: terracotta roof fills the lower half edge to edge. The only gap is a thin strip, so safe air is not readable. Hazard and floor are the same warm orange.
2. fly-1 to fly-7: five frames of the same flat roof with chimneys, aerials and a tank. There is no intro/build/peak shape and no sideways choice I can see. Chimneys in fly-3 are clear, but they are the only real gate.
3. fly-9: the window payoff is a 2 m orange box, with a smeared floor from motion blur. The landing is the weakest frame of the act. Also, the hint text sits over the clothesline in fly-1 and is hard to read.

**Act 2 (library)**
1. fly-3 (mid and low): a 12-sided white lamp fills a quarter of the screen. It is a faceted blob, it hides the room, and it reads as a hazard when it is not.
2. fly-0: a flat untextured red and brown slab fills the lower left. It is a first-frame asset failure. Low fly-2 also shows a stretched, smeared book stack on the left edge.
3. fly-6 and fly-7: green book-bar hazards sit against green-spined shelves. The stamp in fly-7 blends into the shelves. Hazard and background share a value and hue.

## Scores
| Line | Act 1 | Act 2 |
|---|---|---|
| 1 Readability | 3.0 | 3.0 |
| 4 Level design | 2.5 | 3.0 |
| 9 Comfort | 3.5 | 3.5 |

**Readability.** Act 1 chimneys (fly-3) and the water tank (fly-7) are instant. The orange roof (fly-5) and the windows (fly-8) are not. In act 2 the book stacks in fly-4 read well, but the lamp blob and the shelf-coloured bars do not. The UI is clean at 390x844, but the hint overlaps the play area.
**Level design.** The library has a real arc: corridor, open hall, case, corridor, globe room, window, city. It has the only readable sideways choice (the case in fly-5). Act 1 is a flat rooftop tour with no peak, and the window payoff is the same size as the ordinary windows.
**Comfort.** I see no flashes, and bank and pitch look restrained. 88 deg portrait FOV shows corridor stretch in ui-fly-390x844. Motion blur smears floors in fly-9, and I could not tell whether it follows the reduce-motion toggle. This is evidence from stills only.

## Changes that would raise the lowest line (act 1 level design)
1. Give act 1 an authored peak: a 3-chimney slalom with one clear wide gap and one narrow shortcut, then a clothesline drop. Make the window payoff bigger, with a lit frame and a gap to aim at.
2. Break up the orange roof: a darker ridge line, a visible gap, and a value step against the floor.
3. Add a non-colour hazard cue: a pale rim-light or outline on every hazard, and a dark value band behind book stacks.
4. Replace the lamp with a smooth sphere at 0.4 scale, and textured geometry for the fly-0 slab.
5. Move the hint out of the upper band and fade it after the first tap.
6. Turn off motion blur under reduce-motion, and cap it at the window entry.
