# First-person flight / runner research for Paper Route

Method: 8 standard web searches. Sources were thin on hard numbers. Each item is tagged [S] sourced, [H] heuristic/inference (mine, needs playtest).
Gaps: no developer postmortems found for Race the Sun, Smash Hit or Alto. No FOV-degree or m/s figures found in sources.

## 1. Obstacle readability at speed
- Race the Sun: speed stays constant only in sunlight and drops in shadow or on clipping. A direct hit ends the run. Reviewers say obstacle types take many deaths to learn. [S] https://en.wikipedia.com/wiki/Race_the_Sun_(video_game) ; https://www.gamezebo.com/reviews/race-the-sun-review-shining-brightly/
- Smash Hit: one critic said the player's hitbox was hard to track. Lesson: the player's collision volume must be legible in first person. [S] https://www.Wikipedia.org/wiki/Smash_Hit
- Fast-platformer analysis: target ~400-500 ms of reaction time between an obstacle becoming visible and the player needing to act. Two fixes when speed outpaces reaction: slow the pace, or show more look-ahead (bigger viewport). [S] https://gamedeveloper.com/programming/mathematics-and-psychology-to-improve-ux-in-fast-paced-platform-games
- Telegraphing: give information before commitment (colour change, shadow, cue). Scale the cue to the consequence. [S] https://www.seeles.ai/resources/blogs/how-roblox-games-create-fair-difficulty
- Occluded hazards that block the view force memory play, and players hate resets with no warning. [S] https://gamedeveloper.com/design/nba-rush-level-design-breakdown ; itch.io comments https://itch.io/post/9465401
- Flappy-like tuning knobs: impulse, gravity, gap size, spawn interval, scroll speed, collision tolerance, feedback timing. Openings should be consistent enough to predict, with variation telegraphed. [S] https://www.seeles.ai/resources/blogs/flappy-bird-game-mechanics ; NYU case study https://technical.ly/brooklyn/2016/08/30/nyu-game-center-flappy-bird-case-study/
- Hobbyist Flappy clones, for scale only (not official): gap 155 px with pipe width 58, spawn every 1.55 s, scroll 210 px/s. Another: gap 110 px, width 30 px. The gap is roughly 3-4x the player height. [S, weak] https://dev.to/shaishav_patel_271fdcd61a/building-flappy-bird-in-react-canvas-raf-physics-gravity-pipe-generation-and-speed-25fd
- Practice from genre knowledge (unsourced): value contrast between a hazard and its backdrop, a distinct silhouette, and one colour role per meaning (safe gap vs hazard). Fog or fade hides pop-in but must not shorten the lookahead below the reaction budget. Frame a gap with a bright rim or light spill so the opening reads before the obstacle. [H]

## 2. Paper-plane games
- Paper Pilot: tilt sets height and direction (read as natural), but reviewers found the flight physics low-tech, the frame rate choppy and the levels needing tuning. [S] https://www.pocketgamer.com/paper-pilot/review-5841 ; https://148apps.com/reviews/paper-pilot
- My Paper Plane 2 (3D): smooth movement and refined motion controls, but a punishing difficulty curve. [S] https://www.pocketgamer.com/my-paper-plane-2-3d/review
- Paper Plane! (Windows/iOS/Android): tap and hold left or right side of screen to steer, with the plane auto-descending. This is the same scheme as Paper Route. [S] https://www.windowscentral.com/paper-plane-frustratingly-addictive-game
- Folded Flyer: offers both tilt and a one-finger "Tap and Steer" option. [S] https://apps.apple.com/app/479192381
- Camera complaint from an itch.io paper-plane game: the camera lagged and was hard to work with, and players wanted it to catch up faster. The developer kept it loose on purpose. [S] https://itch.io/post/9586762
- Takeaways: physics feel and a stable frame rate matter most. Difficulty spikes are the top complaint. Offer a tilt alternative if possible. [H, from the above]
- Not found: reviews of a first-person paper-plane game specifically.

## 3. One-thumb 2-axis control
- Lab studies: touch controls performed best and tilt was comparable, but tilt-based orientation control impaired navigation in some cases. Careful tilt design could match touch. [S] https://www.yorku.ca/mack/ec2017.html ; https://www.csit.carleton.ca/~rteather/pdfs/ec2017.pdf
- Design for thumbs. Most players hold the phone two-handed. Touch has no tactile feedback. A Temple Run player said their thumb blocks the view. Test on a ~6" and a ~6.7" phone. [S] https://abratabia.com/game-controls/best-mobile-controls.php ; https://kotaku.com/i-think-i-found-the-best-way-to-play-temple-run-2-5978131
- Endless runners use swipes (jump, slide, lane change). Some games offer both tilt and touch. [S] same abratabia page.
- Tap halves: the thumb covers the screen edges, not the centre view. Use a soft dead-zone in the centre and ease steering in and out, not a binary snap. [H]
- Not found: direct comparisons for Alto or Flappy-style one-thumb flight.

