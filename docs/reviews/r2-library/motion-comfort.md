# R2 library review: motion comfort seat (line 9 Comfort)

Stills only (sheet-library-mid, sheet-library-low, b-l). Comfort is mostly dynamic, so this scores what stills can show and marks the rest as unproven.

## Three flaws
1. **Clipped, unbloomed-edge window against near-black walls (stills 2, 3, 4, both tiers).** In still 4 the window is a flat white-cream quad, roughly 12-15% of the frame, beside a room at about 5-15% luminance. Flying toward it (the act 5 exit) the contrast ratio jumps by more than 10:1 inside 1-2 s. That is the exact dark-to-bright transition the seat was asked about. It is not a flash, but with no adaptation ramp it reads as glare and the hazard cue ("the way through is where the light is") becomes painful, not inviting.
2. **Dart blocks a solid bottom-centre wedge in every frame.** It spans about 28% of frame height and about 30% of width at its base (about 4% of frame area). Acceptable as a body cue, but it is opaque, bright (near-white on a dark set) and sits at the fixation-adjacent lower centre, so it is the brightest large thing in most stills. In still 1 it hides the carpet line where the safe path is. Its brightness competes with the window for attention and drives eye adaptation back and forth.
3. **Dense high-frequency repeat detail at speed (stills 0, 1, 3).** Hundreds of thin book spines and shelf rails converge into a narrow canyon (about 2 m wide at close range). Peripheral motion of fine vertical stripes at 97 deg horizontal FOV is a known vection and shimmer trigger. Mid-tier stills show aliasing on distant spines. Dust motes (still 4) add further unstructured motion and must obey reduce-motion.

## Anchors ranking (comfort-relevant and overall look)
5 (Sable/baked hall) > this library > 1 (b-l.png). The library has baked AO, value planes and a focal light. b-l.png is flat with no depth cues, though it is comfortable by being static and sparse. The library is below the 5 mostly on window bloom control and contrast management.

## Score
**9 Comfort: 3.0 (provisional).** Evidence:
- FOV: the stills look like the SPEC landscape 55 deg vertical. No fisheye stretching at the edges. Pass.
- Dart occupancy: about 4% of area, below the level that causes claustrophobia or hides hazards. Pass.
- Flashes: none in stills; but the only bright plane is a static clipped window. No ramp or eased exposure is visible, and none is specified. Fail-ish.
- Colour-blind hazard language: shelves and hazards are dark red/brown on dark brown (stills 1, 3). The fallen-atlas obstacle in still 1 is very low contrast against the floor, and I cannot confirm 3:1. Weak.
- Reduce-motion, bank, pitch and the 100 ms camera smoothing cannot be judged from stills; not counted for or against.
Cap at 3.0 until a flight capture shows the window approach, and the low tier looks the same as mid here.

## Three changes that would raise the line most
1. **Tame the window transition.** Bake a softer falloff: a glow gradient on the window reveal, lift the wall near the window to about 25-30% luminance (a warm wash on the sill and adjacent wall), and cap window emissive at about 0.85 of white before tonemapping so AgX can roll off instead of clip. Add a slow exposure ease (about 0.6 s, at most 0.4 stops) when the window fills over 10% of the frame. Target contrast under 6:1 edge to wall.
2. **Dim and soften the dart.** Drop dart albedo about 15-20% and add a slightly darker, semi-matte underside so it is not the brightest object; trim the wedge height to about 22% and make the left and right edges thinner, so the carpet line in still 1 stays visible. Keep the fold line cue.
3. **Calm the peripheral spine pattern.** Apply a distance-based detail fade to the books and shelves beyond about 8 m (blend to a single baked colour block with a vertical AO gradient), and mipmap-bias or anisotropy-tune the spine texture on the mid tier. Lift the carpet and hazard rims so hazards hold at least 3:1 against the floor (the atlas in still 1 especially).
