# The Door Left Half Open

When I bought our family car I had not bought a parking place for it. I found one before the car had even arrived in Albania — a man with a house and some land around it had a space for me, in exchange for a monthly fee, and we settled quite quickly on paying every two months, which would work for us. The space has a gate, and the gate opens with a remote. I use it to go out and to come back in.

One day, while I was going out, I noticed that the door had been left half open. Not by me, I think, or maybe by me — that is not really the point. The point is that you cannot avoid thinking, once you have seen it like that, about the sensor. The one that checks whether a person is going through and stops the gate from closing, or from opening. How was it tested? What were the use cases that the QA who built this equipment thought of and ticked?

## How Was It Tested

I can assume a few things. If I tap the remote, the gate either opens or closes. If I tap it again while it is still moving, it stops. Then I have to tap it again, once or twice, to make it open or close again. That much I have learnt by using it. But there are things I have not learnt, because they have not happened to me yet. Maybe there is someone else who, while I am leaving the parking space, is trying to enter — and what about him, who thinks that I have seen him?

The QA of this flow is arbitrary, in the sense that somebody decided it. Somebody sat down and said: this is what the gate does when the beam is broken, this is what a second tap does, regardless of how I, the user with the remote, would like it to work. And with physical equipment we more or less accept that. There is an agreement, somewhere, that personalisation is not what QA is for, and that I will learn the gate as I go. But I am quite sure that this changes for software.

## Eighty Percent

While I was thinking about the last writings of the year — the ones that would close this circle of articles — I thought they should be about design. That was the plan. But things changed, and the struggles of every day changed the subject under me, so that design became more of a question than a topic. The question is this. If I am being proposed, continually, to change a software by my AI — filing bugs, revisions, observations — and I am accepting eighty percent of them, do I have a way of knowing whether it knows what I am trying to solve here?

## A Demo That Was Working

This came, not surprisingly, through a request from the CEO of the company I work for, on a compliance project. Not surprisingly because we are having a very good closing of the year, and so we also have new hires in the team. And for these new hires, differently from how we did it before, when we were a smaller team, each one now has their own environment in the demo. I was asked to revise some content that the AI had created — instructions that we add by hand, to help users perform some steps. Helper content, nothing more.

The request seemed simple. But when I went into the demo environment to do it, something was broken. A specific piece of content had gone missing completely. It had been working before, and now it did not work anymore. And when I asked the AI to check what the cause might have been, it told me everything except the actual thing. Which maybe led me to believe that, similarly to me and the CEO, the AI is both aiming ahead and forgetting. It cost me one whole day to debug something that it had created itself, and that it was sure was working.

## Guardrails

In most cases I put a lot of guardrails around it. I mostly do not allow it to commit for me. I try to stop it from handing me suggestions that make no sense. And I try to prevent it from filing a bug on something that was already fixed before — a circle of changes that looks, from the outside, like an infinite mitigation. The guardrails help, I think, but not enough. And while I think it is great that I am still able to keep my job, I often struggle to make sense of how to prevent it from doing stupid things, the kind that do not make sense to anyone who knows what the thing is for.

## Out of Focus

When I started programming, I remember I was making Pa Fokus — "out of focus", in Albanian — a really cool magazine in which each issue looked like an app. There was a format that I liked a lot, called EPUB fixed layout, which allowed me to add every interaction the design tool supported, and I used to go nuts with them, building things. Finding what a page could do was part of the fun, then.

Now that I am a software developer in the era of AI, my process has been to add as much quality assurance as I possibly can. I asked my AI tool to always give me test steps that I can run by hand. To use the testing tools, and in most cases also to simulate the manual testing with Playwright, so that I know, and do not forget, which screen we are talking about. Sometimes it does a really good job. But it cannot think as a human. Because I do assume that people in general do not have the time to think of solutions now, in the era of AI — everything should be there, present, and clear in how it is to be used. It is not treasure hunting anymore. The time when things were fun to find, when it was not clear where they were, is over; people really do not like it anymore, and I do not blame them, even if I remember when it was fun.

That creates a particular kind of app. An app built with AI does not only have the visual cues that every page would have if it were built with AI. It also carries the fact that the AI is not human enough to understand the friction of finding a hidden button, or a hidden version of a document, and who can view that version, and in which conditions. I do believe that the company I work for, after maturing our products a bit more, and after making sure that we have the most essential things in place, should think about user experience. Think about it and voice out the different changes we aim to implement, until something makes sense. Because, and this I can assure you, if it is built to look like a modern platform instead of a website from the nineties, it will be difficult — with plenty of hidden artefacts, and many keys, or one, to find them.

## Human Oversight, the Person Behind Me

So I am back at the gate, with the remote in my hand and the door half open. Somebody tested that sensor. They thought of the cases they thought of — a car in the beam, a tap while it moves — and they did not think of the person behind me who believes I have seen him, because nobody writes him down as a case. And I am doing the same thing, every day, from the other side. I accept eighty percent of what the AI proposes, and the manual in my head is from three updates ago, and when a piece of content goes missing in the demo I cannot say what moved it, and the AI, it turned out, could not say either.

Human oversight, I think, is the question I asked at the gate, but asked in time. How was this tested — which cases did you think of, show me the steps so that I can walk them myself, on the screen we are talking about. More guardrails will not do it, and refusing the eighty percent will not do it either; what does it, more or less, is knowing what the thing is for well enough to notice the case that is not on the list — the door left half open, the man who thinks I have seen him. Neither the sensor nor the AI knows he is there. Somebody with the remote in their hand has to look behind them.

