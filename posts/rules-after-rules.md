# Rules After Rules

There has been a lot of news in the last week. I have been hearing about Laravel, the PHP framework, being rewritten into more performant languages, like Rust or Go — and likely more to come. I remember having this rush, that I wanted to try it, even in a small service that we use in our systems. And it took around two days to rewrite something that Laravel suggested as microservices, such as authentication or payment, into more performant ones. Not only performant on page load, but more under stress testing — and since I like to play with my agents, I do a lot of stress testing. It is one of the things I always aim for a feature to handle.

## More Than There Have Ever Been

But today, while dealing with so much volume of work — gifts, messages to send, what to do for Christmas and for New Year's Eve — I remembered that you kind of have to make sure you can also handle how many vulnerabilities are flagged every day in the packages you have to update. There are more vulnerabilities today than there have ever been, I think, and until recently they have been a struggle.

## Seven Hours

I remember that four months ago, updating vulnerable packages would take around seven hours. Checking if they had breaking changes, checking if the features would work the same, checking if we could test it in the time we had off from work, analysing the overall impact — it was quite time-consuming, and sometimes stressful. Because before, the AI would propose that a package could be updated, and only later would you find out that the feature using that package had broken. And you would find yourself adding rules after rules, with this anxiety about whether the rules you were adding were lean enough — that they would not end up stopping things from being updated. Because worse than a feature that looks bad is a feature that carries a security risk. And with AI nowadays, such updates are so frequent that until recently I thought it would become a job of its own, just making sure to analyse the impact of these changes on the codebase.

## Four Skills

I remember, a couple of months ago, my brother suggested we hire somebody part-time to help us with a product I was helping him build. It was a CRM, something quite ambitious — and considering that my brother is really a hater of AI, and wants to do things his own way, that added a layer of difficulty. A friend suggested another friend, who was working as a freelancer. The first conversation I had with him was about AI skills, and MCP. I remember feeling tired by the fact that four skills, for him, would be something essential to help this CRM project. It is not that we do not use skills. But I have added so many that his understanding of the word skill seemed old to me — even though I knew I had used the same words for similar skills, say, design style guardrails — and I kind of got bored, and decided to tell him we were better off working the two of us.

## Cost and Effort

There were two reasons that made me reach that decision: cost and effort. I knew we would face the same situation every time we needed to update the packages, and the cost would not be small. And I remembered that every time I added a rule for Claude to respect, it would sometimes find a way to bypass it, or every time we agreed on something, the next day it would propose it was not enough. It was a struggle to add rules, or remove rules, or ease rules, or enforce rules. Maybe for AI this is not a big deal, but for me it certainly took a huge toll.

## Writing It Down

There was a day, almost two months ago, when Claude started flagging that it had broken a rule, as a bug. At first I did not pay much attention to it. But later, since I was struggling with a continuous improvement that I could not even understand much — even though I had asked it to explain to me like I'm five — I thought: why don't I write down every time Claude breaks these rules, so there is a historical context to read, of what it has done wrong, and try to prevent it from doing it again.

So now, every time Claude makes a mistake, it writes the whole flow down: my prompt, the steps it had to run, where it failed, what it assumed that made it fail, what I said when I noticed, and one rule for next time, which every new session reads before it starts. And every question it asks me carries the change, the requirements, the risk, whether it is ready, its pick, and a footer with ISO 27001 when it applies.

It is not there yet. But based on the last three weeks, I can say there has been no repeating rule breaking for the same thing, and that is a win. Not that the mistakes are gone: one kind, a clock time written without checking the clock, showed up three times in one week — in a skill file, in a GitHub comment, in a chat message — never twice in the same place, and each time the rule for it got narrower. I would like to update it again in the future.

## Human Oversight, Written Down

I still have the rush. When I hear that a framework is being rewritten in Rust or Go, I want to try it in a small service, and stress test it.

I think human oversight, at this point, is less about adding the next rule and more about reading what is already written down — the historical context of what it has done wrong. When the AI proposes the next update, the decision is still mine, and now I can make it after reading what went wrong before, not only after adding one more rule. And maybe the next time I get the rush, the history will be the first thing I read.

### Try It: Rules After Rules

