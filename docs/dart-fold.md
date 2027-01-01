# The dart: fold sequence and mesh

The letter is a US-letter sheet (8.5 x 11 in, 0.216 x 0.279 m) folded into the classic dart, the plane most
people fold first. The mesh in `src/render/dart.ts` is built from the finished shape below. Every crease the
player can see is one of these folds.

## Folds (writing inside, so it ghosts through the paper)

1. **Centre crease.** Fold the sheet in half lengthwise and unfold. This gives the spine line.
2. **Nose, first pair.** Fold both top corners in to meet the centre crease. The top is now a point.
3. **Nose, second pair.** Fold the new slanted edges in to the centre crease again. The nose gets sharper and
   the flaps lie in layers on top (their edges are the two faint lines from the nose on each wing).
4. **Close.** Fold the whole thing in half along the centre crease, flaps outside.
5. **Wings.** Fold each side down so its top edge lies along the bottom edge. The strip below each wing fold
   is the keel; the wing fold is the spine.
6. **Open.** Let the wings come up to a slight V (dihedral). Flying from above, you see two wings and the spine.

```
 step 1        step 2-3            step 4-5 (side)           finished (top / rear)
 +-----+        /\                 nose ______ tail           ______ spine ______
 |  |  |       /||\                   \        |  wing        \   .  |  .   /   <- wingtips up (dihedral)
 |  |  |      / || \                   \_______|  fold         \______|______/
 |  |  |     |  ||  |                    keel  |                      |  keel
 +-----+     +--++--+                                                  v
```

## Finished shape (metres; three.js frame: +Y up, -Z nose, +X right)

| Part | Value | Why |
|---|---|---|
| Length | 0.28 | the sheet's long side (0.279 m) |
| Span | 0.15 (0.075 each side) | sheet width minus the keel strips and fold layers |
| Keel depth at tail | 0.032 | the strip below each wing fold |
| Dihedral | wingtip 0.028 above the spine | the V you let the wings open to |
| Nose-flap crease | 0.028 out from the spine at the tail | edge of the folded nose layers (steps 2-3) |

## Mesh (what matches what)

- Each wing = two flat panels: the **inner panel** (nose, spine-tail, flap crease) is the layered nose flaps;
  the **outer panel** (nose, flap crease, wingtip) is the single-layer wing. The crease between them is fold 3.
- The **spine** (nose to tail along the top centre) is fold 4; the two keel sheets hang from it, 3 mm apart.
- Faces are flat-shaded from a fixed key light above the nose, so every fold reads as a change in shade;
  the keel sits in the wings' shadow (62 %).
- Texture: warm paper, fibres, the letter's handwriting ghosting through (faint blue ink rows), and the nose
  flaps' layer edges from folds 2-3.
- In play the camera rides just above the spine behind the nose (`Dart.attachTo`): the nose and the wing roots
  fill the bottom of the frame, and the wingtips fall outside it.

Still to do (features `plane-model`, `dart-fold-test`): back-lit translucency when the sun is ahead,
crease normals on a higher-detail whole-dart mesh for the title, crash and end cards, and a side-by-side check
of this diagram against the mesh wireframe.
