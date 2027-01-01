# Motion comfort and accessibility review (R1 planning)

**Score: 3 / 5.** Sound instincts (fixed FOV, reduce-motion, level-flying dart, one-button mode), but the FOV rule is numerically broken and several comfort and a11y gaps are unspecified.

## Computed FOV (rule: vertical 75 deg landscape, hFOV must stay 60-95)
- 19.5:9 landscape (2.167): hFOV = 2*atan(tan37.5 * 2.167) = **118 deg**. Breaks the 95 cap by 23 deg; edge stretch, exaggerated speed, vection.
- 9:19.5 portrait (0.4615) at 75 deg vertical: hFOV = **39 deg**. Tunnel view, gaps hidden. Reaching hFOV 60 needs vFOV 103 deg (fisheye). The rule cannot hold both ends.
- Fix: author the FOV horizontally. Landscape vFOV 55 (hFOV 97 at 19.5:9, 83 at 16:9); portrait vFOV 88 (hFOV 46). Accept portrait hFOV < 60 as a known cap.

## Top risks
1. FOV rule contradicts itself (above); landscape as specced is the nausea case.
2. Gravity bob: every Flappy tap is a vertical camera kick (vy +2.4 m/s, gravity 7), several per second. Pitch follows vy (12 deg cap): the horizon rocks constantly.
3. Rail curves yaw the view with no input: unspecified rate, classic vection trigger. Spec says only "curves are the level's turns".
4. Colour language (warm safe vs red-orange hazard) fails deuteranopia/protanopia, as red-orange and warm yellow merge.
5. Thumb occlusion and reach: tap zones at the edges hide the screen corners; portrait has no stated layout.
6. No haptic, audio-cue, text-size or flash spec at all.

## Required changes
1. FOV: landscape vFOV 55 deg, portrait 88 deg, fixed; test 19.5:9, 16:9, 4:3 (iPad, vFOV 50). Clamp hFOV 80-100 landscape. Cite the values in SPEC.
2. Decouple camera from the lift impulse: camera follows a low-passed height (time constant 0.4 s, gain 0.35) so a tap moves the dart tip, not the horizon. Pitch cap 12 to 5 deg, vy-to-pitch smoothing 0.3 s. Default-on "steady horizon"; full reduce-motion sets pitch 0.
3. Bank 10 to 6 deg default (0 in reduce-motion), smoothing 0.25 s. Keep roll axis = horizon lock: no roll accumulation.
4. Rail yaw: max 12 deg/s, max 35 deg per curve, ease-in/out 1.0 s, and only while the player has steering authority on that segment; pre-telegraph with a 1 s light or sign cue. Reduce-motion halves rates.
5. Speed effects: streaks at <= 20 % screen-edge opacity, no radial blur, no FOV pulse, no shake over 0.5 deg. Indoor to outdoor speed ease stays 1.5 s (keep).
6. Flash and bloom: no luminance change over 3x in 100 ms; window glow bloom intensity <= 0.6 and ramped over 0.4 s on entry (indoor-dark to window-bright); crash flash becomes a 150 ms dim, not white. Reduce-motion also disables grain and vignette pulses.
7. Colour-blind safety: never hue alone. Hazards get a shape cue (hatch or dark silhouette, high value contrast >= 3:1 against backdrop), safe gaps a bright rim plus a moving dust/light cue; test with deuteranopia, protanopia, tritanopia simulation; add a settings toggle for high-contrast hazard outlines (2 px, 100 % white or black).
8. Reach and occlusion: tap zones are the lower 55 % of each half (thumb arc), the central 40 % of the screen stays unobscured by UI; HUD in the top 15 %, inside safe-area insets. Portrait: split screen 40/20/40 (left / straight / right), mid zone = straight lift. Touch targets for menus >= 48 px (9 mm).
9. One-handed: promote one-button mode to a first-run choice (and auto-offered after 3 deaths at the same gap); tap anywhere = lift, lateral auto-centre with 0.35 s damping; tilt option has a 6 deg dead zone and recalibrate-on-hold. Left-handed layout needs nothing extra (symmetric).
10. Haptics and audio: navigator.vibrate 10 ms tick on tap, 40 ms on graze, 80 ms on crash, 20 ms on checkpoint; master toggle and 50 % intensity option (iOS Safari lacks vibrate: provide audio/visual fallback). Every hazard has an audio cue (fan whirr rising in pitch, train horn 2 s ahead) and a captions-style on-screen icon for deaf players; no audio-only information.
11. Text: minimum 16 px CSS (18 for story text), 4.5:1 contrast with a dark plate behind, story beats held 3.5 s +0.05 s per word, skip on tap; respect prefers-reduced-motion and prefers-contrast at first launch.

## Verdict gate
Re-score after: measured FOV per aspect in a screenshot test, a 5-minute comfort test with reduce-motion off, and a deuteranopia screenshot pass.
