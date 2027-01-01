# Level design research: paper-plane city flyer

Method note: about 10 lookups. Several claims below come from secondary write-ups or from my own design knowledge, and are marked "(unverified)" or "(my recommendation)".

## Findings

**Teaching without text.** Miyamoto and Tezuka built Mario 1-1 so players learn by doing: the first safe enemy, enemies at varied heights that hint at jump control, and a lesson applied right after at slightly higher stakes ([GameDeveloper](https://gamedeveloper.com/design/how-miyamoto-built-i-super-mario-bros-i-legendary-world-1-1), [Iwata Asks](https://iwataasks.nintendo.com/interviews/wii/nsmb/1/4/)). I found no source tying 1-1 to kishotenketsu; treat that link as commentary. Celeste's GDC 2017 talk frames each room as a small self-contained story that introduces, twists and concludes a mechanic ([GDC Vault](https://gdcvault.com/play/1024307/Level-Design-Workshop-Designing-Celeste), [write-up](https://primedpixel.github.io/posts/lessons-ive-learnt-from-celestes-level-design/)). Pattern: safe intro, twist, test, payoff.

**Guidance and landmarks.** Naughty Dog's talks argue a blockmesh should guide the player without art or light, then light and landmarks ("weenies", a Disney term) reinforce it ([Minkoff deck](https://www.slideshare.net/slideshow/dshaverinvisibleintuitiondirectorscutpptx/258716962), [Invisible Intuition, GDC 2018](https://gdcvault.com/play/1025179/contactUs)). Valve's level design docs and Burgess's GDC China 2012 workshop cover layout and pacing ([Valve wiki](https://developer.valvesoftware.com/wiki/Half-Life_2_level_design), [Burgess](https://pt.slideshare.net/JoelBurgess/level-design-workshop-gdc-china-2012)). I found no sourced intensity-curve numbers; the tension/release curve below is my recommendation.

**Procedural assembly.**
- Spelunky: a guaranteed solution path across a grid, rooms on the path get guaranteed exits, and each room type draws from about 8-16 hand templates with probabilistic tiles ([Kazemi, Spelunky Generator Lessons](https://tinysubversions.com/spelunkyGen2/), [Part 2](https://tinysubversions.com/2013/10/spelunky-generator-lessons-part-2-room-generation/index.html)). A Steam post says unsolvable levels get tiles removed and are retried, then regenerated.
- Dead Cells: a hand-designed world layout, a per-biome "concept graph" steering length and special rooms, and hand-built room tiles ([Bénard, Gamasutra/Deepnight](https://deepnight.net/tutorial/the-level-design-of-dead-cells-a-hybrid-approach/)). Ramparts were made more linear than sewers, so graph shape is a pacing tool.
- Endless games: chunks of fixed size, a difficulty rating per chunk, pooled and drawn against a target curve ([SBGames paper](https://www.sbgames.org/sbgames2013/proceedings/comp/23-full-paper.pdf), [Running on Magic](https://www.moddb.com/news/the-procedural-levels-of-running-on-magic), [Sure Footing](https://gamedeveloper.com/design/keep-running-procedural-level-generation-in-sure-footing)). Occupancy-regulated extension is the chunk-stitching reference ([Mawhorter & Mateas 2010](https://www.cs.hmc.edu/~pmawhorter/research/papers/procedural_level_generation_using_occupancy_regulated_extension-Mawhorter_Mateas-2010.pdf)).
- I could not source internals for Jetpack Joyride, Temple Run, Alto or Downwell. Do not cite them as evidence.

**Flappy-likes.** Open-source clones share two knobs: gap size and vertical delta between successive gaps, with the delta capped by the previous gap; speed is a third ([CS50 Flappy](https://cs50.harvard.edu/games/projects/1/flappy/), [CMSC assignment](https://whitelicorice.github.io/Ren-s-Courses/articles/cmsc-197-gdd-mp1)). A devlog notes spacing tiers tied to speed, with relief points between rises ([Flappy Rocket](https://qbco.itch.io/flappy-rocket/devlog/1139634/update-108)).

**Validation.** Sources: A* reachability checks in Mario level editors ([Morai Maker, arXiv 2103.13798 survey](https://arxiv.org/pdf/2103.13798.pdf)), curiosity-driven RL playtest agents (EA SEED), reachability tools from The Witness, and generator metrics such as leniency, linearity, density and pattern variation ([arXiv 1911.09219](https://arxiv.org/pdf/1911.09219v1.pdf)). I found no published jump-margin fairness metric; the ones below are mine.

**Dynamic difficulty.** Rubber-banding and hidden DDA are criticised for exploitability and lost trust; transparency matters ([Wikipedia overview](https://en.wikipedia.com/wiki/Rubberband_effect), [Game Developer](https://gamedeveloper.com/design/more-than-meets-the-eye-the-secrets-of-dynamic-difficulty-adjustment)). No sourced evidence on telegraphing in runners.

## Recommendations for this game

### Core principle: generate from a budget, not from raw randomness
Because runs are 2-3 minutes and must be authored, use Dead Cells' hybrid: a **hand-authored journey graph** (fixed sequence of spaces and set pieces), with **procedural selection and variation only inside each space** from hand-built chunks. Daily seed = which chunk variants and which optional hazards fill the graph. The story beats never move.

### Physics-derived metrics (compute once, use everywhere)
From the flap impulse, gravity and scroll speed, compute: max climb per flap, min/max fall rate, flap cadence ceiling, and the **reachable envelope** (a band of y-positions versus x at each time). Every hazard gap is expressed in envelope units, for example "gap height >= 2.2x plane height" and "vertical shift between gaps <= 70% of what one flap plus one fall can cover". This is the Flappy gap/delta rule applied to both axes.

### Two-axis handling
- Vertical sections (light well, shaft, stairwell): scroll is driven by the plane, with a soft camera look-ahead in the travel direction so the next hazard is always visible at least 1.2 s ahead (my recommendation). Keep horizontal constant-speed chunks and vertical chunks as separate chunk classes with explicit **turn chunks** (an opening in a wall, a window, a vent) joining them. Never switch scroll axis mid-hazard.
- Chunk interface: each chunk declares entry y-band, entry velocity class (climbing/level/diving), exit band and exit velocity class. Assembler only joins compatible exits and entries (Spelunky's guaranteed-exit idea).

### Obstacle vocabulary
Readable hazard language: one shape/colour family per danger type, and safe space is always lit or warm. Teach each once in a safe chunk, twist it, then test it (Celeste/1-1).
- **Static:** shelves, filing-cabinet tops, pipes, lamp stems, washing-line poles, signs. Gaps defined by envelope rules.
- **Periodic moving (telegraphed):** ceiling fans (blades sweep; slot opens rhythmically), swinging desk lamp arm, pigeons crossing on a fixed lane, laundromat drum doors, elevator car. Use a visible wind-up or shadow 0.6-1 s before.
- **Timed/triggered:** blinds that open and close, automatic doors, subway train passing (audio plus light from the tunnel first).
- **Assistive (air):** vents, radiators and dryer exhausts give updrafts; AC grilles and fan downdrafts push down. These are the "lead" mechanic: warm-coloured airflow lines guide the eye and the route.
- **Destructible/pushable (sparingly):** paper stacks, hanging laundry sheets that the plane can brush through slowly at a speed cost, a stack of books that tumbles if hit. Use for optional risk/reward, not the critical path.
- **Windows:** the transition set piece (glass latch open with a visible crack of light, then a brief camera pull-out) and also an obstacle (half-open sash, blinds, bars). A window is always the brightest thing on screen at the end of a chunk: the weenie.

### Pacing
Intensity curve per journey, 5 acts, each: intro (safe), build, peak, release. Every hard section is followed by a 3-5 s low-density release with scenery or a story moment. Light is the guide: dawn gold through windows, cool office fluorescent, warm laundromat, dark stairwell with emergency lights, neon subway, night lamps.

### Catalogue (sketch; about 5 chunks per tag at ship)
| Space | Chunks | Tags |
|---|---|---|
| Rooftop | washing-line slalom, aerial aerials/pigeon lane, chimney updraft | H, easy-med |
| Street | sign-gauntlet, awning bounce, bus-stop lamp posts | H, easy-med |
| Light well | climb with vents, pipes, laundry lines | V up, med |
| Office | desks+lamps, fan corridor, blinds, filing cabinet maze | H, med-hard |
| Library | shelf canyon, ladder rails, stack collapse | H/V, med |
| Laundromat | dryer exhaust lift, hanging laundry curtain | H, easy-med |
| Stairwell | dive down spiral with railings and a falling-door timing | V down, hard |
| Subway | tunnel with oncoming light, turnstile gaps | H, hard |
| Transitions | window (open/ajar/blinded), vent, doorway, elevator shaft | tag T |

Tags on each chunk: difficulty 1-5, axis (H/V-up/V-down), entry/exit band, density, and required skills taught (slalom, timing, updraft, dive). Variation through mirrored/flipped versions, optional prop swaps, and parameters (gap size within envelope bands).

### Sample run (about 2:30, fixed story spine, 6 acts)
1. **Dawn rooftop (0:00-0:25):** launch, 2 safe tutorial hurdles (line, pigeon). Teach flap.
2. **Street and window (0:25-0:50):** signs, awning, enter a half-open window (first transition).
3. **Office (0:50-1:20):** desks, lamp, fan corridor; release at a water cooler and a stamped "postage" moment. Build.
4. **Light well climb (1:20-1:45):** vertical updraft climb through pipes and laundry. Peak 1.
5. **Library then laundromat (1:45-2:05):** release, then hanging laundry and dryer exhausts.
6. **Stairwell dive and subway (2:05-2:35):** peak 2 (dive) then subway tunnel to a night-lit platform.
7. **Ending (2:35-2:50):** emerge at night, glide over the last roofs to the recipient's lit window, low difficulty, story payoff.
Checkpoints at act borders so a fail replays about 30 s; consider a 3-act short-route mode.

### Difficulty ramp and fairness
Ramp by act and by run-count (later acts are harder), not by live adaptation. If adaptive, make it **silent but bounded**: after 3 consecutive fails in a chunk, widen gaps by up to 15% and slow timers; never tighten on success. Offer a visible "assist" toggle instead of hidden rubber-banding (trust issue noted above).

### Validation pipeline (build before content)
1. **Envelope reachability:** for each chunk, search (A* or DP over x,y,vy,time grids) for a flap sequence passing all hazards with **margin**: require paths at 0 ms, plus/minus 80 ms input jitter and plus/minus 10% flap strength. Report the "width of the corridor" at each x.
2. **Join checks:** every allowed exit/entry pair is simulated with the last 1 s of chunk A and first 1 s of B.
3. **Bots:** (a) perfect planner, (b) human-like bot with reaction delay and input noise; run 1,000 seeds per chunk and per assembled run. Flag chunks with clear rate under 60% for the human-like bot or under 100% for the planner.
4. **Metrics:** minimum corridor width, flap density (flaps/s), time between reaction-forcing events (>= 0.5 s), "blind" hazards (first visible < 0.8 s before contact), repetition score (same chunk within last 3), leniency/density from the PCG literature.
5. Failed seeds are logged and the generator retries, as Spelunky's community reports.

## Pitfalls
- Ad-hoc vertical shifts larger than the reachable envelope: the classic Flappy clone bug.
- Windows and glass: unclear whether it is a hazard or passage. Make state clearly legible by light, animation, sound.
- Camera hiding hazards on vertical dives; add look-ahead and slower falls in V-down chunks.
- Over-trusting the bot: a perfect planner is not a human; validate against recorded human attempts too.
- Unsourced claims: Jetpack Joyride, Temple Run, Alto and Downwell generators are not documented in what I found.