### Try It: How Was It Tested

Here is the parking space, more or less, from above: the street at the top, your car inside at the bottom, a sliding gate between them with a beam across the opening, and a remote with one button. You **tap** to open, the car drives out on its own once the gap is wide enough, you tap to close — and if you drive off before it is closed, the door is left half open. The gate has three rules: what a tap does while it is moving, what the beam does when someone is in it, and what happens after it opens. You start with what I assumed: a tap stops it, the beam stops it, it stays open until you tap. Then the updates from the vendor start arriving at the top — a tap while moving now reverses, the gate closes by itself after eight seconds, the beam ignores anything under a metre — and each one **accepts itself** after a few seconds unless you refuse it, because you accept most of them. People turn up in the gateway: a neighbour who waits for you to let him in and thinks you have seen him, a kid on a bike who is under a metre and stops in the gateway, a van. You can **ask how it works**, which shows you the three rules as they are now, and while you read them you cannot tap. A gate that closes on someone the beam did not see is a hit, and three hits end the session; a neighbour who waits too long gives up; a door left half open is counted. When it is over, look at how many times the gate did something you could not have predicted — and at the four boxes: the trips you made, the rules you knew, nobody hit, the door closed.

<div class="game-container" style="max-width: min(400px, 90vw); margin: 40px auto; text-align: center; padding: min(20px, 5vw); background: #0d0d0d; border-radius: 10px; box-sizing: border-box;">
  <h4 style="margin-bottom: 15px; color: #f4a261; font-size: clamp(16px, 4vw, 20px);">How Was It Tested</h4>
  <canvas id="gateCanvas" width="300" height="400" style="border: 2px solid #f4a261; background: #0a0a0a; display: block; margin: 0 auto; max-width: 100%; height: auto; width: auto; cursor: pointer; touch-action: manipulation;"></canvas>
  <div style="margin-top: 15px; padding: 10px; background: rgba(244, 162, 97, 0.1); border-radius: 5px; border: 1px solid rgba(244, 162, 97, 0.3);">
    <p style="margin: 5px 0; color: #f4a261; font-size: clamp(12px, 3vw, 14px); font-weight: bold;">How to Play:</p>
    <p style="margin: 5px 0; color: #ccc; font-size: clamp(11px, 2.8vw, 13px);">• SPACE, or tap the gate, to use the remote — open, close, or whatever the rule says while it is moving</p>
    <p style="margin: 5px 0; color: #457b9d; font-size: clamp(11px, 2.8vw, 13px);">• A, or tap the manual, to ask how it works — the three rules as they are now, and while you read you cannot tap</p>
    <p style="margin: 5px 0; color: #2ecc71; font-size: clamp(11px, 2.8vw, 13px);">• Y accepts an update from the vendor, N refuses it — do nothing, and it accepts itself</p>
    <p style="margin: 5px 0; color: #f4a261; font-size: clamp(11px, 2.8vw, 13px);">• The car goes when the gap is wide enough — tap to close behind it, or the door stays half open</p>
    <p style="margin: 5px 0; color: #ccc; font-size: clamp(11px, 2.8vw, 13px);">• A neighbour who waits too long at the gate gives up — he thought you had seen him</p>
    <p style="margin: 5px 0; color: #e63946; font-size: clamp(11px, 2.8vw, 13px);">• A gate that closes on someone the beam did not see is a hit — three hits end the session</p>
  </div>
  <button id="startGateGame" style="padding: 12px 30px; background: #f4a261; color: #000; border: none; border-radius: 5px; cursor: pointer; margin-top: 15px; font-weight: bold; font-size: clamp(14px, 3.5vw, 16px); min-height: 44px; touch-action: manipulation;">Start Game</button>
  <div style="display: flex; justify-content: space-around; margin-top: 15px; flex-wrap: wrap; gap: 10px;">
    <p id="gateScore" style="font-weight: bold; color: #e9c46a; font-size: clamp(16px, 4vw, 18px); margin: 0;">Trips: 0</p>
    <p id="gateHits" style="font-weight: bold; color: #e9c46a; font-size: clamp(14px, 3.5vw, 16px); margin: 0;">Hits: 0/3</p>
  </div>
  <p id="gateVerdict" style="color: #aaa; font-size: clamp(11px, 2.8vw, 13px); margin-top: 5px;"></p>
</div>

<script src="posts/gate-game.js"></script>

**The point?** The first trips go the way you assumed. Tap, the gate slides open, the car goes, tap, it closes, and the three lines of the manual are the ones you wrote yourself. Then an update arrives while the car is halfway through and you are busy, and it accepts itself, and the next time you tap a moving gate it does the opposite of what you expected. Usually that is when the neighbour is in the beam. You start asking how it works, which helps, and costs you the second in which the gate keeps moving, and by the fourth or fifth update you notice that you have stopped reading them, because they arrive while you are driving. The kid on the bike is the one that gets you: the beam that now ignores anything under a metre was an update you accepted without reading, and it was described, truthfully, as fewer false stops. By the end the game tells you how many times the gate surprised you, and how many of the updates you accepted without knowing what they changed. I know which of the two numbers is mine before the game tells me: I am the one who accepts eighty percent. I went nuts with interactions once, in Pa Fokus, when finding them was still part of the fun. Nobody wants to find out how a gate works by standing in the beam — somebody with the remote in their hand should be able to ask how it was tested, and get the steps, before the door is half open.
