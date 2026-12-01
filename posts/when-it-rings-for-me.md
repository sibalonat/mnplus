# When It Rings for Me

It started one day last month, in November. I was going through many feature requests, at the end of the year, the time when the effort of the sales department is the most essential. I had many terminals open. I keep the editor open as well, because I still want to have the feeling of reading the code — although, I have to say, I do that less and less. But I had many terminals open, and I was having issues keeping track of when a session required my attention, when another one had finished, and what was left of the requirements I had placed in the prompt for it to perform.

So I had this idea that my AI could change the behaviour of my terminal, so that it would ring, or make a sound, whenever it asks me to decide. It rings now. Since the middle of November, when a session is waiting for me, its tab rings the bell and the taskbar flashes.

## Two Hours, Two and a Half Days

I needed it because of the numbers. There were many requirements, and to implement them and test them, for the client, would have taken the AI maybe two hours. It would have taken me at least two and a half days, for seven hundred pages of guided tests. So for more than a week I worked on different solutions, making sure I had placed all the possible guardrails, so that I would be the one with the final say on the features.

## Not Enough, Every Time

On the last day I noticed that I could not understand the risks of my own feature. I was feeling uneasy. It sometimes happens with me. Because once I am over the enthusiasm I have when I find a new solution for making the automated tests easy for me, I understand, later, that it is not enough. Every time.

## Adapted to Them

One of the things I like about the time we are in, as developers, is that so many things are possible, sometimes for very little effort. I remember a discussion we were having, in our monthly conversation with the CEO of ResilientX, about the business needs of companies now, with more and more of them facing different risks that could impact their business continuity. Among other things, I assumed he was saying that clients are more ready to pay, but ready to pay less — for something that, first, has more competition, and also, more importantly, for a digital solution that is not adapted to their exclusive needs. In a sense, a SaaS that does something very well, but not to their existing requirements and without ease of adaptation, is not enough anymore.

## The Same People They Trust

I reflected on it later. People still want to focus on the practicality of the solution: if they invest in a more resilient way of doing things, they want to keep a similar way of working, with the same people they trust. Those two things are non-negotiable, and it is us who have to learn to understand them as much as we can.

Taking this into account, and considering how much on steroids the use of AI for business development is becoming, there are more and more signs that the decisions we take put at risk the continuity of the work clients are used to performing. We might implement something that, as a result, breaks the flow of work of another client. Asking the AI to just backfill the data into the new flow cannot be enough. It is difficult to implement, but also to adapt.

To keep things going, we should always be aware of the inherent risks — almost invisible ones — that challenge a business's continuity. It is always good practice to think of data not just as something we process, but also as a legal requirement. And in this case it is our job to make sure our implementations do not slide into pure slop.

## A Line About ISO 27001

I am very lucky: we make sure our ISO standards are enforced. The organisation has policies and procedures that are respected, and we comply with them. It is difficult, sometimes, to remember everything. That is why, one day, I remembered to do something that also helps me learn more about the requirements I have to comply with as a developer. Whenever I ask something of my AI, I always ask it to keep in mind what the change is, the requirements, the risks, and whether it is ready to deploy — and, beside all this, whether it impacts any of the clauses or controls of ISO 27001. I keep it as a practice to read that part, and it is also a way for me to learn.

Many people, for sure, want to keep focusing on the operational side of defending, and I am sure it is important. But defending is also learning about the risks, and how to govern them.

## Human Oversight, After the Ring

So I go back to the terminal that rings. It does its job: when a session needs me, its tab rings, and I know where to go. But a ring, I think, can only ever tell me when to come. On the last day of that week every guardrail for the final say was in place, and I still could not understand the risks of my own feature.

The final say is only worth something if I understand what I am saying yes to. And the people on the other side of the change, who want to keep working the same way, with the same people they trust, will never hear any ring; they will only notice whether their work goes on, or not. That is why I keep asking my AI about the risks and about ISO 27001, and why I keep reading that part, slowly, the way I still read the code when I can. It is not enough, every time — I know that about myself by now. But it is the part of human oversight that is mine to do, before I say yes.

### Try It: When It Rings

