# Level designer review (first-person seat), r1 planning
**Score: 3 / 5 level design plan.** Strong on light language and checkpoints. The flight numbers and the rail camera have holes that will make the "fair" pillar fail.

## Arithmetic (SPEC numbers: g 7, tap vy 2.4, lateral 1.6 m/s with tau 0.35 s, hitbox diameter 0.12 m)
- One tap: apex = 2.4^2 / (2*7) = 0.41 m, at 0.34 s; back to start height at 0.69 s. Forward travel per flap: 3.1 m indoors (4.5 m/s), 4.5 m outdoors (6.5 m/s).
- Hover cost: about 1.4 taps/s. Tap spam (4 taps/s) climbs about 1.5 m/s. Corridor height 2.4 m is crossed in about 1.6 s of spam.
- Free fall from the ceiling: sqrt(2*2.4/7) = 0.83 s. Glide fall cap 0.9 m/s: 2.7 s. The no-hold fall is 3x faster than glide, which is a real dive input we never name.
- One side tap displaces 1.6 * 0.35 = 0.56 m. Gap at the easy spec (4x hitbox) = 0.48 m, and at the hard spec (2.5x) = 0.30 m. A single tap overshoots both. Lateral control is too coarse to thread them.
- A tap apex (0.41 m) is also bigger than the easy vertical gap (0.48 m minus margin). Thread a tight slot by releasing early, which needs a variable-height tap.
- Lookahead: 1.2 s = 5.4 m indoors, 7.8 m outdoors. Reaction 0.45 s leaves 0.75 s, about 3.4 m indoors, to move. That is enough for about 2 taps (1.1 m lateral) or one vertical hop. A combined lateral + vertical move of about 1.5 m fails. 1.2 s is too short once both axes are needed.
- Crossing the 3 m corridor laterally needs about 5 taps in 1.7 s, roughly 8 m of travel. Only reachable if the decision is visible from 2 s out.
- Thin obstacles: 0.25 m book at 5 m, 75 deg vertical FOV, 390 px tall frame: 0.25/5 rad = 2.9 deg = about 15 px. Washing line 1 cm at 5 m = 0.1 deg = under 1 px. It is invisible and will feel like a cheat death.
- Rail turn comfort: yaw rate = v/R. At 30 deg/s max (0.52 rad/s) indoors R >= 8.6 m, outdoors R >= 12 m. A 3 m wide library aisle cannot hold that radius.

## Top risks
1. Lateral granularity 0.56 m per tap against 0.30-0.48 m gaps, so gaps read as dice rolls.
2. Rail curves: the camera looks along the tangent, so the inside wall hides the next decision. Gap proven by a bot is not a gap proven visible.
3. No depth cue for thin edges (book edge, shelf lip, wire). First person has weak depth, and the hitbox is also weakly legible (Smash Hit complaint).
4. Gravity frame is undefined on sloped rails (stairwell dive, light well climb). Is gravity rail-up or world-down? Act 4 and 6 depend on it.
5. Hold semantics: does hold-on-a-side repeat lateral impulse or only glide? Unspecified, and it decides whether the thumb can rest.
6. Act sizing: 7 acts x 40-70 s at about 5.5 m/s = 1,500 m of authored route, about 150 decisions. Big Blender authoring cost for a tiny team. Act 7 "calm" needs scripted content.
7. Corridor too free: 3 x 2.4 m is about 25x the hitbox area. Players pick their own line and miss the lit path. Too tight in act 5 at 0.30 m gaps.

## Required changes
1. Make lateral fine: tap impulse 0.9 m/s (about 0.3 m per tap) and a held side gives a continuous ease-in push to 1.4 m/s, so nothing relies on one tap. State that held side does not re-fire impulses.
2. Gap floor 0.55 m (4.5x) early and 0.40 m (3.3x) at the hardest, and no 0.30 m gaps in the shipped game. Retune the SPEC table.
3. Variable tap: a quick release (< 120 ms) gives 60% impulse, a full hold gives 100%, so short hops pass slots under 0.4 m.
4. Lookahead: 2.0 s indoors (9 m) and 1.6 s outdoors (10 m+) before any two-axis decision. Single-axis decisions may stay at 1.2 s. Make the bot also fail any gap not visible 1.2 s out by a line-of-sight test.
5. Camera leads the rail: yaw toward the rail point 1.2 s ahead, smoothed, capped 20 deg. Curve radius >= 9 m indoors, 12 m outdoors, and use a lit doorway or chicane for tighter bends with speed eased to 3.5 m/s. Hazards may not sit inside a curve.
6. Depth cues for thin edges: min angular size rule (no collider under 0.6 deg at the decision point, so wires get a fat flag or pennant), a dart shadow/blob projected on the surface ahead, an edge rim on every collider, and a faint depth tick strip on floor and walls at 1 m spacing.
7. Define gravity as world-down with the rail's vertical component added to the offset frame, and add a "release" dive (held lift off = full g), named and taught in act 6 with a safe first dive in act 1.
8. Teach order: act 1 adds one gentle side gate so lateral is met before act 2. Each act introduces one idea, a safe intro gap (about 5x), two builds, a peak, then a release (window).
9. Checkpoints: keep every window, and add one mid-space checkpoint in acts 4, 5 and 6 (at a lit doorway) so no stretch exceeds 35 s. Restart shows a ghost marker at the death point and keeps the same speed. A crash should cost under 1 s and at most 30 s of replay.
10. Windows: exposure pre-adapt (brighten the interior 0.5 s before the window, bloom capped so the frame edge stays sharp), frame rim high-contrast, the window fills at least 25% of the view 1.5 s out.
11. Cut scope: build acts 1-3 and 7 to full polish first. Acts 4-6 get reduced length (about 30 s each) until the bot and a phone playtest pass.
