---
name: aim-high
description: Turn a short or low-level ask into an ambitious goal (altitude, depth, range, speed) before building. Use for "aim high", "raise the bar", a standing goal, or a small ask that hides a bigger one.
---

<!-- Copied from plugins/loopy/skills/aim-high/ by plugins/sync.py. Edit the source there, then run python3 plugins/sync.py. -->

# Aim high

A small ask ("fix X") often hides a goal ("X never breaks"). Rewrite the ask into one ambitious prompt, show it in a few lines, then build it. Ambition is for the work, never for people or for the rules.

## 1. Altitude: goal, not task
- State the outcome that must stay true: "No child ever loses stars", not "fix this bug".
- Write the finish line as something you can run or measure: a check, a count, a number on a screen size.
- Name what is out of scope, so a big goal does not grow without end.

## 2. Depth: the expert's bar
- Name the expert who would be proud of it (a primary maths teacher, a web performance engineer, a privacy officer, a game designer for 7-year-olds).
- Set a stretch number past what looks reasonable: "under 300 ms on a cheap phone on 3G", "zero ways to lose a star". Measure today's number first.
- Fall short? Report the nearest measured number and what blocks the rest. Never fake a result or loosen a check to reach it.

## 3. Range: many viewpoints
Check the goal from each, and write one pass line per viewpoint:
- **Child** (age 6 to 14, English and German, small phone): clear, fun, no dead ends, nothing cut off.
- **Parent**: trust, no ads or tracking, easy to carry stars to a new device, plain words.
- **Teacher**: right maths and spelling, the right level for the grade, nothing misleading.
- **Privacy officer**: no outside requests, data stays on the device (Family sync and the Stay in touch email are the only exceptions, and only when a grown-up turns them on or taps Save), nothing in the repo or logs that identifies a child.
- **Owner**: free tier, small pull requests, docs in plain English.
Drop a viewpoint only if it truly does not apply, and say so.

## 4. Speed: split and run side by side
- Cut the goal into pieces that do not touch the same file. One issue each, added to roadmap #21 once the owner wants the build (a plan-only ask creates none).
- Run read-only work together (`researcher` with `Explore`, `qa-engineer` with `screens`). One `developer` owns a branch at a time.
- A shared change goes first as its own pull request, the rest stack on it. Say the merge order.

## 5. Write it down
Show the owner the rewritten prompt in this shape, no more than 15 lines:

> **Goal:** one sentence that stays true.
> **Done when:** the checks and numbers.
> **Bar:** the expert and the stretch number, today's number beside it.
> **Viewpoints:** one pass line each.
> **Pieces:** the issues and their order.
> **Out of scope:** what this does not touch.

If the owner only asked for a plan ("Plan for X"), run `plan-options` and stop at the options. Otherwise go on and build it with the `development-loop` skill, one piece at a time. Stop for the owner only when a choice changes the goal, deletes something, or changes how the screen looks in a big way. Then use `plan-options`: numbered options, a picture each, a ⭐.

## Limits that stay
The stretch never overrides the project's rules: saved data is never lost, no outside requests, English and German, free tier, the owner's steps stay the owner's (merge, deploy, secrets, repo settings). A goal that needs one of those is a question for the owner, not a shortcut.