Four terminals, three clients, and you with the final say. When a terminal needs you, it **rings**; pick it, and you see the change and which client asked for it. If nobody answers in time, it stops, waits, and rings again later with the same change. You can **approve** it at once, which ships it. You can **read** it first, which takes a moment while the other terminals keep ringing, and shows you the risk, if there is one — which other client it reaches — and the ISO 27001 control it touches. Once you have read it, you can **send it back** to be adapted, which takes the terminal a while longer and takes the risk out. Send it back without reading, and it adapts everything except the risk you did not name. The first rings carry nothing; after that about half the changes carry a risk, more as the session goes on. A risky change you approve, read or not, does not break anything at once: some seconds later, at another client, a flow stops — their weekly report comes back empty, their nightly import stops. Three broken flows end the session. When it is over, look at the four boxes — what you shipped, whether you read the risks, whether anything broke, whether you answered — and at the line that counts the risky changes you approved without reading.

<div class="game-container" style="max-width: min(400px, 90vw); margin: 40px auto; text-align: center; padding: min(20px, 5vw); background: #0d0d0d; border-radius: 10px; box-sizing: border-box;">
  <h4 style="margin-bottom: 15px; color: #f4a261; font-size: clamp(16px, 4vw, 20px);">When It Rings</h4>
  <canvas id="ringCanvas" width="300" height="400" style="border: 2px solid #f4a261; background: #0a0a0a; display: block; margin: 0 auto; max-width: 100%; height: auto; width: auto; cursor: pointer; touch-action: manipulation;"></canvas>
  <div style="margin-top: 15px; padding: 10px; background: rgba(244, 162, 97, 0.1); border-radius: 5px; border: 1px solid rgba(244, 162, 97, 0.3);">
    <p style="margin: 5px 0; color: #f4a261; font-size: clamp(12px, 3vw, 14px); font-weight: bold;">How to Play:</p>
    <p style="margin: 5px 0; color: #ccc; font-size: clamp(11px, 2.8vw, 13px);">• 1 to 4, or tap a terminal, to pick one that rings — if you pick none, the one ringing longest is picked for you</p>
    <p style="margin: 5px 0; color: #457b9d; font-size: clamp(11px, 2.8vw, 13px);">• R, or tap READ or the panel, to read it first — the risk, the client it reaches, the ISO 27001 line; the others keep ringing</p>
    <p style="margin: 5px 0; color: #2ecc71; font-size: clamp(11px, 2.8vw, 13px);">• Y, or tap APPROVE, to ship it — a risky change breaks another client's flow some seconds later, read or not</p>
    <p style="margin: 5px 0; color: #f4a261; font-size: clamp(11px, 2.8vw, 13px);">• B, or tap SEND BACK, to have it adapted — it takes out only the risk you read</p>
    <p style="margin: 5px 0; color: #ccc; font-size: clamp(11px, 2.8vw, 13px);">• A terminal that rings too long stops, waits, and rings again with the same change — it counts as missed</p>
    <p style="margin: 5px 0; color: #e63946; font-size: clamp(11px, 2.8vw, 13px);">• Three broken flows end the session — M turns the bell sound on or off</p>
  </div>
  <button id="startRingGame" style="padding: 12px 30px; background: #f4a261; color: #000; border: none; border-radius: 5px; cursor: pointer; margin-top: 15px; font-weight: bold; font-size: clamp(14px, 3.5vw, 16px); min-height: 44px; touch-action: manipulation;">Start Game</button>
  <div style="display: flex; justify-content: space-around; margin-top: 15px; flex-wrap: wrap; gap: 10px;">
    <p id="ringScore" style="font-weight: bold; color: #e9c46a; font-size: clamp(16px, 4vw, 18px); margin: 0;">Shipped: 0</p>
    <p id="ringBreaks" style="font-weight: bold; color: #e9c46a; font-size: clamp(14px, 3.5vw, 16px); margin: 0;">Broken: 0/3</p>
  </div>
  <p id="ringVerdict" style="color: #aaa; font-size: clamp(11px, 2.8vw, 13px); margin-top: 5px;"></p>
</div>

<script src="posts/ring-game.js"></script>

**The point?** Look at the end screen before you play again. One line counts the risky changes you approved without reading them, and next to it, the ones you read and approved anyway. They are different mistakes. The first is the enthusiasm — the first rings are a tooltip and a filter, nothing behind them, the counter goes up, and by the time a change has a risk in it you have stopped reading. The second is the hurry: you read it, the ISO line was right there, and the next terminal was already ringing. Either way, some seconds later, at a client you were not thinking about, a report comes back empty or an import stops, and nothing on your screen says which yes it was. Sending a change back without reading it does not save you either; it comes back adapted in everything except the risk you did not name. The ISO line under each risk is the part I would read even if the game did not punish you for skipping it, because that is where I learn which risks I am supposed to be governing, and how.
