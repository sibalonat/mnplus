// turn-game.js - Where Did It Go
// A client's screen with six controls on six tiles, the kind a motorway
// operator keeps open all day, and under it the three shifts that have learnt
// it. Then the feedback starts. Each request arrives as a card with a timer:
// call this tab Fares, put the cameras where the reports are, merge two tabs
// into one, take one off. You can ship it at once - fast, and it spins the
// people who knew the old screen; ship it with a map - slower, and a small
// "was TOLLS" note stays on the tile for a while, so they spin less; hold it
// for the batch, where the request slowly goes stale; or release the batch,
// every held change at once with one map. Under the screen is their
// dizziness: it rises with every change, more when a tile that just changed
// changes again, it settles slowly when nothing moves, and the whole screen
// tilts a little further with every deploy. The one thing that brings it
// back faster is to turn the other way, slowly - tap the screen, and for two
// seconds nothing ships while the card keeps ticking. When the dizziness
// passes the top a shift stops using the screen; three gone end the session.
// At the end the game tells you which of the four you had: the product
// moved, they could map it, you turned the other way, somebody is still
// standing.
(function () {
    'use strict';

    let gameInitialized = false;
    let retryCount = 0;
    const MAX_RETRIES = 20;

    function initTurn() {
        const canvas = document.getElementById('turnCanvas');
        const ctx = canvas ? canvas.getContext('2d') : null;
        const startBtn = document.getElementById('startTurnGame');
        const scoreEl = document.getElementById('turnScore');
        const fallsEl = document.getElementById('turnFalls');
        const verdictEl = document.getElementById('turnVerdict');

        if (!canvas || !ctx || !startBtn || !scoreEl || !fallsEl || !verdictEl) {
            if (retryCount < MAX_RETRIES) {
                retryCount++;
                setTimeout(initTurn, 200);
            }
            return;
        }

        if (gameInitialized) return;
        gameInitialized = true;

        const W = 300;
        const H = 400;
        const CARD_X = 8;
        const CARD_Y = 36;
        const CARD_W = 284;
        const CARD_H = 68;
        const PANEL_CX = 150;                   // the client's screen turns about this point
        const PANEL_CY = 174;
        const TILE_X0 = 15;
        const TILE_Y0 = 129;
        const TILE_W = 86;
        const TILE_H = 42;
        const TILE_GAP = 6;
        const FRAME_X = 11;                     // the screen around the tiles, unrotated
        const FRAME_Y = 125;
        const FRAME_W = 278;
        const FRAME_H = 98;
        const DIZZY_X = 44;
        const DIZZY_Y = 246;
        const DIZZY_W = 126;
        const DIZZY_H = 10;
        const FIG_X = [212, 246, 280];          // where the three shifts stand
        const FIG_FEET = 255;
        const BTN_Y = 268;
        const BTN_W = 66;
        const BTN_H = 30;
        const BTN_GAP = 4;
        const BTN_X0 = 9;
        const TRAY_Y = 316;
        const CHIP_X0 = 48;
        const CHIP_W = 58;
        const CHIP_GAP = 4;
        const CHIP_H = 16;
        const FOOT_Y = 350;
        const DEG = Math.PI / 180;

        const SESSION_MS = 75000;
        const SHIP_MS = 600;                    // shipping at once
        const MAP_WORK_MS = 1900;               // drawing the map
        const HOLD_MS = 400;                    // putting the card in the batch
        const TURN_MS = 2200;                   // turning the other way, slowly
        const GAP_MS = 900;                     // between one card and the next
        const FIRST_CARD_MS = 1500;
        const MAP_MS = 12000;                   // how long a note stays on a tile
        const STALE_MS = 15000;                 // how long a held card stays fresh
        const Q_MS = 4000;                      // how long the ? stays on a changed tile
        const QUIET_MS = 1500;                  // before the dizziness settles on its own
        const REPEAT_MS = 20000;                // a tile changed this recently is a repeat
        const TURN_DROP = 30;                   // dizziness a turn takes away
        const FALL_AT = 100;
        const AFTER_FALL = 55;
        const MAX_FALLS = 3;
        const MAX_BATCH = 4;
        const MIN_TILES = 3;                    // never fewer controls than this
        const TILES_N = 6;
        const TILT_CAP_DEG = 5;
        const TREMBLE_DEG = 0.4;
        const TILT_RATE_DEG = 90;               // how fast the drawn tilt follows the dizziness
        const BASE_SPIN = { rename: 20, move: 26, merge: 32, remove: 30 };
        const REPEAT_FACTOR = 1.5;              // the thing they just learnt moved again
        const MAP_FACTOR = 0.55;
        const BATCH_EXTRA = 5;                  // per further card in one release

        const LABELS = ['LANES', 'TOLLS', 'CAMERAS', 'DUTY', 'INCIDENTS', 'REPORTS'];
        const POS = ['top left', 'top middle', 'top right', 'bottom left', 'bottom middle', 'bottom right'];
        const SHIFT_NAMES = ['DAY', 'NIGHT', 'WEEKEND'];
        const FALL_ORDER = ['WEEKEND', 'NIGHT', 'DAY'];
        const CHIP_KIND = { rename: 'ren', move: 'mv', merge: 'mrg', remove: 'rm' };

        // What the client asks. {a} and {b} are the labels the slots carry when
        // the card is dealt.
        const CARD_DEFS = [
            { id: 1, kind: 'rename', slots: [1], newLabel: 'FARES', text: 'Call the {a} tab Fares, like the invoices do.' },
            { id: 2, kind: 'rename', slots: [4], newLabel: 'EVENTS', text: 'Nobody here says {a}. Call them Events.' },
            { id: 3, kind: 'move', slots: [2, 5], newLabel: null, text: 'Put {a} where {b} is. The night shift looks at it first.' },
            { id: 4, kind: 'move', slots: [3, 0], newLabel: null, text: '{a} should be the first thing on the screen, not the fourth.' },
            { id: 5, kind: 'merge', slots: [0, 4], newLabel: 'TRAFFIC', text: '{a} and {b} are the same thing to us. One tab: Traffic.' },
            { id: 6, kind: 'merge', slots: [1, 5], newLabel: 'REVENUE', text: 'We read {a} and {b} together at month end. One tab: Revenue.' },
            { id: 7, kind: 'remove', slots: [2], newLabel: null, text: '{a} is on the wall of monitors already. Take the tab off.' },
            { id: 8, kind: 'remove', slots: [5], newLabel: null, text: 'Nobody opens {a} any more. Remove it.' },
            { id: 9, kind: 'rename', slots: [0], newLabel: 'CARRIAGEWAYS', text: 'The engineers call {a} the carriageways. Use their word.' },
            { id: 10, kind: 'rename', slots: [3], newLabel: 'ROSTER', text: 'HR calls {a} the roster. Can the screen say the same.' },
            { id: 11, kind: 'move', slots: [4, 1], newLabel: null, text: 'When something happens we look at {a} and {b} together. Put them side by side.' },
            { id: 12, kind: 'merge', slots: [3, 4], newLabel: 'OPERATIONS', text: 'Who was on duty when it happened: one tab for {a} and {b}, Operations.' },
            { id: 13, kind: 'remove', slots: [1], newLabel: null, text: '{a} moved to the new free-flow system. The tab can go.' },
            { id: 14, kind: 'rename', slots: [5], newLabel: 'EXPORTS', text: 'What {a} gives us is an export. Call the tab Exports.' }
        ];

        const C_BG = '#0a0a0a';
        const C_GRID = '#232323';
        const C_GRID_HEAD = '#151515';
        const C_LIT = '#f4a261';
        const C_LIT_FILL = 'rgba(244, 162, 97, 0.28)';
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
        const C_SCREEN = '#101010';

        let running = false;
        let loopId = null;
        let lastTick = 0;
        let elapsed = 0;

        let slots = [];
        let deck = [];
        let shifts = [];
        let card = null;                        // { def, text, t, T, taken }
        let busy = null;                        // { kind, t, T }
        let batch = [];                         // [{ def, heldT }]
        let nextCardIn = 0;
        let deckEmpty = false;                  // the client ran out of requests before the session ended

        let dizziness = 0;
        let maxDizzy = 0;
        let drawnTilt = 0;                      // radians; eases toward the dizziness
        let lastChangeAt = -Infinity;
        let lastOld = null;                     // the label the last change took away
        let askCycle = 0;

        let dealt = 0;
        let matured = 0;
        let atOnce = 0;
        let mapped = 0;
        let batched = 0;
        let lost = 0;
        let stale = 0;
        let missed = 0;
        let held = 0;
        let releases = 0;
        let heldAtEnd = 0;
        let falls = 0;
        let turns = 0;
        let changesSinceTurn = 0;

        let shakeTimer = 0;
        let feedbackText = '';
        let feedbackColor = '';
        let feedbackTimer = 0;

        function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
        function rand(a, b) { return a + Math.random() * (b - a); }
        function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
        function times(n) { return n + (n === 1 ? ' time' : ' times'); }
        function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

        function showFeedback(text, color, ms) {
            feedbackText = text;
            feedbackColor = color;
            feedbackTimer = ms || 1900;
        }

        function newSlot(i) {
            return { label: LABELS[i], prevLabel: null, note: null, noteT: 0, qT: 0, empty: false, changedAt: -Infinity };
        }

        function newCardDef(d) {
            return { id: d.id, kind: d.kind, slots: d.slots, newLabel: d.newLabel, text: d.text, used: false };
        }

        function nonEmpty() {
            let n = 0;
            for (let i = 0; i < TILES_N; i++) if (!slots[i].empty) n++;
            return n;
        }

        function anyNote() {
            for (let i = 0; i < TILES_N; i++) if (slots[i].note) return true;
            return false;
        }

        function standing() { return SHIFT_NAMES.length - falls; }

        function standingShifts() {
            const up = [];
            for (let i = 0; i < shifts.length; i++) if (!shifts[i].fallen) up.push(shifts[i].name);
            return up;
        }

        function isHeavy(def) { return def.kind === 'merge' || def.kind === 'remove'; }

        // a card is valid while its tiles are there, it has not been asked yet,
        // and it would not leave the screen with fewer than three controls
        function cardValid(def) {
            for (let i = 0; i < def.slots.length; i++) if (slots[def.slots[i]].empty) return false;
            if (def.kind === 'rename' && slots[def.slots[0]].label === def.newLabel) return false;
            if (isHeavy(def) && nonEmpty() - 1 < MIN_TILES) return false;
            return true;
        }

        function validCards() {
            const out = [];
            for (let i = 0; i < deck.length; i++) if (!deck[i].used && cardValid(deck[i])) out.push(deck[i]);
            return out;
        }

        function spawnCard() {
            const valid = validCards();
            if (!valid.length) { deckEmpty = true; endGame(true); return; }
            const progress = clamp(elapsed / SESSION_MS, 0, 1);
            // the first card is the small rename, the second the move; then the client decides
            const wantId = dealt === 0 ? 1 : dealt === 1 ? 3 : 0;
            let def = null;
            for (let i = 0; i < valid.length; i++) if (wantId && valid[i].id === wantId) def = valid[i];
            if (!def) {
                const heavy = Math.random() < 0.25 + 0.35 * progress;
                const pool = [];
                for (let i = 0; i < valid.length; i++) if (isHeavy(valid[i]) === heavy) pool.push(valid[i]);
                def = pick(pool.length ? pool : valid);
            }
            const a = slots[def.slots[0]].label;
            const b = def.slots.length > 1 ? slots[def.slots[1]].label : '';
            const T = Math.max(4500, (10000 - 4000 * progress) * rand(0.85, 1.15));
            def.used = true;
            dealt++;
            card = { def: def, text: def.text.replace('{a}', a).replace('{b}', b), t: T, T: T, taken: false };
        }

        // how much a change spins them: more for a bigger change, more again when
        // the tile they just learnt moves again with nothing written on it, less
        // with a map
        function spinFor(def, withMap) {
            let repeat = false;
            for (let i = 0; i < def.slots.length; i++) {
                const s = slots[def.slots[i]];
                if (elapsed - s.changedAt < REPEAT_MS && !s.note) repeat = true;
            }
            return Math.ceil(BASE_SPIN[def.kind] * (repeat ? REPEAT_FACTOR : 1) * (withMap ? MAP_FACTOR : 1));
        }

        function setNote(s, text) {
            s.note = text;
            s.noteT = text ? MAP_MS : 0;
        }

        function touched(s, withMap) {
            s.changedAt = elapsed;
            if (!withMap) s.qT = Q_MS;
        }

        // applies the change to the screen; returns the label that went away
        function applyCard(def, withMap) {
            const ia = def.slots[0];
            const A = slots[ia];
            const oldA = A.label;
            let gone = oldA;
            if (def.kind === 'rename') {
                A.prevLabel = oldA;
                A.label = def.newLabel;
                setNote(A, withMap ? 'was ' + oldA : null);
                touched(A, withMap);
            } else if (def.kind === 'move') {
                const ib = def.slots[1];
                const B = slots[ib];
                const oldB = B.label;
                A.prevLabel = oldA;
                B.prevLabel = oldB;
                A.label = oldB;
                B.label = oldA;
                // the notes travel with the labels
                const n = A.note, nt = A.noteT;
                A.note = B.note; A.noteT = B.noteT;
                B.note = n; B.noteT = nt;
                if (withMap) { setNote(A, 'was ' + POS[ib]); setNote(B, 'was ' + POS[ia]); }
                touched(A, withMap);
                touched(B, withMap);
            } else if (def.kind === 'merge') {
                const ib = def.slots[1];
                const B = slots[ib];
                const oldB = B.label;
                A.prevLabel = oldA;
                B.prevLabel = oldB;
                A.label = def.newLabel;
                B.label = null;
                B.empty = true;
                setNote(A, withMap ? 'was ' + oldA + ' + ' + oldB : null);
                setNote(B, null);
                touched(A, withMap);
                touched(B, withMap);
                gone = oldB;
            } else {
                A.prevLabel = oldA;
                A.label = null;
                A.empty = true;
                setNote(A, withMap ? 'removed: ' + oldA : null);
                touched(A, withMap);
            }
            lastChangeAt = elapsed;
            lastOld = gone;
            changesSinceTurn++;
            return gone;
        }

        function addDizzy(n) {
            dizziness = Math.min(FALL_AT, dizziness + n);
            if (dizziness > maxDizzy) maxDizzy = dizziness;
        }

        function nextLookingShift() {
            const up = standingShifts();
            if (!up.length) return SHIFT_NAMES[0];
            const name = up[askCycle % up.length];
            askCycle++;
            return name;
        }

        function stillBusy() {
            const k = busy.kind;
            showFeedback(k === 'ship' ? 'Still shipping...' : k === 'map' ? 'Still drawing the map...' : k === 'hold' ? 'Still holding...' : k === 'release' ? 'Still releasing...' : 'Still turning...', C_DARK);
        }

        function ship() {
            if (busy) { stillBusy(); return; }
            if (!card) { showFeedback('Nothing to ship. The client is writing.', C_DARK); return; }
            card.taken = true;
            busy = { kind: 'ship', t: SHIP_MS, T: SHIP_MS };
        }

        function shipWithMap() {
            if (busy) { stillBusy(); return; }
            if (!card) { showFeedback('Nothing to ship. The client is writing.', C_DARK); return; }
            card.taken = true;
            busy = { kind: 'map', t: MAP_WORK_MS, T: MAP_WORK_MS };
        }

        function hold() {
            if (busy) { stillBusy(); return; }
            if (!card) { showFeedback('Nothing to hold. The client is writing.', C_DARK); return; }
            if (batch.length >= MAX_BATCH) { showFeedback('The batch is full. Release it, or ship this one.', C_LIT); return; }
            card.taken = true;
            busy = { kind: 'hold', t: HOLD_MS, T: HOLD_MS };
        }

        function release() {
            if (busy) { stillBusy(); return; }
            if (!batch.length) { showFeedback('Nothing in the batch.', C_DARK); return; }
            const T = 2600 + 400 * batch.length;
            busy = { kind: 'release', t: T, T: T };
        }

        function turn() {
            if (busy) { stillBusy(); return; }
            if (changesSinceTurn < 1) { showFeedback('Nothing has moved since the last turn.', C_DARK); return; }
            busy = { kind: 'turn', t: TURN_MS, T: TURN_MS };
        }

        function finishBusy() {
            const kind = busy.kind;
            busy = null;
            if (kind === 'ship') finishShip();
            else if (kind === 'map') finishMap();
            else if (kind === 'hold') finishHold();
            else if (kind === 'release') finishRelease();
            else finishTurn();
        }

        function finishShip() {
            if (!card) return;
            const c = card;
            card = null;
            nextCardIn = GAP_MS;
            const spin = spinFor(c.def, false);
            const old = applyCard(c.def, false);
            addDizzy(spin);
            atOnce++;
            matured++;
            lost++;
            showFeedback('Where did it go \u2014 the ' + nextLookingShift() + ' shift is looking for ' + old + '.', C_LIT);
        }

        function finishMap() {
            if (!card) return;
            const c = card;
            card = null;
            nextCardIn = GAP_MS;
            const spin = spinFor(c.def, true);
            applyCard(c.def, true);
            addDizzy(spin);
            mapped++;
            matured++;
            showFeedback('Shipped with a map. The note stays a while.', C_GOOD);
        }

        function finishHold() {
            if (!card) return;
            const c = card;
            card = null;
            nextCardIn = GAP_MS;
            batch.push({ def: c.def, heldT: 0 });
            held++;
            showFeedback('Held. ' + plural(batch.length, 'card') + ' in the batch.', C_BLUE_TEXT);
        }

        function finishRelease() {
            const items = batch;
            batch = [];
            const k = items.length;
            let gone = 0;
            let applied = 0;
            let maxSpin = 0;
            for (let i = 0; i < k; i++) {
                const item = items[i];
                // stale, or its tile went away meanwhile: the client stopped asking
                if (item.heldT >= STALE_MS || !cardValid(item.def)) { gone++; stale++; continue; }
                const spin = spinFor(item.def, true);
                if (spin > maxSpin) maxSpin = spin;
                applyCard(item.def, true);
                applied++;
                batched++;
                matured++;
            }
            if (applied) addDizzy(maxSpin + BATCH_EXTRA * (applied - 1));
            releases++;
            // a request about a tile the batch just took away is moot
            if (card && !cardValid(card.def)) { card = null; nextCardIn = GAP_MS; }
            if (gone) showFeedback('Released ' + k + '. ' + gone + ' of them had gone stale; the client stopped asking.', C_LIT);
            else showFeedback('Released ' + k + '. One map for the whole batch.', C_BLUE_TEXT);
        }

        function finishTurn() {
            turns++;
            changesSinceTurn = 0;
            showFeedback('You turned the other way, slowly.', C_GOOD);
        }

        function missCard() {
            card = null;
            nextCardIn = GAP_MS;
            missed++;
            showFeedback('The client stopped waiting for this one.', C_LIT);
        }

        function fall() {
            falls++;
            const name = FALL_ORDER[Math.min(falls, FALL_ORDER.length) - 1];
            for (let i = 0; i < shifts.length; i++) if (shifts[i].name === name) shifts[i].fallen = true;
            dizziness = AFTER_FALL;
            shakeTimer = 400;
            let line;
            if (name === 'WEEKEND') line = 'The weekend shift: I would rather let the chat do it.';
            else if (name === 'NIGHT') line = 'The night shift: Where did ' + (lastOld || 'it') + ' go? It was here yesterday.';
            else line = 'The day shift: I had just learnt the old one.';
            showFeedback(line, C_RED, 2800);
        }

        function update(dt) {
            elapsed += dt;
            if (feedbackTimer > 0) feedbackTimer -= dt;
            if (shakeTimer > 0) shakeTimer -= dt;
            const turning = busy && busy.kind === 'turn';
            const releasing = busy && busy.kind === 'release';

            // the notes fade, unless you are turning the other way; the ? marks fade
            for (let i = 0; i < TILES_N; i++) {
                const s = slots[i];
                if (s.note) {
                    if (turning) s.noteT = MAP_MS;
                    else {
                        s.noteT -= dt;
                        if (s.noteT <= 0) { s.note = null; s.noteT = 0; }
                    }
                }
                if (s.qT > 0) s.qT -= dt;
            }

            // the batch goes stale while it waits, not while it ships
            if (!releasing) for (let i = 0; i < batch.length; i++) batch[i].heldT += dt;

            if (busy) {
                if (turning) dizziness = Math.max(0, dizziness - TURN_DROP * Math.min(dt, busy.t) / TURN_MS);
                busy.t -= dt;
                if (busy.t <= 0) finishBusy();
            }

            // it settles on its own, slowly; a live map is a small counter-turn
            if (!(busy && busy.kind === 'turn') && elapsed - lastChangeAt >= QUIET_MS && dizziness > 0) {
                dizziness = Math.max(0, dizziness - (anyNote() ? 5 : 2) * dt / 1000);
            }

            if (card) {
                if (!card.taken) {
                    card.t -= dt;
                    if (card.t <= 0) missCard();
                }
            } else {
                nextCardIn -= dt;
                if (nextCardIn <= 0) spawnCard();
            }
            if (!running) return;

            if (dizziness >= FALL_AT) fall();
            if (falls >= MAX_FALLS) {
                endGame(false);
                return;
            }
            if (elapsed >= SESSION_MS) {
                endGame(true);
                return;
            }

            // the drawn tilt follows the dizziness, and trembles near the top
            let target = (dizziness / 100) * TILT_CAP_DEG * DEG;
            if (dizziness >= 70) target += TREMBLE_DEG * DEG * Math.sin(elapsed / 20);
            const step = TILT_RATE_DEG * DEG * dt / 1000;
            if (Math.abs(target - drawnTilt) <= step) drawnTilt = target;
            else drawnTilt += target > drawnTilt ? step : -step;
        }

        function fitText(text, maxW, size, style) {
            const pre = style || '';
            let s = size;
            ctx.font = pre + s + 'px Arial';
            while (ctx.measureText(text).width > maxW && s > 6) {
                s -= 0.5;
                ctx.font = pre + s + 'px Arial';
            }
        }

        function wrapLines(text, maxW) {
            const words = text.split(' ');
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

        function drawHeader() {
            const frac = clamp(elapsed / SESSION_MS, 0, 1);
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

            const st = standing();
            ctx.textAlign = 'right';
            ctx.fillStyle = st === SHIFT_NAMES.length ? C_GOOD : st === 2 ? C_LIT : C_RED;
            ctx.fillText('Standing: ' + st + '/' + SHIFT_NAMES.length, W - 8, 28);
        }

        function drawCard() {
            ctx.fillStyle = C_GRID_HEAD;
            ctx.fillRect(CARD_X, CARD_Y, CARD_W, CARD_H);
            ctx.strokeStyle = card ? C_LIT : C_GRID;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(CARD_X, CARD_Y, CARD_W, CARD_H);
            ctx.textBaseline = 'alphabetic';

            if (!card) {
                ctx.fillStyle = '#555';
                ctx.font = 'italic 11px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('The client is writing...', W / 2, CARD_Y + CARD_H / 2 + 4);
                return;
            }
            ctx.textAlign = 'left';
            ctx.fillStyle = '#888';
            ctx.font = 'bold 8px Arial';
            ctx.fillText('THE CLIENT ASKS:', CARD_X + 8, 49);
            ctx.fillStyle = C_TEXT;
            ctx.font = '9.5px Arial';
            const lines = wrapLines(card.text, CARD_W - 16);
            for (let i = 0; i < Math.min(2, lines.length); i++) {
                ctx.fillText(lines[i], CARD_X + 8, 63 + i * 12);
            }

            // the timer - the client does not wait forever
            const frac = clamp(card.t / card.T, 0, 1);
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(CARD_X + 8, 94, CARD_W - 16, 4);
            ctx.fillStyle = frac < 0.3 ? C_RED : C_LIT;
            ctx.fillRect(CARD_X + 8, 94, (CARD_W - 16) * frac, 4);
            ctx.font = '8px Arial';
            ctx.textAlign = 'right';
            if (card.taken) {
                ctx.fillStyle = '#888';
                ctx.fillText('taken', CARD_X + CARD_W - 8, 90);
            } else {
                ctx.fillStyle = frac < 0.3 ? C_RED : '#888';
                ctx.fillText('the client waits ' + (Math.max(0, card.t) / 1000).toFixed(1) + ' s', CARD_X + CARD_W - 8, 90);
            }
        }

        function tileRect(i) {
            const col = i % 3;
            const row = Math.floor(i / 3);
            return { x: TILE_X0 + col * (TILE_W + TILE_GAP), y: TILE_Y0 + row * (TILE_H + TILE_GAP) };
        }

        // the client's screen: frame, tiles and notes, all turned together
        function drawPanel() {
            ctx.save();
            ctx.translate(PANEL_CX, PANEL_CY);
            ctx.rotate(-drawnTilt);
            ctx.translate(-PANEL_CX, -PANEL_CY);

            ctx.fillStyle = C_SCREEN;
            ctx.fillRect(FRAME_X, FRAME_Y, FRAME_W, FRAME_H);
            ctx.strokeStyle = C_GRID;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(FRAME_X, FRAME_Y, FRAME_W, FRAME_H);
            ctx.textBaseline = 'alphabetic';

            if (busy && busy.kind === 'turn') {
                ctx.fillStyle = C_GOOD;
                ctx.font = 'italic 8.5px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('turning the other way, slowly', PANEL_CX, 121);
            }

            for (let i = 0; i < TILES_N; i++) {
                const s = slots[i];
                const r = tileRect(i);
                if (s.empty) {
                    ctx.setLineDash([3, 3]);
                    ctx.strokeStyle = C_DARK;
                    ctx.lineWidth = 1;
                    ctx.strokeRect(r.x + 0.5, r.y + 0.5, TILE_W - 1, TILE_H - 1);
                    ctx.setLineDash([]);
                } else {
                    ctx.fillStyle = C_GRID_HEAD;
                    ctx.fillRect(r.x, r.y, TILE_W, TILE_H);
                    ctx.strokeStyle = C_GRID;
                    ctx.lineWidth = 1;
                    ctx.strokeRect(r.x + 0.5, r.y + 0.5, TILE_W - 1, TILE_H - 1);
                }
                if (elapsed - s.changedAt < 500) {
                    ctx.fillStyle = C_LIT_FILL;
                    ctx.fillRect(r.x, r.y, TILE_W, TILE_H);
                }

                if (s.empty) {
                    ctx.fillStyle = C_DARK;
                    ctx.font = 'bold 10px Arial';
                    ctx.textAlign = 'center';
                    ctx.fillText('\u2014', r.x + TILE_W / 2, r.y + 15);
                } else {
                    ctx.fillStyle = C_TEXT;
                    ctx.textAlign = 'left';
                    fitText(s.label, TILE_W - 18, 10, 'bold ');
                    ctx.fillText(s.label, r.x + 5, r.y + 15);
                }
                if (s.qT > 0) {
                    ctx.fillStyle = C_LIT;
                    ctx.font = 'bold 11px Arial';
                    ctx.textAlign = 'right';
                    ctx.fillText('?', r.x + TILE_W - 5, r.y + 13);
                }
                if (s.note) {
                    // a long note (CARRIAGEWAYS) stops at the tile edge instead of running into the next tile
                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(r.x, r.y, TILE_W, TILE_H);
                    ctx.clip();
                    ctx.fillStyle = C_BLUE_TEXT;
                    ctx.textAlign = 'left';
                    fitText(s.note, TILE_W - 8, 8);
                    ctx.fillText(s.note, r.x + 5, r.y + 29);
                    ctx.restore();
                    ctx.fillStyle = C_BLUE;
                    ctx.fillRect(r.x + 5, r.y + 33, (TILE_W - 10) * clamp(s.noteT / MAP_MS, 0, 1), 2);
                }
            }
            ctx.restore();
        }

        function drawShift(cx, shift) {
            const col = shift.fallen ? C_DARK : dizziness >= 60 ? C_LIT : C_GOOD;
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.5;
            ctx.lineCap = 'round';
            if (shift.fallen) {
                // lying where the screen left them
                ctx.beginPath();
                ctx.arc(cx - 9, 253, 3.5, 0, Math.PI * 2);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(cx - 5.5, 253);
                ctx.lineTo(cx + 4, 253);
                ctx.lineTo(cx + 9, 250);
                ctx.moveTo(cx + 4, 253);
                ctx.lineTo(cx + 9, 256);
                ctx.stroke();
                ctx.strokeStyle = C_RED;
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(cx - 11.5, 245);
                ctx.lineTo(cx - 6.5, 250);
                ctx.moveTo(cx - 6.5, 245);
                ctx.lineTo(cx - 11.5, 250);
                ctx.stroke();
            } else {
                // standing, and leaning with the screen
                ctx.save();
                ctx.translate(cx, FIG_FEET);
                ctx.rotate(-drawnTilt);
                ctx.translate(-cx, -FIG_FEET);
                ctx.beginPath();
                ctx.arc(cx, 244, 4, 0, Math.PI * 2);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(cx, 248);
                ctx.lineTo(cx, 251);
                ctx.lineTo(cx - 3, FIG_FEET);
                ctx.moveTo(cx, 251);
                ctx.lineTo(cx + 3, FIG_FEET);
                ctx.stroke();
                ctx.restore();
            }
            ctx.lineCap = 'butt';
            ctx.fillStyle = col;
            ctx.font = '7px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(shift.name, cx, 262);
        }

        function drawDizzy() {
            ctx.textBaseline = 'alphabetic';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#888';
            ctx.font = 'bold 8px Arial';
            ctx.fillText('DIZZY', 9, 253);

            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(DIZZY_X, DIZZY_Y, DIZZY_W, DIZZY_H);
            ctx.fillStyle = dizziness >= 80 ? C_RED : dizziness >= 55 ? C_LIT : C_GOOD;
            ctx.fillRect(DIZZY_X, DIZZY_Y, DIZZY_W * clamp(dizziness / 100, 0, 1), DIZZY_H);
            ctx.strokeStyle = C_GRID;
            ctx.lineWidth = 1;
            ctx.strokeRect(DIZZY_X + 0.5, DIZZY_Y + 0.5, DIZZY_W - 1, DIZZY_H - 1);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.fillRect(DIZZY_X + DIZZY_W * 0.55, DIZZY_Y - 2, 1, DIZZY_H + 4);
            ctx.fillRect(DIZZY_X + DIZZY_W * 0.8, DIZZY_Y - 2, 1, DIZZY_H + 4);
            ctx.fillStyle = C_TEXT;
            ctx.font = 'bold 9px Arial';
            ctx.fillText(String(Math.round(dizziness)), 176, 254);

            for (let i = 0; i < shifts.length; i++) drawShift(FIG_X[i], shifts[i]);
        }

        function buttonDefs() {
            return [
                { key: 'S', label: 'SHIP', col: C_LIT, act: ship },
                { key: 'M', label: '+ MAP', col: C_GOOD, act: shipWithMap },
                { key: 'H', label: 'HOLD', col: C_BLUE, act: hold },
                { key: 'R', label: 'RELEASE' + (batch.length ? ' ' + batch.length : ''), col: C_BLUE, act: release }
            ];
        }

        function busyButton() {
            if (!busy) return -1;
            return busy.kind === 'ship' ? 0 : busy.kind === 'map' ? 1 : busy.kind === 'hold' ? 2 : busy.kind === 'release' ? 3 : -1;
        }

        function drawButtons() {
            const defs = buttonDefs();
            const activeIdx = busyButton();
            ctx.textBaseline = 'middle';
            for (let i = 0; i < defs.length; i++) {
                const x = BTN_X0 + i * (BTN_W + BTN_GAP);
                const d = defs[i];
                const active = i === activeIdx;
                const dim = (busy && !active) || (i === 3 && !batch.length);
                if (active) {
                    ctx.fillStyle = i === 0 ? C_LIT_FILL : i === 1 ? C_GOOD_FILL : C_BLUE_FILL;
                    ctx.fillRect(x, BTN_Y, BTN_W * clamp(1 - busy.t / busy.T, 0, 1), BTN_H);
                }
                ctx.globalAlpha = dim ? 0.35 : 1;
                ctx.strokeStyle = d.col;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(x, BTN_Y, BTN_W, BTN_H);
                ctx.fillStyle = d.col === C_BLUE ? C_BLUE_TEXT : d.col;
                ctx.font = 'bold 8.5px Arial';
                ctx.textAlign = 'center';
                ctx.fillText(d.label, x + BTN_W / 2, BTN_Y + BTN_H / 2);
                ctx.fillStyle = '#666';
                ctx.font = '8px Arial';
                ctx.textBaseline = 'alphabetic';
                ctx.fillText(d.key, x + BTN_W / 2, BTN_Y + BTN_H + 11);
                ctx.textBaseline = 'middle';
                ctx.globalAlpha = 1;
            }
            ctx.textBaseline = 'alphabetic';
        }

        function chipLabel(def) {
            return CHIP_KIND[def.kind] + ' ' + (slots[def.slots[0]].label || '');
        }

        function drawBatch() {
            ctx.textBaseline = 'alphabetic';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#888';
            ctx.font = 'bold 8px Arial';
            ctx.fillText('BATCH', 9, 326);
            for (let i = 0; i < batch.length; i++) {
                const item = batch[i];
                const x = CHIP_X0 + i * (CHIP_W + CHIP_GAP);
                const isStale = item.heldT >= STALE_MS || !cardValid(item.def);
                ctx.fillStyle = isStale ? 'rgba(108, 122, 134, 0.2)' : C_BLUE_FILL;
                ctx.fillRect(x, TRAY_Y, CHIP_W, CHIP_H);
                ctx.strokeStyle = isStale ? C_DARK : C_BLUE;
                ctx.lineWidth = 1;
                ctx.strokeRect(x + 0.5, TRAY_Y + 0.5, CHIP_W - 1, CHIP_H - 1);
                const label = isStale ? 'stale' : chipLabel(item.def);
                fitText(label, CHIP_W - 6, 7.5);
                ctx.save();
                ctx.beginPath();
                ctx.rect(x, TRAY_Y, CHIP_W, CHIP_H);
                ctx.clip();
                ctx.fillStyle = isStale ? C_DARK : C_BLUE_TEXT;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(label, x + CHIP_W / 2, TRAY_Y + CHIP_H / 2);
                ctx.restore();
                ctx.textBaseline = 'alphabetic';
                if (!isStale) {
                    ctx.fillStyle = C_BLUE;
                    ctx.fillRect(x, TRAY_Y + CHIP_H + 1, CHIP_W * clamp(1 - item.heldT / STALE_MS, 0, 1), 2);
                }
            }
        }

        function drawFooter() {
            ctx.textBaseline = 'alphabetic';
            ctx.textAlign = 'left';
            ctx.font = '9.5px Arial';
            ctx.fillStyle = '#aaa';
            ctx.fillText('Matured: ' + matured + '   At once: ' + atOnce + '   Mapped: ' + mapped + '   Batched: ' + batched, 8, FOOT_Y);
            ctx.fillText('Where did it go: ' + lost + '   Stale: ' + stale + '   Missed: ' + missed + '   Turned: ' + turns, 8, FOOT_Y + 16);
            ctx.font = '8.5px Arial';
            if (busy) {
                const k = busy.kind;
                ctx.fillStyle = k === 'ship' ? C_LIT : k === 'map' || k === 'turn' ? C_GOOD : C_BLUE_TEXT;
                ctx.fillText(k === 'ship' ? 'Shipping...' : k === 'map' ? 'Drawing the map... the card is taken.' : k === 'hold' ? 'Holding...' : k === 'release' ? 'Releasing the batch...' : 'Turning the other way, slowly... the card keeps ticking.', 8, FOOT_Y + 31);
            } else {
                ctx.fillStyle = '#555';
                ctx.fillText('T, or tap the screen, to turn the other way, slowly.', 8, FOOT_Y + 31);
            }
        }

        function drawFeedback() {
            if (feedbackTimer > 0 && feedbackText) {
                ctx.globalAlpha = Math.min(1, feedbackTimer / 360);
                ctx.fillStyle = feedbackColor;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'alphabetic';
                fitText(feedbackText, W - 12, 9.5, 'bold ');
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
            drawCard();
            drawPanel();
            drawDizzy();
            drawButtons();
            drawBatch();
            ctx.restore();
            drawHeader();
            drawFooter();
            drawFeedback();

            updateDisplays();
            loopId = requestAnimationFrame(drawFrame);
        }

        function updateDisplays() {
            scoreEl.textContent = 'Matured: ' + matured;
            fallsEl.textContent = 'Fallen: ' + falls + '/' + MAX_FALLS;
            fallsEl.style.color = falls >= 2 ? '#e63946' : falls >= 1 ? '#f4a261' : '#e9c46a';
        }

        function startGame() {
            if (running) return;
            running = true;
            elapsed = 0;
            slots = [];
            for (let i = 0; i < TILES_N; i++) slots.push(newSlot(i));
            deck = [];
            for (let i = 0; i < CARD_DEFS.length; i++) deck.push(newCardDef(CARD_DEFS[i]));
            shifts = [];
            for (let i = 0; i < SHIFT_NAMES.length; i++) shifts.push({ name: SHIFT_NAMES[i], fallen: false });
            card = null;
            busy = null;
            batch = [];
            nextCardIn = FIRST_CARD_MS;
            deckEmpty = false;
            dizziness = 0;
            maxDizzy = 0;
            drawnTilt = 0;
            lastChangeAt = -Infinity;
            lastOld = null;
            askCycle = 0;
            dealt = 0;
            matured = 0;
            atOnce = 0;
            mapped = 0;
            batched = 0;
            lost = 0;
            stale = 0;
            missed = 0;
            held = 0;
            releases = 0;
            heldAtEnd = 0;
            falls = 0;
            turns = 0;
            changesSinceTurn = 0;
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

        function shippedTotal() { return atOnce + mapped + batched; }

        function mappedShare() {
            const n = shippedTotal();
            return n ? (mapped + batched) / n : 0;
        }

        // which of the four you had
        function fourThings() {
            return [
                { label: 'MOVED', ok: matured >= 6 },
                { label: 'MAPPED', ok: shippedTotal() >= 4 && mappedShare() >= 0.6 },
                { label: 'TURNED', ok: turns >= 1 || maxDizzy < 70 },
                { label: 'STANDING', ok: falls === 0 }
            ];
        }

        function writeVerdict(won) {
            if (!won) {
                return { label: 'THREE GONE', msg: 'Three shifts stopped using the screen. The product matured ' + times(matured) + ', and nobody was left to see it.' };
            }
            if (falls === 0 && matured >= 6 && mappedShare() >= 0.6) {
                return { label: 'THE OTHER WAY', msg: 'Nobody fell and the product matured ' + times(matured) + '. Every change came with where it went.' };
            }
            if (falls === 0 && matured <= 4 && stale + heldAtEnd >= 3) {
                return { label: 'SIX MONTHS', msg: 'Nobody had to fall, and nobody got what they asked for in time. ' + plural(stale, 'request') + ' went stale in the batch, ' + heldAtEnd + (heldAtEnd === 1 ? ' was' : ' were') + ' still in it.' };
            }
            if (falls >= 2) {
                return { label: 'SPUN THEM', msg: 'You shipped fast. The product matured ' + times(matured) + ', ' + plural(falls, 'shift') + ' fell, and ' + times(lost) + ' somebody asked where it went.' };
            }
            if (falls >= 1 && turns === 0) {
                return { label: 'NEVER TURNED', msg: 'Somebody fell, and you never turned the other way. The dizziness settles on its own, slowly, and you did not wait for it.' };
            }
            if (shippedTotal() >= 4 && atOnce >= 0.6 * shippedTotal()) {
                return { label: 'ON THE FLY', msg: 'You changed the screen on the fly ' + times(atOnce) + '. ' + (turns ? 'It held, more or less, because you turned the other way ' + times(turns) + '.' : 'It held, more or less, and you never turned the other way.') };
            }
            if (matured <= 3) {
                return { label: 'NOTHING MOVED', msg: 'You kept them steady by shipping almost nothing. It is not a contingency plan if nothing changes.' };
            }
            return { label: 'ALMOST', msg: 'Matured ' + matured + ', fell ' + falls + ', stale ' + stale + '. Close, and still their screen.' };
        }

        function endGame(won) {
            running = false;
            card = null;
            busy = null;
            heldAtEnd = batch.length;
            if (loopId) cancelAnimationFrame(loopId);
            updateDisplays();

            const verdict = writeVerdict(won);
            const four = fourThings();

            ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
            ctx.fillRect(0, 0, W, H);

            const title = won ? (deckEmpty ? 'NOTHING LEFT TO CHANGE' : 'THE SESSION IS OVER') : 'THREE GONE';
            ctx.fillStyle = C_TEXT;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'alphabetic';
            fitText(title, W - 16, 20, 'bold ');
            ctx.fillText(title, W / 2, 62);

            ctx.font = '15px Arial';
            ctx.fillText('Matured: ' + matured + ' of ' + dealt + ' asked', W / 2, 90);

            ctx.fillStyle = '#aaa';
            const stats = [
                'At once: ' + atOnce + '   With a map: ' + mapped + '   In a batch: ' + batched,
                'Where did it go: ' + times(lost),
                'Stale: ' + stale + '   Missed: ' + missed + '   Still held: ' + heldAtEnd,
                'Turned the other way: ' + times(turns) + '   Highest dizziness: ' + Math.round(maxDizzy)
            ];
            for (let i = 0; i < stats.length; i++) {
                fitText(stats[i], W - 16, 11.5);
                ctx.fillText(stats[i], W / 2, 116 + i * 17);
            }

            // the four things, each a box
            const bw = 64, bh = 24, gap = 6;
            const x0 = W / 2 - (4 * bw + 3 * gap) / 2;
            ctx.textBaseline = 'middle';
            ctx.font = 'bold 8.5px Arial';
            for (let i = 0; i < four.length; i++) {
                const x = x0 + i * (bw + gap);
                const col = four[i].ok ? C_GOOD : C_RED;
                ctx.fillStyle = four[i].ok ? C_GOOD_FILL : C_RED_FILL;
                ctx.fillRect(x, 202, bw, bh);
                ctx.strokeStyle = col;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(x, 202, bw, bh);
                ctx.fillStyle = col;
                ctx.fillText(four[i].label, x + bw / 2, 214);
            }
            ctx.textBaseline = 'alphabetic';
            ctx.fillStyle = '#777';
            ctx.font = '8.5px Arial';
            ctx.fillText('moved, mapped, turned the other way, nobody fell', W / 2, 240);

            // the card the game fills in for you
            const good = verdict.label === 'THE OTHER WAY';
            const col = good ? C_GOOD : won ? C_LIT : C_RED;
            ctx.strokeStyle = col;
            ctx.lineWidth = 2;
            ctx.strokeRect(W / 2 - 70, 256, 140, 26);
            ctx.fillStyle = col;
            ctx.font = 'bold 11px Arial';
            ctx.textBaseline = 'middle';
            ctx.fillText(verdict.label, W / 2, 269);
            ctx.textBaseline = 'alphabetic';

            ctx.font = 'bold 11px Arial';
            const lines = wrapLines(verdict.msg, W - 28);
            for (let i = 0; i < lines.length; i++) {
                ctx.fillText(lines[i], W / 2, 306 + i * 16);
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
            ctx.fillText('Where Did It Go', W / 2, 52);

            ctx.fillStyle = '#aaa';
            fitText('Six controls they have learnt. Then the client\'s feedback.', W - 12, 11);
            ctx.fillText('Six controls they have learnt. Then the client\'s feedback.', W / 2, 76);

            const legend = [
                { c: C_LIT, l: 'A CARD', t: 'a request from the client; it runs out on its own' },
                { c: C_GOOD, l: '+ MAP', t: 'a was-X note on the tile: slower, and they spin less' },
                { c: C_BLUE, l: 'THE BATCH', t: 'hold, then release all at once with one map' },
                { c: C_RED, l: 'TURN', t: 'tap the screen: two seconds where nothing ships' }
            ];
            ctx.textBaseline = 'middle';
            for (let i = 0; i < legend.length; i++) {
                const y = 112 + i * 32;
                const x = W / 2 - 132;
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
                ctx.font = '9.5px Arial';
                ctx.fillText(legend[i].t, x + 26, y + 7);
            }

            // a small screen, already a little tilted, and the meter under it
            const mx = W / 2, my = 252;
            ctx.save();
            ctx.translate(mx, my);
            ctx.rotate(-TILT_CAP_DEG * DEG);
            ctx.translate(-mx, -my);
            ctx.fillStyle = C_SCREEN;
            ctx.fillRect(mx - 61, my - 17, 122, 34);
            ctx.strokeStyle = C_GRID;
            ctx.lineWidth = 1;
            ctx.strokeRect(mx - 60.5, my - 16.5, 121, 33);
            for (let i = 0; i < TILES_N; i++) {
                const x = mx - 57 + (i % 3) * 39;
                const y = my - 13 + Math.floor(i / 3) * 15;
                if (i === 5) {
                    ctx.setLineDash([2, 2]);
                    ctx.strokeStyle = C_DARK;
                    ctx.strokeRect(x + 0.5, y + 0.5, 36, 12);
                    ctx.setLineDash([]);
                    continue;
                }
                ctx.fillStyle = C_GRID_HEAD;
                ctx.fillRect(x, y, 36, 12);
                ctx.strokeStyle = C_GRID;
                ctx.strokeRect(x + 0.5, y + 0.5, 36, 12);
                ctx.fillStyle = '#777';
                ctx.fillRect(x + 4, y + 3, 18, 2);
                if (i === 1) { ctx.fillStyle = C_BLUE_TEXT; ctx.fillRect(x + 4, y + 8, 12, 2); }
                if (i === 4) { ctx.fillStyle = C_LIT; ctx.fillRect(x + 30, y + 3, 3, 3); }
            }
            ctx.restore();
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(mx - 30, 280, 60, 4);
            ctx.fillStyle = C_LIT;
            ctx.fillRect(mx - 30, 280, 39, 4);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.fillRect(mx - 30 + 33, 278, 1, 8);
            ctx.fillRect(mx - 30 + 48, 278, 1, 8);

            ctx.fillStyle = '#888';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'alphabetic';
            const hints = [
                'S ships, M ships with a map, H holds, R releases the batch.',
                'T, or tap the screen, to turn the other way, slowly.',
                'A card nobody answers goes back to the client.',
                'Three shifts gone end the session.'
            ];
            for (let i = 0; i < hints.length; i++) {
                fitText(hints[i], W - 12, 10);
                ctx.fillText(hints[i], W / 2, H - 70 + i * 16);
            }
        }

        function handleKey(e) {
            if (!running) return;
            const k = e.key;
            if (k === 's' || k === 'S' || k === 'ArrowLeft') { ship(); e.preventDefault(); }
            else if (k === 'm' || k === 'M' || k === 'ArrowRight' || k === 'Enter') { shipWithMap(); e.preventDefault(); }
            else if (k === 'h' || k === 'H' || k === 'ArrowDown') { hold(); e.preventDefault(); }
            else if (k === 'r' || k === 'R') { release(); e.preventDefault(); }
            else if (k === 't' || k === 'T' || k === 'ArrowUp') { turn(); e.preventDefault(); }
        }

        // hit areas are the unrotated frame bounds: the screen turns, the hand does not
        function pointerAt(clientX, clientY) {
            const rect = canvas.getBoundingClientRect();
            const x = (clientX - rect.left) * (W / rect.width);
            const y = (clientY - rect.top) * (H / rect.height);

            if (y >= BTN_Y - 4 && y <= BTN_Y + BTN_H + 14) {
                const i = Math.floor((x - BTN_X0) / (BTN_W + BTN_GAP));
                if (i >= 0 && i < 4) buttonDefs()[i].act();
                return;
            }
            if (y >= TRAY_Y - 2 && y <= TRAY_Y + CHIP_H + 4 && x >= CHIP_X0 - 4) { release(); return; }
            if (x >= FRAME_X && x <= FRAME_X + FRAME_W && y >= FRAME_Y && y <= FRAME_Y + FRAME_H) { turn(); return; }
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
        document.addEventListener('DOMContentLoaded', initTurn);
    } else {
        initTurn();
    }
})();
