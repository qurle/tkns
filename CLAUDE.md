## Context

I am building the new design tokens system and i want it to be compliant with my older system https://github.com/VKCOM/vkui-tokens (you can reference `../vkui-tokens` in READ-ONLY mode).

## Task

Update style dictionary configs using following its docs https://styledictionary.com/reference/api/ (and further).

## Reasons

Strict typescript was very hard to maintatin and scale, and custom format just wasn't worth that. Also no way to use plugins and HELLA LOT of interfaces and references. 

## Reference (Old library way)

- Reference input: `old_example/milkshake/design.tokens.ts` \
Yes, it's Typescript. I want to get rid of that and use JSONs. \
It has some references to `figma/vk.json`. Resolve them IF NEEDED.
- Reference output: `old_example/dist/themes/milkshake[Light|Dark]` \
It outputs two folders: dark and light.

## Target (New library way)

- Input: `themes/vk/milkshake/design.tokens.json` \
It should be compliant with W3C Design Tokens format. It's kinda good and final
- Output: `dist/themes/vk/milkshake` \
It should be close to the reference input. Minor differences are forgivable tho. \
Also add `css`, `android`, `compose`, `ios` and `ios-swift` folders as generated with Style Dictionary by default. Generate and place older version stuff (`struct.json`, `index.css`, `index.json` old `css`, ) into the `legacy` folder.

## If there are differences

When generating, you can ignore small inconviniences like wrong prefix of token or a bit old value.

Create `diff.md` files to explain those differences.

## Question me

Before going to the main task, ask questions if needed. You can grill and roast me to get the full info, desired way, goal and causes.

## Process

Spawn some agents:
- Orchestrator: following the process, utilizing agents and resolving the disputes.
- Editor: researching and applying code.
- Reviewer: checking the code and giving sugesstion.

Editor should iterate over and over until target and references are close enough (minor differences, described at `diff.md`). Time is pretty unlimited, but be realistic in timing. Save the tokens by compacting the conversation when NO BIG and context-rich tasks are running. 

When it's ready, make reviewer check the code and run 2-3 iteration. Stop early when there are no major fix to apply.

You can spawn more agents if you need. But don't parallize the same work. We need consistency.

## Caveman

Use like caveman and cavecrew to save tokens. If you find it appropriate.

## Rules

- Don't edit `themes/vk/milkshake/design.tokens.json`.
- Don't edit anything out of this folder scope or temporary storage.
- Call the orchestrator, than me (the user) if unsure.

That's it. Godspeed.
