# Autonomous long-running agent development: research notes (2027-01-01)

Sources marked [P] are Anthropic primary pages I read; [S] are search-result summaries only (verify before relying on specifics).

## Findings

**1. Long-running structure (initializer + progress file + feature list).** [P] anthropic.com/engineering/effective-harnesses-for-long-running-agents: the first session creates `init.sh` (starts dev server), `claude-progress.txt`, an initial git commit, and a JSON feature list (200+ items; category, description, steps, `passes:false`). Later sessions may only flip `passes`; editing or removing tests is "unacceptable". JSON was chosen because models corrupt it less than Markdown. Each session: read git log + progress file, pick ONE unfinished feature, start server, run a basic end-to-end check before new work, verify with a real browser (Puppeteer), commit, update notes. Targets: premature victory, undocumented half-done work, untested "done" features.

**2. Planner / generator / evaluator.** [P] anthropic.com/engineering/harness-design-long-running-apps: a planner expands 1-4 sentences into a spec (without it the generator under-scopes); a separate evaluator drives the live app with Playwright and grades it. Agents "praise their own mediocre work"; a standalone skeptical evaluator is far easier to tune than a self-critical generator, and out of the box "Claude is a poor QA agent" (needs tuning from reading its logs and correcting divergences). Subjective quality was made gradeable with a rubric (design quality, originality, craft, functionality; the first two weighted more) plus few-shot scored examples, which also reduced score drift. Sprint contracts: before building, generator and evaluator agree in a file on testable criteria (27 for one sprint); each criterion had a hard threshold, any failure fails the sprint. Cost: solo 20 min/$9 (core feature broken) vs full harness 6 h/$200; in a later $124.70 run QA was only about 6% of cost but caught real bugs. As models improved, sprints were dropped and the evaluator moved to one end-of-run pass: remove one component at a time, and keep the evaluator only where the task is beyond what the model does reliably alone. Context resets were essential for Sonnet 4.5 ("context anxiety"); Opus 4.5+ mostly did not need them and compaction sufficed.

**3. Context engineering.** [S] Anthropic context-engineering post: smallest set of high-signal tokens; compaction, file-based notes, sub-agent isolation, just-in-time grep retrieval.

**4. Claude Code docs.** [P] code.claude.com best-practices: give Claude a check to run; demand evidence (command plus output, or screenshot), because "all tests pass" alone tells little; write a SPEC.md then build in a fresh session with a written definition of done; after two failed corrections, `/clear` and re-prompt with what was learned; a fresh reviewer helps because it has not seen the reasoning, but delegating the same task to a subagent does not improve the answer; reviewer subagents get read-only tools (`tools: Read, Grep, Glob`), enforced by the harness; tell reviewers to skip style, since a reviewer asked to find problems always finds something and fixing all of it adds needless abstraction.

**5. Multi-agent economics.** [S] anthropic.com/engineering/multi-agent-research-system: Opus lead plus Sonnet workers beat single Opus by 90.2% on their research eval, but agents use about 4x and multi-agent about 15x the tokens of chat; token use explains about 80% of variance. Best for breadth-first, parallelizable, high-value work; poor for tightly coupled tasks (most coding).

**6. LLM-as-judge.** [S] arXiv 2406.07791, 2505.19477, 2411.15594 and 2026 follow-ups: position bias (varies by judge and task, can flip), verbosity bias, self-preference (judges favor their own model family). Position swapping is the standard fix; debate between judges can amplify bias after round one rather than remove it; structured multi-dimension scoring cut self-preference about 31% in one 2026 paper; cross-family panels help but are not available here (all Claude). I found no solid source on sycophancy specifically; treat it as a known risk and mitigate by structure.

**7. Automated playtesting.** [S] arXiv 2410.02829 (LLM agents as difficulty testers correlated strongly with human difficulty), RuleSmith 2602.06232 (agents play candidate rulesets, measure win-rate disparity), For a mobile casual game the cheap, deterministic route is scripted or greedy bots plus seeded random fuzzing, not LLM players; LLM playtesters are for "does this make sense / is it readable" passes.

**8. Perf in a loop.** [S] web.dev about:tracing, Chromium frame-rate docs, a 3Lens CI guide: collect FPS and frame-time from in-page `requestAnimationFrame` deltas and/or CDP metrics; Headless Chrome may silently fall back to SwiftShader (CPU), so log the renderer string and pin flags; set thresholds from a baseline distribution over several runs, not single numbers. Headless numbers are a regression signal, not a phone-performance measure.

## Operating rules for this project

