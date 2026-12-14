// rules-game.js - Rules After Rules
// Updates arrive in a queue, each touching one of four features, some of them
// security fixes, and next to each one the AI says it is safe to update. You
// work on them in order: check it (a moment, and you see if it
// breaks its feature), merge it (it ships; a break you did not check shows up a
// few seconds later), or hold it (it comes back later; a held security fix
// keeps the door open). Security fixes that wait push the open vulnerabilities
// up; at the top an old one is used, and three breaches end the session. A
// rule for a feature makes the AI check every update that touches it first,
// one at a time, so with many rules the queue waits behind the AI. Now and then
// the AI goes around a rule and merges something itself. Write it down, and it
// goes around that rule much less - rarely, and then in a new place.
(function () {
    'use strict';

    let gameInitialized = false;
    let retryCount = 0;
    const MAX_RETRIES = 20;

    function initRules() {
        const canvas = document.getElementById('rulesCanvas');
        const ctx = canvas ? canvas.getContext('2d') : null;
        const startBtn = document.getElementById('startRulesGame');
        const scoreEl = document.getElementById('rulesScore');
        const breachEl = document.getElementById('rulesBreaches');
        const verdictEl = document.getElementById('rulesVerdict');

        if (!canvas || !ctx || !startBtn || !scoreEl || !breachEl || !verdictEl) {
            if (retryCount < MAX_RETRIES) {
                retryCount++;
                setTimeout(initRules, 200);
            }
            return;
        }

        if (gameInitialized) return;
        gameInitialized = true;

        const W = 300;
        const H = 400;

        // layout, top to bottom
        const EXPO_Y = 36;                      // the open vulnerabilities bar
        const QUEUE_Y = 60;
        const CARD_H = 32;
        const CARD_GAP = 3;
        const QUEUE_N = 4;                      // cards shown, down to y 197
        const MORE_Y = 205;
        const BANNER_Y = 210;
        const BANNER_H = 24;                    // the AI went around a rule
        const FEAT_Y = 240;
        const FEAT_H = 46;                      // four features
        const BTN_Y = 292;
        const BTN_H = 30;
        const FOOT_Y = 352;

        const SESSION_MS = 75000;
        const CHECK_MS = 1500;                  // you check it
        const FIX_MS = 2200;                    // you merge a checked break with a fix
        const AI_CHECK_MS = 3500;               // the AI checks it, for a rule, one at a time
        const HOLD_MS = 10000;                  // a held update comes back
        const ROLLBACK_MS = 1800;               // you roll back a feature that broke
        const BANNER_MS = 4000;                 // the moment to write it down
        const MAX_BREACHES = 3;

        const C_BG = '#0a0a0a';
        const C_GRID = '#232323';
        const C_GRID_HEAD = '#151515';
        const C_LIT = '#f4a261';
        const C_DARK = '#6c7a86';
        const C_RED = '#e63946';
        const C_RED_FILL = 'rgba(230, 57, 70, 0.25)';
        const C_GOOD = '#2ecc71';
        const C_GOOD_FILL = 'rgba(46, 204, 113, 0.22)';
        const C_BLUE = '#457b9d';
        const C_BLUE_TEXT = '#7fb3d0';
        const C_BLUE_FILL = 'rgba(69, 123, 157, 0.45)';
        const C_TEXT = '#ecf0f1';
        const C_MURKY = '#8a8f94';

        const FEATURES = ['LOGIN', 'PAYMENT', 'SEARCH', 'REPORTS'];
        const PACKAGES = [
            { n: 'auth-token', f: 0 }, { n: 'session-store', f: 0 }, { n: 'password-hash', f: 0 },
            { n: 'money-format', f: 1 }, { n: 'card-gateway', f: 1 }, { n: 'invoice-pdf', f: 1 },
            { n: 'search-index', f: 2 }, { n: 'text-match', f: 2 }, { n: 'cache-store', f: 2 },
            { n: 'csv-parser', f: 3 }, { n: 'pdf-export', f: 3 }, { n: 'date-utils', f: 3 }
        ];
        // what the AI says when it goes around a rule
        const AROUND = [
            'it was only a patch',
            'the tests passed',
            'it looked safe to me',
            'the rule did not name this package',
            'it was a security fix, so I hurried'
        ];

        let running = false;
        let loopId = null;
        let lastTick = 0;
        let elapsed = 0;

        let queue = [];                         // { name, feature, from, to, major, security, breaks, checked, aiT, aiT0 }
        let held = [];                          // { card, t }
        let features = [];                      // { rule, written, bypassed, used, brokenN }
        let busy = null;                        // { kind: check | fix, t, T, card }
        let banner = null;                      // { feature, name, line, again, t, T }
        let pendingBreaks = [];                 // { at, feature, name, to }
        let rollbacks = [];                     // features waiting to be rolled back
        let nextCardIn = 0;
        let exposure = 0;
        let breachFlash = 0;

        let arrived = 0;
        let securityArrived = 0;
        let merged = 0;
        let checkedCount = 0;
        let aiChecked = 0;
        let fixes = 0;
        let heldCount = 0;
        let broke = 0;
        let breaches = 0;
        let rulesAdded = 0;
        let bypasses = 0;
        let writtenCount = 0;
        let repeats = 0;                        // the AI went around a rule it had gone around before, never written down
        let newPlace = 0;                       // it went around a written rule: rarely, and in a new place
        let endIn = null;

        let shakeTimer = 0;
        let feedbackText = '';
        let feedbackColor = '';
        let feedbackTimer = 0;

        function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
        function rand(a, b) { return a + Math.random() * (b - a); }
        function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
        function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

        function showFeedback(text, color, ms) {
            feedbackText = text;
            feedbackColor = color;
            feedbackTimer = ms || 1900;
        }

        function progress() { return clamp(elapsed / SESSION_MS, 0, 1); }

        function rulesOn() {
            let n = 0;
            for (let i = 0; i < features.length; i++) if (features[i].rule) n++;
            return n;
        }

        function securityWaiting() {
            let n = 0;
            for (let i = 0; i < queue.length; i++) if (queue[i].security) n++;
            return n;
        }

        function securityHeld() {
            let n = 0;
            for (let i = 0; i < held.length; i++) if (held[i].card.security) n++;
            return n;
        }

        // you work on the updates in order: the first in the line, once the AI is done with it
        function readyIndex() {
            return queue.length && queue[0].aiT <= 0 ? 0 : -1;
        }

        // the one the AI is checking now: it checks one at a time
        function aiIndex() {
            for (let i = 0; i < queue.length; i++) if (queue[i].aiT > 0) return i;
            return -1;
        }

        function current() {
            const i = readyIndex();
            return i >= 0 ? queue[i] : null;
        }

        function removeCard(card) {
            const i = queue.indexOf(card);
            if (i >= 0) queue.splice(i, 1);
        }

        // ---------------------------------------------------------------- the updates
        function newCard() {
            const p = progress();
            const pk = pick(PACKAGES);
            const major = Math.random() < 0.3 + 0.1 * p;
            const security = Math.random() < 0.35 + 0.2 * p;
            const a = 1 + Math.floor(Math.random() * 6);
            const b = Math.floor(Math.random() * 10);
            const c = Math.floor(Math.random() * 10);
            const from = a + '.' + b + '.' + c;
            const to = major ? (a + 1) + '.0.0' : a + '.' + b + '.' + (c + 1 + Math.floor(Math.random() * 3));
            const breaks = Math.random() < (major ? 0.55 : 0.15);
            return { name: pk.n, feature: pk.f, from: from, to: to, major: major, security: security, breaks: breaks, checked: false, aiT: 0, aiT0: 1 };
        }

        function doMerge(card, viaFix) {
            merged++;
            if (card.security) exposure = Math.max(0, exposure - 12);
            if (viaFix) fixes++;
            else if (card.breaks) pendingBreaks.push({ at: elapsed + rand(3000, 5000), feature: card.feature, name: card.name, to: card.to });
        }

        function goAround(card) {
            const f = features[card.feature];
            bypasses++;
            if (f.written > 0) newPlace++;
            else if (f.bypassed > 0) repeats++;
            f.bypassed++;
            // a written rule is only gone around in a new place: with a reason it has not used before
            let pool = AROUND;
            if (f.written > 0) pool = AROUND.filter(function (r) { return f.used.indexOf(r) < 0; });
            const line = pick(pool);
            if (f.used.indexOf(line) < 0) f.used.push(line);
            doMerge(card, false);
            if (banner) showFeedback('The last one was not written down.', C_LIT, 2200);
            banner = { feature: card.feature, name: card.name, line: line, again: f.written > 0, t: BANNER_MS, T: BANNER_MS };
        }

        function arrive() {
            const card = newCard();
            arrived++;
            if (card.security) securityArrived++;
            const f = features[card.feature];
            if (f.rule) {
                const chance = (0.3 + 0.1 * progress()) / (1 + 3 * f.written);
                const canGoAround = f.written === 0 || AROUND.some(function (r) { return f.used.indexOf(r) < 0; });
                if (canGoAround && Math.random() < chance) { goAround(card); return; }
                card.aiT = AI_CHECK_MS;
                card.aiT0 = AI_CHECK_MS;
            }
            queue.push(card);
        }

        // ---------------------------------------------------------------- actions
        function check() {
            if (busy) { showFeedback(busy.kind === 'rollback' ? 'You are rolling back ' + FEATURES[busy.feature] + ' first.' : 'Still working on the last one.', C_DARK); return; }
            const card = current();
            if (!card) { showFeedback(queue.length ? 'The first update is waiting for the AI, for your rule.' : 'Nothing waiting.', C_DARK); return; }
            if (card.checked) { showFeedback('Already checked.', C_DARK); return; }
            busy = { kind: 'check', t: CHECK_MS, T: CHECK_MS, card: card };
        }

        function merge() {
            if (busy) { showFeedback(busy.kind === 'rollback' ? 'You are rolling back ' + FEATURES[busy.feature] + ' first.' : 'Still working on the last one.', C_DARK); return; }
            const card = current();
            if (!card) { showFeedback(queue.length ? 'The first update is waiting for the AI, for your rule.' : 'Nothing waiting.', C_DARK); return; }
            if (card.checked && card.breaks) {
                busy = { kind: 'fix', t: FIX_MS, T: FIX_MS, card: card };
                return;
            }
            removeCard(card);
            doMerge(card, false);
            showFeedback(card.checked ? 'Merged. Checked, and safe.' : 'Merged. The AI said it was safe.', C_GOOD);
        }

        function hold() {
            if (busy) { showFeedback(busy.kind === 'rollback' ? 'You are rolling back ' + FEATURES[busy.feature] + ' first.' : 'Still working on the last one.', C_DARK); return; }
            const card = current();
            if (!card) { showFeedback(queue.length ? 'The first update is waiting for the AI, for your rule.' : 'Nothing waiting.', C_DARK); return; }
            removeCard(card);
            held.push({ card: card, t: HOLD_MS });
            heldCount++;
            showFeedback(card.security ? 'Held. A security fix, waiting all the same.' : 'Held. It comes back later.', C_LIT);
        }

        function finishBusy() {
            const b = busy;
            busy = null;
            if (b.kind === 'rollback') {
                features[b.feature].brokenN = Math.max(0, features[b.feature].brokenN - 1);
                showFeedback(FEATURES[b.feature] + ' rolled back.', C_DARK);
                return;
            }
            const card = b.card;
            if (queue.indexOf(card) < 0) return;
            if (b.kind === 'check') {
                card.checked = true;
                checkedCount++;
                if (card.breaks) showFeedback('It breaks ' + FEATURES[card.feature] + '. Merge it with a fix, or hold it.', C_RED);
                else showFeedback('Checked: safe.', C_GOOD);
            } else {
                removeCard(card);
                doMerge(card, true);
                showFeedback('Merged with a fix. ' + FEATURES[card.feature] + ' keeps working.', C_GOOD);
            }
        }

        function toggleRule(i) {
            const f = features[i];
            f.rule = !f.rule;
            // the rule covers the updates already waiting too
            for (let k = 0; k < queue.length; k++) {
                const c = queue[k];
                if (c.feature !== i || (busy && busy.card === c)) continue;
                if (f.rule && !c.checked && c.aiT <= 0) { c.aiT = AI_CHECK_MS; c.aiT0 = AI_CHECK_MS; }
                if (!f.rule && c.aiT > 0) c.aiT = 0;
            }
            if (f.rule) {
                rulesAdded++;
                showFeedback('Rule on ' + FEATURES[i] + ': the AI checks every update for it first.', C_LIT, 2200);
            } else {
                showFeedback('Rule on ' + FEATURES[i] + ' removed.', C_DARK);
            }
        }

        function writeDown() {
            if (!banner) { showFeedback('Nothing to write down.', C_DARK); return; }
            const f = features[banner.feature];
            f.written++;
            writtenCount++;
            banner = null;
            showFeedback('Written down. Every new session reads it first.', C_GOOD);
        }

        // ---------------------------------------------------------------- the loop
        function update(dt) {
            elapsed += dt;
            if (feedbackTimer > 0) feedbackTimer -= dt;
            if (shakeTimer > 0) shakeTimer -= dt;
            if (breachFlash > 0) breachFlash -= dt;

            if (breaches >= MAX_BREACHES) {
                endIn = endIn === null ? 900 : endIn - dt;
                if (endIn <= 0) endGame(false);
                return;
            }

            if (busy) {
                busy.t -= dt;
                if (busy.t <= 0) finishBusy();
            }
            // a feature that broke is rolled back before you can do anything else
            if (!busy && rollbacks.length) {
                const fi = rollbacks.shift();
                busy = { kind: 'rollback', t: ROLLBACK_MS, T: ROLLBACK_MS, card: null, feature: fi };
            }

            nextCardIn -= dt;
            if (nextCardIn <= 0) {
                arrive();
                nextCardIn = Math.max(1900, 3100 - 1100 * progress()) + rand(-350, 350);
            }

            // the AI checks one update at a time, for the rules
            const ai = aiIndex();
            if (ai >= 0) {
                const c = queue[ai];
                c.aiT -= dt;
                if (c.aiT <= 0) {
                    c.aiT = 0;
                    c.checked = true;
                    aiChecked++;
                }
            }

            // held updates come back
            for (let k = held.length - 1; k >= 0; k--) {
                held[k].t -= dt;
                if (held[k].t <= 0) {
                    const back = held[k].card;
                    if (features[back.feature].rule && !back.checked) {
                        back.aiT = AI_CHECK_MS;
                        back.aiT0 = AI_CHECK_MS;
                    }
                    queue.push(back);
                    showFeedback('A held update is back: ' + held[k].card.name + '.', C_DARK);
                    held.splice(k, 1);
                }
            }

            if (banner) {
                banner.t -= dt;
                if (banner.t <= 0) {
                    banner = null;
                    showFeedback('Not written down. It may go around that rule again.', C_LIT, 2200);
                }
            }

            // a break you did not check shows up later
            for (let k = pendingBreaks.length - 1; k >= 0; k--) {
                const b = pendingBreaks[k];
                if (elapsed >= b.at) {
                    pendingBreaks.splice(k, 1);
                    broke++;
                    features[b.feature].brokenN++;
                    rollbacks.push(b.feature);
                    shakeTimer = 400;
                    showFeedback(FEATURES[b.feature] + ' broke: ' + b.name + ' ' + b.to + ' changed under it.', C_RED, 2600);
                }
            }

            // security fixes that wait keep the door open
            const waiting = securityWaiting();
            const heldSec = securityHeld();
            if (waiting + heldSec > 0) exposure += (3.2 * waiting + 2 * heldSec) * dt / 1000;
            else exposure = Math.max(0, exposure - 2 * dt / 1000);
            if (exposure >= 100) {
                breaches++;
                exposure = 35;
                shakeTimer = 500;
                breachFlash = 1500;
                let old = 'package';
                for (let i = 0; i < queue.length; i++) if (queue[i].security) { old = queue[i].name; break; }
                if (old === 'package' && held.length) for (let i = 0; i < held.length; i++) if (held[i].card.security) { old = held[i].card.name; break; }
                showFeedback('BREACH: an old ' + old + ' was used before it was updated.', C_RED, 2800);
            }

            if (breaches >= MAX_BREACHES) return;   // the third breach wins over the clock
            if (elapsed >= SESSION_MS) endGame(true);
        }

        function fitText(text, maxW, size, style) {
            let s = size;
            const pre = style ? style + ' ' : '';
            ctx.font = pre + s + 'px Arial';
            while (ctx.measureText(text).width > maxW && s > 6) {
                s -= 0.5;
                ctx.font = pre + s + 'px Arial';
            }
        }

        function clip(text, maxW) {
            if (ctx.measureText(text).width <= maxW) return text;
            let s = text;
            while (s.length > 1 && ctx.measureText(s + '...').width > maxW) s = s.slice(0, -1);
            return s + '...';
        }

        function wrapLines(text, maxW) {
            const words = String(text).split(' ');
            const lines = [];
            let line = '';
            for (let i = 0; i < words.length; i++) {
                const test = line ? line + ' ' + words[i] : words[i];
                if (line && ctx.measureText(test).width > maxW) {
                    lines.push(line);
                    line = words[i];
                } else {
                    line = test;
                }
            }
            if (line) lines.push(line);
            return lines;
        }

        // ---------------------------------------------------------------- drawing
        function drawBar(x, y, w, h, frac, col) {
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(x, y, w, h);
            ctx.fillStyle = col;
            ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
        }

        function drawTag(xRight, y, text, col) {
            if (!text) return xRight;
            ctx.font = 'bold 7px Arial';
            const w = ctx.measureText(text).width + 8;
            ctx.strokeStyle = col;
            ctx.lineWidth = 1;
            ctx.strokeRect(xRight - w + 0.5, y + 0.5, w - 1, 11);
            ctx.fillStyle = col;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, xRight - w / 2, y + 6);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            return xRight - w - 4;
        }

        function drawHeader() {
            const frac = progress();
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(8, 6, W - 16, 4);
            ctx.fillStyle = C_LIT;
            ctx.fillRect(8, 6, (W - 16) * frac, 4);

            const s = Math.ceil(Math.max(0, SESSION_MS - elapsed) / 1000);
            ctx.fillStyle = C_TEXT;
            ctx.font = 'bold 11px Arial';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText('Session: ' + Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60) + ' left', 8, 28);

            ctx.textAlign = 'right';
            ctx.fillStyle = merged >= 15 ? C_GOOD : merged >= 8 ? C_LIT : C_TEXT;
            ctx.fillText('Merged: ' + merged, W - 8, 28);
        }

        function drawExposure() {
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillStyle = '#888';
            ctx.font = 'bold 7.5px Arial';
            ctx.fillText('OPEN VULNERABILITIES', 9, EXPO_Y + 9);
            const bx = 112;
            const bw = W - 9 - bx;
            const frac = clamp(exposure / 100, 0, 1);
            drawBar(bx, EXPO_Y + 2, bw, 8, frac, frac > 0.75 ? C_RED : frac > 0.45 ? C_LIT : C_GOOD);
            if (breachFlash > 0) {
                ctx.strokeStyle = C_RED;
                ctx.lineWidth = 2;
                ctx.strokeRect(bx - 1, EXPO_Y + 1, bw + 2, 10);
            }
            const s = securityWaiting() + securityHeld();
            ctx.fillStyle = s ? C_RED : '#666';
            ctx.font = '7.5px Arial';
            ctx.fillText(s + ' security ' + (s === 1 ? 'fix' : 'fixes') + ' not merged', 9, EXPO_Y + 19);
        }

        function drawQueue() {
            const ready = readyIndex();
            const ai = aiIndex();
            if (!queue.length) {
                ctx.fillStyle = '#555';
                ctx.font = 'italic 10px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'alphabetic';
                ctx.fillText('Nothing waiting. The next update is on its way.', W / 2, QUEUE_Y + 66);
            }
            for (let k = 0; k < Math.min(QUEUE_N, queue.length); k++) {
                const c = queue[k];
                const y = QUEUE_Y + k * (CARD_H + CARD_GAP);
                const acting = k === ready;
                ctx.fillStyle = C_GRID_HEAD;
                ctx.fillRect(9, y, W - 18, CARD_H);
                if (c.security) {
                    ctx.fillStyle = 'rgba(230, 57, 70, 0.08)';
                    ctx.fillRect(9, y, W - 18, CARD_H);
                }
                ctx.strokeStyle = acting ? C_TEXT : c.aiT > 0 ? C_BLUE : C_GRID;
                ctx.lineWidth = acting ? 2 : 1;
                ctx.strokeRect(9.5, y + 0.5, W - 19, CARD_H - 1);

                ctx.textAlign = 'left';
                ctx.textBaseline = 'alphabetic';
                ctx.fillStyle = C_TEXT;
                ctx.font = 'bold 9px Arial';
                ctx.fillText(c.name, 15, y + 12);
                const nw = ctx.measureText(c.name).width;
                ctx.fillStyle = '#888';
                ctx.font = '8px Arial';
                ctx.fillText(c.from + ' to ' + c.to, 15 + nw + 6, y + 12);

                let tx = W - 15;
                tx = drawTag(tx, y + 3, c.security ? 'SECURITY' : null, C_RED);
                drawTag(tx, y + 3, c.major ? 'MAJOR' : null, C_LIT);

                ctx.fillStyle = '#777';
                ctx.font = 'bold 7.5px Arial';
                ctx.fillText(FEATURES[c.feature], 15, y + 25);

                let status;
                let col;
                let font = '8px Arial';
                let frac = -1;
                if (busy && busy.card === c) {
                    status = busy.kind === 'check' ? 'you are checking it...' : 'merging it with a fix...';
                    col = C_BLUE_TEXT;
                    frac = 1 - busy.t / busy.T;
                } else if (c.aiT > 0) {
                    status = k === ai ? 'the AI is checking it, for your rule...' : 'waiting for the AI, for your rule';
                    col = C_BLUE_TEXT;
                    if (k === ai) frac = 1 - c.aiT / c.aiT0;
                } else if (c.checked) {
                    status = c.breaks ? 'checked: breaks ' + FEATURES[c.feature] : 'checked: safe';
                    col = c.breaks ? C_RED : C_GOOD;
                } else {
                    status = 'AI: safe to update';
                    col = C_MURKY;
                    font = 'italic 8px Arial';
                }
                ctx.fillStyle = col;
                ctx.font = font;
                ctx.fillText(clip(status, W - 15 - 72), 72, y + 25);
                if (frac >= 0) drawBar(15, y + CARD_H - 4, W - 30, 2, frac, C_BLUE);
            }

            ctx.font = '7.5px Arial';
            ctx.textBaseline = 'alphabetic';
            if (queue.length > QUEUE_N) {
                ctx.textAlign = 'right';
                ctx.fillStyle = '#888';
                ctx.fillText('+' + (queue.length - QUEUE_N) + ' more waiting', W - 9, MORE_Y);
            }
            if (held.length) {
                const hs = securityHeld();
                ctx.textAlign = 'left';
                ctx.fillStyle = hs ? C_LIT : '#888';
                ctx.fillText('Held: ' + held.length + (hs ? ' (' + hs + ' security)' : '') + ', they come back', 9, MORE_Y);
            }
        }

        function drawBanner() {
            ctx.textBaseline = 'alphabetic';
            if (!banner) {
                ctx.textAlign = 'center';
                if (busy && busy.kind === 'rollback') {
                    ctx.fillStyle = C_RED;
                    ctx.font = 'bold 8.5px Arial';
                    ctx.fillText('Rolling back ' + FEATURES[busy.feature] + '...', W / 2, BANNER_Y + 13);
                    drawBar(60, BANNER_Y + 17, W - 120, 2, 1 - busy.t / busy.T, C_RED);
                    return;
                }
                ctx.fillStyle = '#555';
                ctx.font = 'italic 8.5px Arial';
                ctx.fillText('1 to 4, or tap a feature, adds or removes a rule for it.', W / 2, BANNER_Y + 15);
                return;
            }
            ctx.fillStyle = 'rgba(244, 162, 97, 0.14)';
            ctx.fillRect(9, BANNER_Y, W - 18, BANNER_H);
            ctx.strokeStyle = C_LIT;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(9, BANNER_Y, W - 18, BANNER_H);
            ctx.textAlign = 'left';
            ctx.fillStyle = C_LIT;
            ctx.font = 'bold 8px Arial';
            const l1 = banner.again ? 'In a new place, around your rule on ' + FEATURES[banner.feature] + ':' : 'The AI went around your rule on ' + FEATURES[banner.feature] + ':';
            ctx.fillText(clip(l1, W - 110), 15, BANNER_Y + 10);
            ctx.fillStyle = C_TEXT;
            ctx.font = 'italic 8px Arial';
            ctx.fillText(clip('"' + banner.line + '"', W - 110), 15, BANNER_Y + 20);
            // write it down
            const bx = W - 88;
            ctx.strokeStyle = C_GOOD;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(bx, BANNER_Y + 4, 74, 14);
            ctx.fillStyle = C_GOOD;
            ctx.font = 'bold 7.5px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('WRITE IT DOWN  F', bx + 37, BANNER_Y + 11);
            ctx.textBaseline = 'alphabetic';
            drawBar(bx, BANNER_Y + 20, 74, 2, banner.t / banner.T, C_LIT);
        }

        function drawFeatures() {
            for (let i = 0; i < features.length; i++) {
                const f = features[i];
                const x = 9 + i * 72;
                const w = 66;
                const broken = f.brokenN > 0;
                ctx.fillStyle = broken ? C_RED_FILL : C_GRID_HEAD;
                ctx.fillRect(x, FEAT_Y, w, FEAT_H);
                ctx.strokeStyle = broken ? C_RED : f.rule ? C_LIT : C_GRID;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(x + 0.5, FEAT_Y + 0.5, w - 1, FEAT_H - 1);
                ctx.textAlign = 'left';
                ctx.textBaseline = 'alphabetic';
                ctx.fillStyle = C_TEXT;
                ctx.font = 'bold 8px Arial';
                ctx.fillText(FEATURES[i], x + 6, FEAT_Y + 12);
                ctx.fillStyle = '#555';
                ctx.textAlign = 'right';
                ctx.fillText(String(i + 1), x + w - 6, FEAT_Y + 12);
                ctx.textAlign = 'left';
                ctx.font = '7.5px Arial';
                ctx.fillStyle = broken ? C_RED : C_MURKY;
                ctx.fillText(broken ? (busy && busy.kind === 'rollback' && busy.feature === i ? 'rolling back...' : 'BROKEN') : 'working', x + 6, FEAT_Y + 25);
                let rule;
                if (!f.rule) { rule = 'no rule'; ctx.fillStyle = '#555'; }
                else if (f.written) { rule = f.written > 1 ? 'rule, written ' + f.written + 'x' : 'rule, written'; ctx.fillStyle = C_GOOD; }
                else { rule = 'rule on'; ctx.fillStyle = C_LIT; }
                ctx.fillText(clip(rule, w - 10), x + 6, FEAT_Y + 38);
            }
        }

        function buttonDefs() {
            return [
                { key: 'C', label: 'CHECK', col: C_BLUE, text: C_BLUE_TEXT, x: 9, w: 90, act: check },
                { key: 'M', label: 'MERGE', col: C_GOOD, text: C_GOOD, x: 105, w: 90, act: merge },
                { key: 'H', label: 'HOLD', col: C_LIT, text: C_LIT, x: 201, w: 90, act: hold }
            ];
        }

        function drawButtons() {
            const defs = buttonDefs();
            const card = current();
            for (let i = 0; i < defs.length; i++) {
                const d = defs[i];
                let dim = !card || !!busy;
                if (i === 0 && card && card.checked) dim = true;
                if (busy && ((i === 0 && busy.kind === 'check') || (i === 1 && busy.kind === 'fix'))) {
                    ctx.fillStyle = i === 0 ? C_BLUE_FILL : C_GOOD_FILL;
                    ctx.fillRect(d.x, BTN_Y, d.w * clamp(1 - busy.t / busy.T, 0, 1), BTN_H);
                    dim = false;
                }
                ctx.globalAlpha = dim ? 0.35 : 1;
                ctx.strokeStyle = d.col;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(d.x, BTN_Y, d.w, BTN_H);
                ctx.fillStyle = d.text;
                ctx.font = 'bold 9.5px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(i === 1 && card && card.checked && card.breaks ? 'MERGE + FIX' : d.label, d.x + d.w / 2, BTN_Y + BTN_H / 2);
                ctx.fillStyle = '#666';
                ctx.font = '8px Arial';
                ctx.textBaseline = 'alphabetic';
                ctx.fillText(d.key, d.x + d.w / 2, BTN_Y + BTN_H + 11);
                ctx.globalAlpha = 1;
            }
        }

        function drawFooter() {
            ctx.textBaseline = 'alphabetic';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#aaa';
            const l1 = 'Merged: ' + merged + '   Checked: ' + checkedCount + '   Held: ' + heldCount + '   Broke: ' + broke;
            fitText(l1, W - 16, 9.5);
            ctx.fillText(l1, 8, FOOT_Y);
            const l2 = 'Rules on: ' + rulesOn() + '   Went around: ' + bypasses + '   Written down: ' + writtenCount + '   Came back: ' + repeats;
            fitText(l2, W - 16, 9.5);
            ctx.fillText(l2, 8, FOOT_Y + 14);
        }

        function drawFeedback() {
            if (feedbackTimer > 0 && feedbackText) {
                ctx.globalAlpha = Math.min(1, feedbackTimer / 360);
                ctx.fillStyle = feedbackColor;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'alphabetic';
                fitText(feedbackText, W - 12, 9.5, 'bold');
                ctx.fillText(feedbackText, W / 2, H - 6);
                ctx.globalAlpha = 1;
            }
        }

        function drawFrame(timestamp) {
            const dt = lastTick ? Math.min(60, timestamp - lastTick) : 16.67;
            lastTick = timestamp;

            if (!running) return;

            update(dt);
            if (!running) return;

            let sx = 0, sy = 0;
            if (shakeTimer > 0) {
                const mag = Math.min(3, shakeTimer / 100);
                sx = Math.sin(elapsed / 21) * mag;
                sy = Math.sin(elapsed / 15) * mag;
            }

            ctx.fillStyle = C_BG;
            ctx.fillRect(0, 0, W, H);

            ctx.save();
            ctx.translate(sx, sy);
            drawExposure();
            drawQueue();
            drawBanner();
            drawFeatures();
            drawButtons();
            ctx.restore();
            drawHeader();
            drawFooter();
            drawFeedback();

            updateDisplays();
            loopId = requestAnimationFrame(drawFrame);
        }

        function updateDisplays() {
            scoreEl.textContent = 'Merged: ' + merged;
            const b = Math.min(breaches, MAX_BREACHES);
            breachEl.textContent = 'Breaches: ' + b + '/' + MAX_BREACHES;
            breachEl.style.color = b >= 2 ? '#e63946' : b >= 1 ? '#f4a261' : '#e9c46a';
        }

        function startGame() {
            if (running) return;
            running = true;
            elapsed = 0;
            queue = [];
            held = [];
            features = [];
            for (let i = 0; i < FEATURES.length; i++) features.push({ rule: false, written: 0, bypassed: 0, used: [], brokenN: 0 });
            busy = null;
            banner = null;
            pendingBreaks = [];
            rollbacks = [];
            nextCardIn = 900;
            exposure = 0;
            breachFlash = 0;
            arrived = 0;
            securityArrived = 0;
            merged = 0;
            checkedCount = 0;
            aiChecked = 0;
            fixes = 0;
            heldCount = 0;
            broke = 0;
            breaches = 0;
            rulesAdded = 0;
            bypasses = 0;
            writtenCount = 0;
            repeats = 0;
            newPlace = 0;
            endIn = null;
            shakeTimer = 0;
            feedbackText = '';
            feedbackColor = '';
            feedbackTimer = 0;
            lastTick = 0;

            verdictEl.textContent = '';
            startBtn.textContent = 'In session...';
            startBtn.disabled = true;

            loopId = requestAnimationFrame(drawFrame);
        }

        // the four things: updated, nothing broke, no breach, no repeat
        function fourThings() {
            return [
                { label: 'UPDATED', ok: merged >= 15 },
                { label: 'NOTHING BROKE', ok: broke === 0 && pendingBreaks.length === 0 },
                { label: 'NO BREACH', ok: breaches === 0 },
                { label: 'NO REPEAT', ok: repeats === 0 }
            ];
        }

        function writeVerdict(won) {
            if (!won) {
                return { label: 'THREE BREACHES', msg: 'Three old vulnerabilities were used before their packages were updated. You merged ' + merged + ', held ' + heldCount + ', and had ' + plural(rulesOn(), 'rule') + ' on at the end.' };
            }
            const clean = breaches === 0 && broke === 0 && pendingBreaks.length === 0 && repeats === 0 && merged >= 15;
            if (clean && writtenCount >= 1) {
                return { label: 'WRITTEN DOWN', msg: 'Nothing broke and nothing was breached. The AI went around a rule ' + plural(bypasses, 'time') + ', and you wrote it down ' + plural(writtenCount, 'time') + '. ' + merged + ' merged.' };
            }
            if (clean && bypasses === 0) {
                return { label: 'NOTHING TO WRITE', msg: 'Nothing broke and nothing was breached, and the AI never went around a rule' + (rulesAdded ? '' : ', because there was none') + '. ' + merged + ' merged.' };
            }
            if (repeats >= 1) {
                return { label: 'THE SAME MISTAKE', msg: 'The AI went around a rule it had gone around before' + (repeats > 1 ? ', ' + plural(repeats, 'time') : '') + '. Nobody wrote it down, so nothing stopped it coming back.' };
            }
            if (broke >= 3) {
                return { label: 'FOUND OUT LATER', msg: broke + ' times a feature broke after an update the AI called safe. You found out later, each time, and rolled it back.' };
            }
            if (rulesOn() >= 3 && breaches >= 1) {
                return { label: 'RULES AFTER RULES', msg: 'You had ' + rulesOn() + ' rules on, and the queue waited behind the AI. The security fixes waited too.' };
            }
            if (checkedCount >= 12 && merged <= 10) {
                return { label: 'SEVEN HOURS', msg: 'You checked ' + checkedCount + ' updates and merged ' + merged + '. Careful, and slow: the queue kept growing behind you.' };
            }
            return { label: 'ALMOST', msg: merged + ' merged, ' + plural(broke, 'break') + ', ' + breaches + (breaches === 1 ? ' breach' : ' breaches') + (pendingBreaks.length ? ', ' + pendingBreaks.length + ' still on the way' : '') + '. Not there yet.' };
        }

        function endGame(won) {
            running = false;
            busy = null;
            if (loopId) cancelAnimationFrame(loopId);
            updateDisplays();

            const verdict = writeVerdict(won);
            const four = fourThings();

            ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
            ctx.fillRect(0, 0, W, H);

            ctx.fillStyle = C_TEXT;
            ctx.font = 'bold 20px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(won ? 'THE SESSION IS OVER' : 'THREE BREACHES', W / 2, 62);

            ctx.font = '15px Arial';
            ctx.fillText('Merged: ' + merged + ', broke: ' + broke + ', breaches: ' + Math.min(breaches, MAX_BREACHES), W / 2, 90);

            ctx.font = '11.5px Arial';
            ctx.fillStyle = '#aaa';
            const lines = [
                'Updates: ' + arrived + ', security fixes among them: ' + securityArrived,
                'Checked by you: ' + checkedCount + ', by the AI for a rule: ' + aiChecked,
                'Merged with a fix: ' + fixes + ', held: ' + heldCount + ', breaks still on the way: ' + pendingBreaks.length,
                'Rules added: ' + rulesAdded + ', the AI went around them: ' + plural(bypasses, 'time'),
                'Written down: ' + writtenCount + ', came back unwritten: ' + repeats + ', in a new place: ' + newPlace
            ];
            for (let i = 0; i < lines.length; i++) {
                fitText(lines[i], W - 16, 11.5);
                ctx.fillText(lines[i], W / 2, 116 + i * 17);
            }

            const bw = 64, bh = 24, gap = 6;
            const x0 = W / 2 - (4 * bw + 3 * gap) / 2;
            ctx.textBaseline = 'middle';
            for (let i = 0; i < four.length; i++) {
                const x = x0 + i * (bw + gap);
                const col = four[i].ok ? C_GOOD : C_RED;
                ctx.fillStyle = four[i].ok ? C_GOOD_FILL : C_RED_FILL;
                ctx.fillRect(x, 202, bw, bh);
                ctx.strokeStyle = col;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(x, 202, bw, bh);
                ctx.fillStyle = col;
                fitText(four[i].label, bw - 6, 8.5, 'bold');
                ctx.fillText(four[i].label, x + bw / 2, 214);
            }
            ctx.textBaseline = 'alphabetic';
            ctx.fillStyle = '#777';
            ctx.font = '8.5px Arial';
            ctx.fillText('updated, nothing broke, no breach, no repeat', W / 2, 240);

            const good = verdict.label === 'WRITTEN DOWN';
            const col = good ? C_GOOD : won ? C_LIT : C_RED;
            ctx.strokeStyle = col;
            ctx.lineWidth = 2;
            ctx.strokeRect(W / 2 - 70, 256, 140, 26);
            ctx.fillStyle = col;
            ctx.textBaseline = 'middle';
            fitText(verdict.label, 132, 11, 'bold');
            ctx.fillText(verdict.label, W / 2, 269);
            ctx.textBaseline = 'alphabetic';

            ctx.font = 'bold 11px Arial';
            const msgLines = wrapLines(verdict.msg, W - 28);
            for (let i = 0; i < msgLines.length; i++) {
                ctx.fillText(msgLines[i], W / 2, 306 + i * 16);
            }

            verdictEl.textContent = verdict.msg;
            startBtn.textContent = 'Another Session';
            startBtn.disabled = false;
        }

        function drawIdle() {
            ctx.fillStyle = C_BG;
            ctx.fillRect(0, 0, W, H);

            ctx.fillStyle = C_TEXT;
            ctx.font = 'bold 17px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText('Rules After Rules', W / 2, 52);

            ctx.fillStyle = '#aaa';
            const sub = 'Updates arrive. Some are security fixes. Some break things.';
            fitText(sub, W - 12, 11);
            ctx.fillText(sub, W / 2, 76);

            const legend = [
                { c: C_BLUE, l: 'CHECK', t: 'see if it breaks its feature first; it takes a moment' },
                { c: C_GOOD, l: 'MERGE', t: 'ship it; the AI says it is safe, and sometimes it is not' },
                { c: C_LIT, l: 'HOLD', t: 'put it aside; a held security fix keeps the door open' },
                { c: C_RED, l: 'A RULE, AND F', t: 'the AI checks first; when it goes around it, write it down' }
            ];
            ctx.textBaseline = 'middle';
            for (let i = 0; i < legend.length; i++) {
                const y = 112 + i * 32;
                const x = W / 2 - 136;
                ctx.fillStyle = legend[i].c;
                ctx.globalAlpha = 0.35;
                ctx.fillRect(x, y - 9, 18, 18);
                ctx.globalAlpha = 1;
                ctx.strokeStyle = legend[i].c;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(x, y - 9, 18, 18);

                ctx.fillStyle = C_TEXT;
                ctx.font = 'bold 9px Arial';
                ctx.textAlign = 'left';
                ctx.fillText(legend[i].l, x + 26, y - 4);
                ctx.fillStyle = '#bbb';
                fitText(legend[i].t, W - x - 40, 9.5);
                ctx.fillText(legend[i].t, x + 26, y + 7);
            }

            // a small update card, as you will see it
            const cy = 244;
            ctx.fillStyle = C_GRID_HEAD;
            ctx.fillRect(30, cy, W - 60, 30);
            ctx.fillStyle = 'rgba(230, 57, 70, 0.08)';
            ctx.fillRect(30, cy, W - 60, 30);
            ctx.strokeStyle = C_TEXT;
            ctx.lineWidth = 2;
            ctx.strokeRect(30.5, cy + 0.5, W - 61, 29);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillStyle = C_TEXT;
            ctx.font = 'bold 9px Arial';
            ctx.fillText('card-gateway', 36, cy + 12);
            ctx.fillStyle = '#888';
            ctx.font = '8px Arial';
            ctx.fillText('3.4.1 to 4.0.0', 104, cy + 12);
            let tx = W - 36;
            tx = drawTag(tx, cy + 3, 'SECURITY', C_RED);
            drawTag(tx, cy + 3, 'MAJOR', C_LIT);
            ctx.fillStyle = '#777';
            ctx.font = 'bold 7.5px Arial';
            ctx.fillText('PAYMENT', 36, cy + 24);
            ctx.fillStyle = C_MURKY;
            ctx.font = 'italic 8px Arial';
            ctx.fillText('AI: safe to update', 90, cy + 24);

            ctx.fillStyle = '#888';
            ctx.font = '10px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('C checks, M merges, H holds the first update in the line.', W / 2, H - 70);
            ctx.fillText('1 to 4 adds or removes a rule for that feature.', W / 2, H - 54);
            ctx.fillText('F writes it down when the AI goes around a rule.', W / 2, H - 38);
            ctx.fillText('Three breaches end the session.', W / 2, H - 22);
        }

        // ---------------------------------------------------------------- input
        function handleKey(e) {
            if (!running || breaches >= MAX_BREACHES) return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;   // leave the browser's own shortcuts alone
            const k = e.key;
            if (k.length === 1 && k >= '1' && k <= '4') { toggleRule(Number(k) - 1); e.preventDefault(); }
            else if (k === 'c' || k === 'C') { check(); e.preventDefault(); }
            else if (k === 'm' || k === 'M') { merge(); e.preventDefault(); }
            else if (k === 'h' || k === 'H') { hold(); e.preventDefault(); }
            else if (k === 'f' || k === 'F') { writeDown(); e.preventDefault(); }
        }

        function pointerAt(clientX, clientY) {
            if (breaches >= MAX_BREACHES) return;
            const rect = canvas.getBoundingClientRect();
            const x = (clientX - rect.left) * (W / rect.width);
            const y = (clientY - rect.top) * (H / rect.height);

            if (y >= BTN_Y - 4 && y <= BTN_Y + BTN_H + 14) {
                const defs = buttonDefs();
                for (let i = 0; i < defs.length; i++) {
                    if (x >= defs[i].x && x <= defs[i].x + defs[i].w) { defs[i].act(); return; }
                }
                return;
            }
            if (y >= FEAT_Y && y <= FEAT_Y + FEAT_H) {
                const i = Math.floor((x - 9) / 72);
                if (i >= 0 && i < features.length && x - 9 - i * 72 <= 66) toggleRule(i);
                return;
            }
            if (banner && y >= BANNER_Y && y <= BANNER_Y + BANNER_H) { writeDown(); return; }
        }

        function handleClick(e) {
            if (!running) return;
            pointerAt(e.clientX, e.clientY);
        }

        function handleTouch(e) {
            if (!running) return;
            if (!e.touches.length && !e.changedTouches.length) return;
            const t = e.touches.length ? e.touches[0] : e.changedTouches[0];
            pointerAt(t.clientX, t.clientY);
            e.preventDefault();
        }

        startBtn.addEventListener('click', startGame);
        document.addEventListener('keydown', handleKey);
        canvas.addEventListener('mousedown', handleClick);
        canvas.addEventListener('touchstart', handleTouch, { passive: false });

        drawIdle();
        updateDisplays();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initRules);
    } else {
        initRules();
    }
})();