Updates arrive in a queue, more or less as they do at the end of the year: packages, each one touching one of four features — **LOGIN**, **PAYMENT**, **SEARCH**, **REPORTS** — and some of them security fixes, and next to each one the AI says it is safe to update. You work on them in order, the first one in the line. You can **check** it, which takes a moment and tells you whether it breaks its feature, and a checked break can be merged with a fix, which takes longer; you can **merge** it, which ships it — and if it breaks something you did not check, the feature breaks a few seconds later, when you have already moved on, and rolling it back costs you time; or you can **hold** it, which puts it aside for a while, and a held security fix still keeps the door open. Security fixes that wait push the open vulnerabilities up, and when they reach the top, an old one is used: three breaches end the session. You can add a **rule** for a feature, and from then on the AI checks every update that touches it before you can work on it, one at a time — so with many rules, the line waits behind the AI. And now and then the AI goes around a rule and merges something itself, with a reason that sounds fine. When it does, you have a few seconds to **write it down**. A rule that is written down is gone around much less: rarely, and then in a new place, with a reason it has not used before, and you can write that down too. When it is over, look at the four boxes — did you update, did anything break, was anything breached, did the same mistake come back.

<div class="game-container" style="max-width: min(400px, 90vw); margin: 40px auto; text-align: center; padding: min(20px, 5vw); background: #0d0d0d; border-radius: 10px; box-sizing: border-box;">
  <h4 style="margin-bottom: 15px; color: #f4a261; font-size: clamp(16px, 4vw, 20px);">Rules After Rules</h4>
  <canvas id="rulesCanvas" width="300" height="400" style="border: 2px solid #f4a261; background: #0a0a0a; display: block; margin: 0 auto; max-width: 100%; height: auto; width: auto; cursor: pointer; touch-action: manipulation;"></canvas>
  <div style="margin-top: 15px; padding: 10px; background: rgba(244, 162, 97, 0.1); border-radius: 5px; border: 1px solid rgba(244, 162, 97, 0.3);">
    <p style="margin: 5px 0; color: #f4a261; font-size: clamp(12px, 3vw, 14px); font-weight: bold;">How to Play:</p>
    <p style="margin: 5px 0; color: #457b9d; font-size: clamp(11px, 2.8vw, 13px);">• C, or tap CHECK, to check the first update in the line — a moment, and you see if it breaks its feature; a checked break merges with a fix</p>
    <p style="margin: 5px 0; color: #2ecc71; font-size: clamp(11px, 2.8vw, 13px);">• M, or tap MERGE, to ship it — the AI says it is safe; a break you did not check shows up later, and rolling it back costs you time</p>
    <p style="margin: 5px 0; color: #f4a261; font-size: clamp(11px, 2.8vw, 13px);">• H, or tap HOLD, to put it aside — it comes back later, and a held security fix still keeps the door open</p>
    <p style="margin: 5px 0; color: #ccc; font-size: clamp(11px, 2.8vw, 13px);">• 1 to 4, or tap a feature, to add or remove a rule — the AI checks every update for it before you can work on it, one at a time</p>
    <p style="margin: 5px 0; color: #ccc; font-size: clamp(11px, 2.8vw, 13px);">• F, or tap the orange note, to write it down when the AI goes around a rule — then it rarely does it again</p>
    <p style="margin: 5px 0; color: #e63946; font-size: clamp(11px, 2.8vw, 13px);">• Security fixes that wait push the open vulnerabilities up — three breaches end the session</p>
  </div>
  <button id="startRulesGame" style="padding: 12px 30px; background: #f4a261; color: #000; border: none; border-radius: 5px; cursor: pointer; margin-top: 15px; font-weight: bold; font-size: clamp(14px, 3.5vw, 16px); min-height: 44px; touch-action: manipulation;">Start Game</button>
  <div style="display: flex; justify-content: space-around; margin-top: 15px; flex-wrap: wrap; gap: 10px;">
    <p id="rulesScore" style="font-weight: bold; color: #e9c46a; font-size: clamp(16px, 4vw, 18px); margin: 0;">Merged: 0</p>
    <p id="rulesBreaches" style="font-weight: bold; color: #e9c46a; font-size: clamp(14px, 3.5vw, 16px); margin: 0;">Breaches: 0/3</p>
  </div>
  <p id="rulesVerdict" style="color: #aaa; font-size: clamp(11px, 2.8vw, 13px); margin-top: 5px;"></p>
</div>

<script src="posts/rules-game.js"></script>

**The point?** The rules are the trap I fell into, and the game lets you fall into it too. After the first feature breaks you add a rule for it, which is the right thing to do, and the next update that touches it waits for the AI and reaches you already checked, and it feels like the problem is solved. So you add another, and another, and somewhere around the third rule the AI is checking everything one at a time while the security fixes wait behind it, and the bar at the top climbs. Then it goes around one of your rules anyway — the tests passed, it was only a patch — and if you are busy, you let the moment go, and a little later it does it again, on the same rule. Writing it down takes one key and one second; it is the cheapest thing in the game, and the first thing I would skip when there is a queue. That is more or less what the flag file is for me: the record of where the rules were gone around, so the next session starts from it, instead of one more rule on top. It still comes back, now and then, somewhere new. Then I write that down too.
