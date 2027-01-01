# Brief keeper review, planning round r1 (read: BRIEF, SPEC, ARCHITECTURE, DECISIONS D1-D13, features.json, RUBRIC, README)

| Brief line | Verdict | Evidence / gap |
|---|---|---|
| "2d (l/r as well as up down)" | partial | SPEC: two axes, but forward motion and every turn are on a rail (D11). l/r is a 3 m lateral offset, not steering. Decision exists; fairness judged below. |
| "1p" | met | D10/D11, camera at nose, dart tip at frame bottom. Defined back to Doug in the SPEC table. |
| "Flappy bird" | met | Gravity, tap impulse, instant restart, gaps. Tension: "flies level like a real dart" (barriers table) vs gravity 7 m/s2 and glide cap; resolve in tuning. |
| "in a city" | met | One city across one day, 7 acts. |
| "alternatively ... indoor and outdoor" | partial | SPEC claims "out/in/out/in" but acts run out, out>in, in, out>in, in, in, out. Acts 5 and 6 are three indoor spaces in a row (office, library, laundromat, stairs, subway). Not alternating and not in DECISIONS. |
| "windows ... books create obstacles" | met | Windows as frames to thread, books/shelves/desks/fans in the obstacle list. Act 5 carries books; act 3 has no book-scale hazard besides desks. |
| "rich visual landscape" | partial | Plan is strong (baked light, PBR, post), but all of it is unproven: R2 stills are the gate, none exist. Doug's M1 complaint is answered by process, not yet by evidence. |
| "realistic finishes and textures built in a highly stylized way" | met on paper | D12: CC0 scanned PBR + bevelled exaggerated shapes + colour key. Risk: realistic-scan textures on stylized chunky forms can clash; stills must settle it. |
| "real paper plane shape you could actually fold" | partial | Dart "from its real fold sequence", features plane-model. No acceptance test that a reviewer can fold it (no printable fold diagram or side-by-side with a real fold photo). First-person means it is barely visible, so the fold claim is weakly shown. Add showcase (title screen, crash, end card). |
| "not the first, research what worked" | met | 10 research files (fp-games, game-design, level-design, visuals, web-showcases). |
| "challenge or barrier -> avoid it or build aesthetic/story" | met | "Barriers as features" table. Missing rows: crash/death (story: crumple), tutorial, ads/monetisation. |
| "commercial indie game inspired by AAA level design" | partial | Level-design section is good; rubric line 4. No named reference games for calibration shots in SPEC (RUBRIC asks for them but none are listed). |
| "run in browser on mobile smoothly" | met | Tiers, budgets, 4x CPU throttle. Gap: no real-device test (only throttled desktop); "most smartphones" needs at least one measured low-end proxy. |
| "fully satisfied: rich, realistic, stylized, playable, smooth" | met | Definition of done, rubric >= 4, brief keeper veto. |
| Autonomy, councils, goals, agents | met | D8, README START HERE, rubric seats. |
| "max 1 week of tokens; tell me if cutting chats at 250k" | partial | README ledger and 250k hand-off rule exist. Doug was never explicitly told in chat (plan reply); confirm in README or first message. |
| "PBR & shaders instead of procedural primitives? evaluate" | met | D12, SPEC Look. |
| Reply: "research FULL breadth of best practices for each area" | partial | Files exist, but no coverage matrix. Areas he named (AAA visual quality, autonomous dev, 250k, PBR) are each covered by one 60-140 line file, and first-person-and-look.md is 27 lines. Missing visible breadth: lighting/GI alternatives compared, LOD/culling, audio, accessibility, analytics, testing on devices. |
| Reply: public repo via Chrome, CC0 yes, local scheduled task, "turn off anything you don't need" | partial | deploy/asset-fetch cover repo and CC0. Nothing in SPEC/features records turning off unneeded connectors or Outpost tasks, nor the restart task. |
| Reply: "blow me away" | unproven | Only stills can show it. |
| M1 complaint: "supposed to be 1p, not sidescroll" | met | D10 root causes, BRIEF.md in repo. |
| M1 complaint: "less textural than South Park paper cutouts" | partial | D10/D12 and R2 gate address it; unproven until scored stills beat a calibration set. |
| M1 complaint: "start over with the implemented corrections" | met | Restart, superseded decisions marked. D1/D3 bodies still in file; fine because supersession is noted. |

**Rail (D11) fair reading?** Mostly yes: "2d ... 1p" plus "Flappy" most plausibly means two axes in first person, and D11 is a defensible implementation with a DECISIONS entry. But it takes control Doug likely expected: he said "takes you through" landscapes (rail fits), yet "l/r as well as up down" suggests free steering, and a 3 m corridor with no turning reads as a tunnel shooter. Mitigation needed: wide outdoor corridors, lateral offset that matters in every act, and a stated, Doug-visible note that turns are authored. Not a veto.

**Brief fidelity score: 3.5 / 5 (round to 4 only after the changes below).**

**VETO: no.** Every core ask has a plan line and the M1 root causes are fixed in process. Conditional: veto at R2 exit if the stills do not beat the calibration pair, and veto any build that lets acts 5-6 ship without an outdoor beat unless DECISIONS records it.

**Top 5 required changes**
1. Fix indoor/outdoor alternation: either add an outdoor beat between library/laundromat and stairs/subway (rooftop dash, fire escape, alley) or add a DECISIONS entry (D14) explaining why three indoor acts run in a row; correct the SPEC "out/in/out/in" claim.
2. Add D14 "Rail reading" to DECISIONS: quote "2d (l/r as well as up down)", state that turns are authored and l/r is offset, and make lateral movement decisive (every act needs obstacles that need a sideways choice); put it at top of START HERE for Doug.
3. Add a "fold test" to features.json plane-model: crease pattern matches a standard dart fold diagram (ship the diagram in the repo), dart visible on title, end card and crash frame, not only at frame bottom.
4. Add a research coverage matrix (area Doug named x options compared x file) to docs/research, and expand first-person-and-look.md; include lighting/GI alternatives, LOD/culling, audio and accessibility, so the "full breadth" demand is checkable.
5. Name the calibration references (3 good commercial indie shots by title, plus the bad M1 shot) in RUBRIC, and require one measurement on a real low-end phone or documented proxy; log in README the 250k rule, the "turn off unneeded" actions taken, and the scheduled task.
