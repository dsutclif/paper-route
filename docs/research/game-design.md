# Paper Route: game design precedents and game feel

Research date 2027-01-01. About 13 web lookups (search snippets, not full page reads), so claims marked (unverified) or (inference) are not confirmed by a source. Many sources are 2014 commentary, i.e. opinion.

## Key findings

**Flappy Bird**
- Tech was trivial; the design was the product. Looks easy, skill demands are steep ("simplicity/complexity deceit") - Game Developer commentary; Northeastern paper on its learning curve.
- Replay flow mattered: one tap to restart, no menu detour, large replay button, no full-screen ads - Game Developer "Press Copy: a competitive evaluation of Flappy Bird and Ironpants".
- Clones copied the surface (pipes, bird) not the details (restart speed, ad restraint, feel); writers also say clone makers treated others' lessons as commandments - Game Developer blogs.
- Sticky because of difficulty plus "show off" drive; Dong Nguyen intended a few relaxed minutes - Gizmodo, The Week, Vice/Rappler coverage. Virality was social-media luck; don't plan on it.

**Alto's Adventure / Odyssey / Tiny Wings (flow)**
- Alto team found anything needing more than one touch "didn't really feel right"; Odyssey kept controls, as extra inputs "made the game too hectic" - Pocket Gamer interview, Alto design write-ups.
- Wallriding was added as a one-touch extension of the existing input, not a new one.
- Flow comes from rapid-fire cues you respond to without thinking; quests keep flow between sessions - Alto's quest analysis (Game Developer), Pixel Poppers (Canabalt lineage).
- Tiny Wings is a one-tap game; it is the closest "glide along terrain" template (Wikipedia/App Store). My memory is that it is hold-to-dive; the lookups did not confirm it.

**Paper-plane games**
- Paperly (CrazyGames, App Store): PC keys steer, mobile uses on-screen joystick/buttons with a setting to change control. Ratings are positive but small samples. No control complaint data found.
- Paper Dawn review: plane veers on a tap, reviewer wanted sensitivity options. Paper Pilot review: physics needs tuning (Pocket Gamer). Pattern: floaty or over-sensitive paper physics is the common complaint (partly inference from two reviews).
- Crowded niche: Paper Sky (Steam, plane with messages left by players), Dear Gravity (Steam, throw paper plane to deliver letters over rooftops), The Call of Paper Planes (Steam), Paper Express and Paper Delivery (itch). Your hook must be the indoor/outdoor window transitions and one-touch 2-axis flapping, not "paper plane".

