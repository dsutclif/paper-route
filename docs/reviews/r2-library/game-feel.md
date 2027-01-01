# R2 library look: game-feel designer (seat `game-feel`), line 1 Readability

Judged from sheet-library-mid.png and sheet-library-low.png at 844x390, plus b-l.png. Question asked: could a flying player read the dart, the hazards and the safe air at a glance?

## Three flaws
1. **Hazards blend into the set (still 1, "fallen atlas").** The one authored obstacle is a dark horizontal beam across the aisle at about 40% height. It is dark brown against near-black shelf shadow, with no rim light, no colour shift and no silhouette against the bright ceiling. The far book stacks on the green carpet are small and low-value. A player would see the beam about the time they hit it. Hazard language is missing entirely: nothing separates "obstacle" from "shelf".
2. **Every surface has the same busy texture, so there is no safe-air read (stills 0, 2, 3).** Both walls are spines of mixed red, green and gold at the same density and value all the way to the vanishing point. The open aisle is the only calm region. It is a narrow wedge, and shelf noise at the edges competes with it. The eye goes to the window or the lamp, not to the gap. Still 4 (reading corner) has no readable corridor: a table, a shelf and a blown window, with no indication of where to steer.
3. **The dart is large and low in contrast where the floor is pale (stills 3, 4 low; 0, 1 mid).** It is cream-white, about 20% of frame width and 25% of height, centred at the bottom edge. Against the pale floor planks (still 3) and the sunlit floor (still 4) it almost vanishes. Against dark carpet (still 2) it is fine. It also hides the floor directly ahead, which is where a dive would go. It is shaded flat, with no rim or shadow, so it does not read as a held object, and its pale tone competes with the window for brightness.

Secondary: the window shaft and the lamp in still 0 are the strongest reads and work as a heading beacon. But the window is clipped to pure white in 3 and 4 (mid and low), so its frame and any bar across it are lost.

## Anchor ranking
1. The 5 (Sable or the baked hall): a clear key light, a calm floor plane and gaps read because value planes separate depth.
2. This library: rich, a real depth hierarchy, but hazards are not authored as shapes.
3. The 1 (b-l.png): the chimney and flags pop on a clear sky. It is a flat sky with a 1990s feel, yet it is instantly readable. The library is far richer but a little less readable than the old build on hazard clarity. This is the price of richness, not a reason to go back.

The library sits well above the 1 in look and below the 5 in readability, as it should for a first slice.

## Score
- **1 Readability: 2.5.** Evidence: the canyon start (still 0) is readable (carpet lane, centred window and lamp lead the eye), but hazards (still 1) and open space (still 4) fail the phone-size glance test; the dart washes out on light floors. The low tier is the same as mid, which is fair: the low tier also loses the window glow halo, so the beacon is weaker there.

## The three changes that would raise line 1 most
1. **Author the hazard read.** Give every obstacle (fallen atlas, book stacks, crossbars, ladder) a shared hazard signature. Give it a warm rim-light strip or bright painted edge (about 15% brighter than neighbours, a cream page edge or brass trim), plus a value step from the background, so it is lighter than the shelf shadow behind it. Add a baked pool of light on the floor beneath so the obstacle has a contact shadow and a halo. Make the atlas at least 1.5 m wide and 0.4 m thick, with cream page edges toward the player, and let it break the silhouette against the ceiling.
2. **Calm the safe air.** Dim and desaturate the spines in the outer 25% of each wall (about 30% darker, a narrower hue range, baked vignette into the vertex colours) and keep the aisle centre lane free of detail. Light the aisle floor and ceiling band (a lamp-pool chain every 6 m) so the passable volume reads as the brightest, calmest region. In the reading corner add a lit path: a window shaft falling across the gap, or a floor rug marking the line.
3. **Fix the dart contrast and size.** Drop the dart to about 60% of its current size and lower it so it clears the lower 15% of the frame. Give it a darker edge or a warm shadow side (cool-grey underside, 1 px warm rim on the lit side), so it holds on pale floors. Add a soft dark contact blob on the surface below it. Tone-map the window to keep the mullions (cap the emissive at about 1.6x bloom threshold) so the beacon keeps its bars and remains a goal shape.