**Goals and done**
- Before any code, write `docs/SPEC.md` (design source of truth) and `features.json`: every feature has id, one-line description, machine-checkable steps, `passes:false`. Agents change only `passes`, and only with attached evidence (command output or screenshot path).
- Acceptance criteria are numeric or observable: target fps and frame-ms p95 on a fixed scripted run, bundle size ceiling, load time, zero console errors, tap targets >= 44 px, a bot completes N runs without softlock.
- Subjective quality (look, feel): write a 4-6 criterion rubric with 1-5 anchors and 3+ reference images or scored example screenshots saved in `docs/rubric/`. Hard threshold per criterion (e.g. >= 4) and weight the criteria where the model is weakest (originality, polish), as Anthropic did.
- Define "feel" through measurable proxies: input latency, animation durations, hit-stop, shake amplitude, kept in a tunables file.

**Loop**
- Each session: read START HERE file, `git log -20`, `features.json` summary; run `init.sh` smoke test (build, load in headless, no console errors, 3 s of frames) BEFORE new work; do one feature; verify; commit; update progress file.
- Write the test or bot scenario first where possible (test-first for logic; scripted scenario for gameplay), then implement.
- Commit small, each commit green. Tag known-good checkpoints (`good-YYYYMMDD-N`); on a regression you cannot fix in two tries, revert to the tag rather than pile fixes on.

**Delegation and tiering**
- Opus plans, designs, and integrates. Sonnet for feature slices with a lean brief (files, acceptance, cheapest check). Haiku for mechanical checks (lint, run suite, collect metrics, diff screenshots).
- Parallelize only independent, file-disjoint work (assets, separate systems); keep tightly coupled gameplay/engine changes sequential in one context. Budget multi-agent at several times single-agent cost and use it only where it buys something (independent review, breadth research, parallel asset work).
- Reviewers and evaluators always start fresh, read-only, and are told "blockers and acceptance failures only, skip style".

**Review council (no human)**
- Council only for decisions that are expensive to reverse (art direction, core loop, monetization-like choices); everything else is decided by the owner with one fresh reviewer.
- Seats of 3-5 with different lenses (player feel, mobile perf, visual polish, red-team "how does this fail/bore/frustrate"). Each judges independently against the written rubric and returns scores plus evidence BEFORE seeing others. Then one aggregation pass (median score, list of disagreements), a single short challenge round only on disagreements; no open-ended debate (it amplifies bias).
- Counter same-model blind spots: rubric-anchored scoring with evidence, pairwise comparisons in both orders, include a "known-bad" and a "reference-good" calibration image in each batch and discard panels that rank them wrong, and prefer measured facts over opinion wherever a metric exists.

**Visual verification**
- Fixed-seed, fixed-viewport screenshots (e.g. 390x844 and one wide) at scripted states; store under `shots/<commit>/`. Use pixel-diff against the last accepted shot to flag change, then a fresh evaluator judges only the flagged or new shots against the rubric and the reference images, at reduced scale (0.3-0.5) to save tokens.
- The author of a scene never grades it. Extract measurable checks (colors in palette, contrast ratio of HUD text, nothing clipped outside safe area, element bounding boxes) into code.

**Playtesting and perf**
- Build a deterministic seeded sim mode. Bots: random, greedy, and "idle/no-input". Run hundreds of headless runs per change; record win/death rate by stage, time-to-first-fail, death position heatmap, softlocks, run-length distribution. Gate: idle bot must not win; greedy bot within target pass band; no softlocks.
- Perf script: fixed scenario, 3+ runs, log renderer string, frame-time p50/p95/p99, draw calls, heap; compare to baseline with a tolerance (e.g. p95 +10% fails). Baseline is updated only deliberately.

**Token efficiency and hand-off**
- Files are memory: START HERE file (state, next step, open decisions), `features.json`, `DECISIONS.md` (why, so it is not re-litigated), metrics baselines.
- Grep then ranged Read; never re-read whole files after editing; pipe logs through tail/grep; run cheap checks (typecheck, unit, smoke) before expensive ones (screenshots, council, perf).
- Hand off at about 250k in a fresh session; finish the current step first; rewrite START HERE in place.

## Pitfalls

- Self-praise: the builder or its same-context self marks work done. Require evidence and separate evaluators.
- Premature "done": features.json prevents it only if tests cannot be edited to pass.
- Lenient LLM QA: tune by reading evaluator logs and adding calibration examples; expect to iterate.
- Same-model council: shared blind spots, so diversity comes from lenses, data and calibration, not from more seats. Debate rounds inflate bias.
- Perf numbers from headless SwiftShader mislead; trust relative change only, and confirm renderer each run.
- Context rot and repeated failed corrections: after two failures, clear and re-brief. Art style and tunables drift over days: pin references in the spec.
- Several details are from summaries (marked [S]); verify before relying on them.
