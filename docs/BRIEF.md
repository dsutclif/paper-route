# Doug's brief, verbatim (source of truth above SPEC.md)

Every plan, spec and milestone is checked against these words. Where SPEC.md or any doc disagrees with them, these win. Do not paraphrase them into other docs without quoting.

## 1. Original request (2027-01-01 17:17 UTC)
> Build me a 2d (l/r as well as up down) 1p version of Flappy bird that takes place in a city and alternatively takes you through indoor and outdoor landscapes where not only windows but also indoor objects like books create obstacles to fly around. I want a rich visual landscape with realistic finishes and textures built in a highly stylized way with a plane based on a real paper plane shape you could actually fold. I'm not the first to build a game like this so research what has worked for others before starting, wherever there is a challenge or barrier, come up with a way to avoid having to deal with it or to address it in a way that builds the aesthetic / story / vibe / etc. this should look like a commercial indie game inspired by AAA studio level design, it must run in browser on mobile smoothly.
> 
> this + one response message to any questions you have will be your only prompts, I want you to work autonomously using best practices until you are fully satisfied with the game being rich, realistic, stylized, playable, and smooth on most smartphones and browsers.
> 
> follow autonomous development best practices for opus 5.5. not sure if these are still current but at one time this meant things like setting goals and iterating towards them, using agents in specific ways, councils to make decisions in my absence. I also want you to develop this within max 1 week worth of tokens on my plan, so prioritize the best game dev, but within that, be efficient. if that means cutting off chats at 250k tokens, let me know. also evaluate relevant best practices for AAA visual quality, which are appropriate, and how will you use (eg. should we Replace Procedural Primitives with PBR & Shaders?)
> 
> if you need me to trigger something due to your guardrails, that is acceptable. assume i will say yes to whatever so only ask when you are not allowed to continue without me. you have access to my github and can create a new board there a as a backlog or coordination space for this project. if you need access to other platforms or to build any hooks to optimize outcomes, tell me right up front, as mentioned after this message I will only respond to one reply from you before leaving you to do the rest on your own.

## 2. His one reply to the plan (17:30 UTC)
> use chrome to make a public repo in github. i'm logged in in the active browser
> consider this my standing yes to download free (CC0) assets...
> consider this my standing yes for a local scheduled task that restarts work
> turn off anything you don't need
> outpost work is paused. it is shipped now. if anything from outpost is consuming capacity you need, you can pause it till this project is done
> agree to plan other than that, just to check though, i see much more reference to the specific tactics (250k limit, pbr materials) i mentioned, just make sure you actually research the full breadth of best practices for each of the areas I mentioned before starting and don't just take the easy route of evaluating the few options I mentioned.
> 
> othewise go ahead. blow me away! you are the most powerful model on the planet and the forefront of earthly cognition. make this better than I could imagine

## 3. After M1 shipped side-on (session 2, ~19:00 UTC)
> just checking, you know it's supposed to be 1p view not sidescroll, right?

> image quality and richness is  also miles away from AAA, all the posts and project examples in the press say opus 5.5 can make beautiful web playable 3d worlds but yours looks even less textural than south park paper cutouts. what did you miss in your research? or is this just the expected state of milestone 1 with Milestone 2 or later intended to address it? 
> 
> either way, start over with the implemented corrections.

## How to read it (decided in session 2 from his corrections)
- **1p = first-person view**: the camera is the letter itself, looking forward from its nose (the dart tip may be just in view). Not a side-scroller, not a chase camera.
- **2d (l/r as well as up down)** = two steering axes: turn left/right and climb/dive, while flying forward through a 3D city.
- **Visual bar**: "commercial indie game inspired by AAA studio level design", "rich visual landscape with realistic finishes and textures built in a highly stylized way". He judged the M1 build (procedural textures on plain boxes, flat light) as far below this. The look must be proven on a still before gameplay is built on it.