## 4. Motion comfort
- Cause is a visual/vestibular mismatch: the eyes see banking or turning while the body is still. [S] https://flyawaysimulation.com/ask/answers/reduce-motion-sickness-flight-simulators/
- Turn off or provide an option for camera shake, bob and motion blur (Microsoft XAG 117). [S] same flyaway page.
- Barrel rolls and horizon tilt are triggers. Star Fox-style games offer a setting that keeps the horizon level. [S] https://www.itechguides.com/stop-the-spin-star-fox-motion-sickness-settings-that-help/ ; https://freedom251.com/how-to-set-up-star-fox-style-shooters-for-motion-sickness-relief/
- Meta VR guidance: constant-velocity linear motion is comfortable, but acceleration, rotation and deceleration are not. Keep accelerations short and rare. High optic flow increases vection. A dynamic vignette during fast manoeuvres helps but can feel claustrophobic. Offer smooth turning as opt-in. [S] https://developers.meta.com/horizon/design/locomotion-comfort-usability/ ; https://developers.meta.com/vr/resources/locomotion-design-reduce-optic-flow/ ; https://www.cs.sjtu.edu.cn/~shengbin/course/vr/misc/oculus_bestpractices.pdf
- Do not change FOV during play (VR guidance). A stable frame rate beats a high average. Ramp flight intensity gradually. [S] https://www.gamedeveloper.com/design/simulation-sickness-and-vr-what-is-it-and-what-can-developers-and-players-do-to-reduce-it-
- Mitigations from dragon-flight players: a fixed horizon reference and no aggressive roll. [S, anecdote] https://us.forums.blizzard.com/en/wow/t/dragonriding-tips-and-settings-for-reducing-motion-sickness/1427636
- Flat-screen phone play is far less nauseating than a headset, because the phone frame anchors the view. [H]

## 5. Numbers (most are my starting values, not sourced)
- Reaction budget: 400-500 ms from an obstacle being readable to the decision point [S]. Lookahead distance = speed x 0.5 s or more, plus the time to steer or lift.
- Speed: start 6-8 m/s, cap ~12 m/s, in a scene where the dart is ~0.3 m wide and windows are ~1.2 m [H]. That gives ~4 m lookahead at start, so outdoor spans need fog beyond 20 m and indoor rooms need clear sightlines.
- Gap size: 3-4x the player's width at the start [H, from Flappy ratios], shrinking to ~2.2x at the hardest. Use a forgiving hitbox, smaller than the visible mesh (~80-85%).
- FOV: 65-80 deg vertical on a portrait phone, fixed [H]. A wider FOV exaggerates speed, and a narrow one hides gaps. Any speed-up effect should be tiny (<5 deg) or skipped, per the no-FOV-change guidance [S].
- Camera roll: cap at ~10-15 deg, with smoothing and an off option [H].
- Frame rate: lock 60 fps, or 30 stable as a fallback [S].
- Respawn: under 1 s, near the failed segment [H].

## Recommendations for Paper Route
1. Fixed speed per level, with no ramping acceleration within a room. Vary speed only between levels and ease it in over 1-2 s.
2. Budget 0.5 s or more of readable lookahead at all times. Compute the fog and window spacing from the speed (lookahead = v x 0.5 s + steering time).
3. Give every gap a single visual language: a bright warm rim or light spill on openings, and dark, desaturated hazards. The same colour means the same thing in every zone.
4. Use a gap width of 3-4x the dart width on early levels and 2.2x at the hardest, with a hitbox about 15-20% smaller than the visible mesh.
5. Show a faint dart silhouette or nose reticle so the player can judge their collision volume. This addresses the Smash Hit hitbox complaint.
6. Steering: tap left or right half, with a centre dead-zone, eased ramp-in and ramp-out of lateral velocity, and a glide hold. Offer optional tilt as a toggle.
7. Keep the horizon near-level. Bank only a little (cap ~10 deg, smoothed) and provide a "reduce motion" toggle that removes bank, bob and shake.
8. Keep FOV fixed in the 65-80 deg vertical range. Convey speed with wind streaks or paper flutter at the edges, not FOV changes. Make the streaks optional.
9. Telegraph hazards before the player commits. A window's frame glints and objects such as books and shelves get a tint or rim light. Leave a 400-500 ms window before any moving hazard arrives.
10. Instant restart, under 1 s, with no modal dialogs. Respawn at the start of the current zone (room), not the whole run. Show a quick ghost or marker of where you died.
11. Never hide a hazard behind another without a telegraph. Indoor clutter must not block the view of the next gap.
12. Lock the frame rate and ramp difficulty slowly, since the paper-plane games' most common complaints were physics feel, stutter and a punishing curve. Playtest on two phone sizes, with a thumb-occlusion check for the side taps.