**Game feel**
- Vlambeer "Art of Screenshake" (Nijman, 2013): 30 small tweaks on a dull shooter each improved feel. "Juice it or lose it" (Jonasson and Purho, Nordic Game 2012): same idea - Game Developer write-up, academic citations.
- Celeste forgiveness (Maddy Thorson's article/thread): coyote time and jump buffering. Starting values: coyote ~5 frames, buffer ~7 frames at 60fps (GameJuice tutorial; these are community numbers, not Celeste source). Buffering has a cost; prefer newer input (Yosi Spring article).

**Retention without accounts**
- Wordle: one puzzle per day creates scarcity and shared comparison; spoiler-free emoji share grid came from players hand-typing results; no signup or ads at launch - Game Developer (Wardle), Northeastern. Virality without retention is a spark - commentary.
- Jetpack Joyride: daily challenge unlocked only after 10 runs, resets 00:00 UTC (Halfbrick FAQ). Gate daily content until the player is hooked.
- Ghosts, seeded runs and personal bests: no sources found; recommendations below are my design judgement.

**Title check**
- "Paper Route" exists as a Windows itch.io game by pjaer (34 MB download, sparse page). "Paper Rush" (itch, Paperboy-like) is near. No Steam/iOS exact match found. Verdict: not a notable game, but the name is also a common phrase (paper route = newspaper delivery) and hard to brand or search; near-collision with Paper Sky/Paper Trail/Paper Rush clutter.
- Alternatives checked (no exact-title game found in one search each, not a trademark check): **Postmark** (letter stamped on delivery), **Dead Letter Dash** (fits "a letter finding its way"; not searched separately beyond the OR query), **Windowsill** (ties to the window transitions; common word, weak for search). Suggest a fuller check (stores, domain, trademark) before committing. Closest conflicts seen: Dear Gravity, Hello Paper Plane (iOS app), Letter Lost (Steam).

## Recommendations for this game

**Control (recommended): hold-to-lift, release-to-sink, plus tap-impulse.**
- One thumb, one input, as Alto and Flappy proved. Tap = small flap impulse (Flappy-style). Holding after the flap = glide/level (reduced gravity, gentle pitch up); release = nose dips and speeds up (trades height for speed, Tiny Wings-like). Vertical is driven by flap/glide/dive; forward speed is the second axis via dive-speed, so no extra input is needed.
- Rejected: tap left/right halves (two thumbs, fights flap input; inference), tilt (fails on desktop browsers, permissions on iOS Safari, fatigue; inference), swipe (too slow for flap timing; inference), on-screen joystick (Paperly uses it, but it breaks the one-touch pitch). Offer a sensitivity setting; reviewers of other paper-plane games asked for it.
- Desktop: Space/click/tap identical.

**Fairness and feel**
- Hitbox smaller than sprite (about 60-70% of visual, a thin capsule along the fuselage); hit only on the plane body, not wingtips (tuning target, not sourced).
- Coyote/buffer analogues: allow a flap input buffered about 100 ms before it is usable; grace of about 80-100 ms at collisions to graze-slide along a surface instead of dying (start from GameJuice/Bugnet ranges, then playtest).
- Telegraph every hazard: a fan's blades visible one screen ahead, a lamp swing with rhythm, window open/closed state clear by colour. Never spawn an unavoidable gap.
- Death-to-restart under 1 s, one tap, no menu; show best run and distance inline (Flappy replay lesson).
- Near-miss reward: graze within a few pixels of an obstacle gives a paper-rustle sound, a small speed boost or combo tick, and a "whoosh" trail. Rewards flying close rather than safely.
- Juice on a tiny budget: squash/stretch on flap, paper crease particles, camera lead in travel direction, brief hit-stop on collision, crumple-and-unfold restart, window-transition whoosh with a colour grade change. Keep camera shake minimal; smooth follow is the real threat to readability on phones.
- Transitions are the signature: a window opening is a 0.5 s slow-motion "threading the needle" moment with a reward chime.

**Difficulty and run length**
- Run length: 30-90 s typical, a first run that fails within 10-20 s. Segment-based level generation (hand-built chunks, 5-10 s each, tagged by difficulty) stitched by a seeded generator, alternating outdoor/indoor. First 3 chunks are identical tutorial-ish every run.
- Ramp by speed and chunk difficulty every ~3 chunks, plateau, and insert "breather" chunks (gust updrafts) after hard ones to protect flow.

**Retention (lean)**
- Daily seeded run (one seed per UTC day, same for everyone) with a Wordle-style spoiler-free share text (distance + windows passed + emoji row) - copy to clipboard. Local personal best and a ghost of your best run (store inputs + seed, tiny). Store in localStorage.
- Cosmetic unlocks only: a handful of paper/fold styles earned by distance or daily streak milestones. Gate the daily mode until 3 runs are done (Jetpack Joyride precedent).
- Global leaderboards later, only if needed.

**Bloat to skip at launch:** accounts, currencies, energy, gacha, multiplayer, quests system beyond simple milestones, forced ads, many modes.

## Pitfalls to avoid
- Floaty or over-sensitive paper physics (repeated in Paper Dawn and Paper Pilot reviews). Tune the glide and dive curve first and playtest on a real phone.
- Copying Flappy's surface without its instant restart and lean ads.
- Adding a second input to make 2-axis movement (Alto team warning).
- Unreadable hazards during indoor scenes (clutter, dark lighting, similar-colour books against background).
- Unfair procedural generation: unseen impossible gaps; always validate chunks with a bot for a reachable path.
- Juice overload: heavy screenshake and particles hurting 60fps on phones.
- Name confusion in a crowded niche (Paper Sky, Dear Gravity, Paper Express): differentiate by window transitions and art.
- Treating 2014 Flappy commentary as rules; most is opinion.

## Sources (by name)
Game Developer (Flappy vs Ironpants, Lessons from Flappy Bird, Wardle, Vlambeer advice, Alto quests); TechCrunch (Flappy patterns, Why Fads Fade); Gizmodo; The Week; Pocket Gamer (Alto's Odyssey interview, Paper Pilot review); Pixel Poppers; Maddy Thorson's "Celeste & Forgiveness"; GameJuice; Bugnet; Halfbrick FAQ; Northeastern; itch.io (pjaer Paper Route); Steam pages (Paper Sky, Dear Gravity, Call of Paper Planes); CrazyGames and App Store (Paperly).
