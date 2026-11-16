// gate-game.js - How Was It Tested
// A parking space seen from above: the street at the top, your car inside at
// the bottom, a sliding gate between them with a beam across the opening, and
// a remote with one button. You tap to open, the car drives out on its own
// once the gap is wide enough, you tap to close - and if you drive off before
// it is closed, the door is left half open. The gate has three rules: what a
// tap does while it is moving, what the beam does when someone is in it, and
// what happens after it opens. You start with what Marin assumed. Then the
// updates from the vendor arrive, and each one accepts itself after a few
// seconds unless you refuse it, because you accept most of them. People turn
// up in the gateway: a neighbour who waits and thinks you have seen him, a kid
// on a bike who is under a metre, a van. You can ask how it works - the three
// rules as they are now - but while you read, you cannot tap. A gate that
// closes on someone is a hit; three hits end the session. At the end the game
// tells you how many times the gate surprised you, and how many updates you
// accepted without knowing what they changed.
(function () {
    'use strict';

    let gameInitialized = false;
    let retryCount = 0;
    const MAX_RETRIES = 20;

    function initGate() {
        const canvas = document.getElementById('gateCanvas');
        const ctx = canvas ? canvas.getContext('2d') : null;
        const startBtn = document.getElementById('startGateGame');
        const scoreEl = document.getElementById('gateScore');
        const hitsEl = document.getElementById('gateHits');
        const verdictEl = document.getElementById('gateVerdict');

        if (!canvas || !ctx || !startBtn || !scoreEl || !hitsEl || !verdictEl) {
            if (retryCount < MAX_RETRIES) {
                retryCount++;
                setTimeout(initGate, 200);
            }
            return;
        }

        if (gameInitialized) return;
        gameInitialized = true;

        const W = 300;
        const H = 400;

        // layout, top to bottom
        const BANNER_Y = 36;
        const BANNER_H = 44;                    // the vendor's update, two lines of it
        const SCENE_Y = 86;
        const SCENE_H = 176;                    // the parking space, from above
        const GATE_Y = SCENE_Y + 70;            // the gate line: street above, your space below
        const GATE_H = 8;
        const OPEN_X0 = 44;                     // the opening in the wall
        const OPEN_X1 = 256;
        const LANE_CAR = 150;                   // where things pass, left to right
        const LANE_WALK = 220;                  // the gap opens from the right; people slip through there
        const LANE_VAN = 204;
        const MANUAL_Y = 268;
        const MANUAL_H = 40;                    // the three rules, as far as you know
        const BTN_Y = 314;
        const BTN_H = 30;
        const FOOT_Y = 366;

        const SESSION_MS = 75000;
        const GATE_MS = 3000;                   // full travel of the gate
        const ASK_MS = 1200;                    // reading the test steps: taps do not work
        const SHOW_MS = 4500;                   // the manual stays lit after you asked
        const AUTO_CLOSE_MS = 8000;             // the rule "closes by itself"
        const GIVE_UP_MS = 7000;                // the neighbour who thought you had seen him
        const MAX_HITS = 3;
        const CAR_SPEED = 62;                   // px per second
        const WALK_SPEED = 42;
        const BIKE_SPEED = 75;
        const VAN_SPEED = 55;
        const CAR_GO = 0.72;                    // how open the gate must be for the car
        const BAND_PAD = 4;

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
        const C_STREET = '#15181c';
        const C_SPACE = '#0f1310';
        const C_GATE = '#b8743a';

        // what each rule can be, and how the manual says it
        const RULE_TEXT = {
            moving: { STOP: 'a tap while it moves stops it', REVERSE: 'a tap while it moves reverses it', IGNORE: 'a tap while it moves is ignored' },
            beam: { STOP: 'someone in the beam stops it', REVERSE: 'someone in the beam reopens it', SMALL: 'the beam ignores anything under a metre' },
            after: { STAYS: 'after it opens, it stays until a tap', AUTO: 'after it opens, it closes itself in 8 s' }
        };
        const UPDATE_TEXT = {
            moving: { STOP: 'A tap while the gate is moving stops it again.', REVERSE: 'A tap while the gate is moving now reverses it.', IGNORE: 'A tap while the gate is moving is now ignored until it stops.' },
            beam: { STOP: 'The beam now stops the gate for anyone in it.', REVERSE: 'Someone in the beam now reopens the gate fully.', SMALL: 'The beam now ignores anything under a metre. Fewer false stops.' },
            after: { STAYS: 'The gate now stays open until you tap again.', AUTO: 'The gate now closes by itself eight seconds after it opens.' }
        };
        const RULE_LABEL = { moving: 'tap while moving', beam: 'someone in the beam', after: 'after it opens' };
        const LEARNT = { moving: ' (learnt by tapping)', beam: ' (learnt in the beam)', after: ' (learnt watching it)' };

        let running = false;
        let loopId = null;
        let lastTick = 0;
        let elapsed = 0;

        let rules = null;                       // { moving, beam, after }
        let known = null;                       // { moving, beam, after } -> 'assumed' | 'asked' | 'read' | 'surprise' | false
        let gate = null;                        // { g, dir, lastDir, openFor, beamStopped }
        let car = null;                         // { phase, y, awayT }
        let visitor = null;                     // { kind, x, y, w, h, tall, dir, waiting, waitT, done }
        let banner = null;                      // { rule, value, text, t, T, no }
        let busy = null;                        // { kind: 'ask', t, T }
        let showManualT = 0;
        let nextVisitorIn = 0;
        let nextUpdateIn = 0;
        let updateNo = 0;

        let passes = 0;
        let hits = 0;
        let halfOpen = 0;
        let gaveUp = 0;
        let accepted = 0;
        let acceptedUnread = 0;
        let refused = 0;
        let asked = 0;
        let firings = 0;
        let surprises = 0;
        let taps = 0;
        let endIn = null;                       // the third hit shows itself before the lights go out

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

        function progress() { return clamp(elapsed / SESSION_MS, 0, 1); }

        // the gate, as a rectangle: closed covers the whole opening, open slides left behind the wall
        function gateEdge() { return OPEN_X0 + (OPEN_X1 - OPEN_X0) * (1 - gate.g); }
        function gateState() {
            if (gate.dir === 1) return 'opening';
            if (gate.dir === -1) return 'closing';
            if (gate.g <= 0.001) return 'closed';
            if (gate.g >= 0.999) return 'open';
            return 'stopped half open';
        }

        // a rule shows itself: you either knew, or you learn by surprise
        function fired(rule) {
            firings++;
            if (!known[rule]) {
                surprises++;
                known[rule] = 'surprise';
                return false;
            }
            return true;
        }

        function inBand(a) {
            const mid = GATE_Y + GATE_H / 2;
            return Math.abs(a.y - mid) < a.h / 2 + GATE_H / 2 + BAND_PAD;
        }

        function actorsInBeam() {
            const list = [];
            if (car && (car.phase === 'leaving' || car.phase === 'entering') && inBand(car)) list.push(car);
            if (visitor && inBand(visitor)) list.push(visitor);
            return list;
        }

        // ---------------------------------------------------------------- actions
        function tap() {
            if (busy) { showFeedback('You are reading. The gate does not wait for you.', C_DARK); return; }
            taps++;
            if (gate.dir !== 0) {
                const knew = fired('moving');
                if (rules.moving === 'STOP') {
                    gate.lastDir = gate.dir;
                    gate.dir = 0;
                    showFeedback(knew ? 'Stopped.' : 'Stopped. You did not know that - or did you?', knew ? C_TEXT : C_LIT);
                } else if (rules.moving === 'REVERSE') {
                    gate.dir = -gate.dir;
                    gate.lastDir = gate.dir;
                    gate.beamStopped = false;
                    showFeedback(knew ? 'Reversed.' : 'It reversed. You expected it to stop.', knew ? C_TEXT : C_LIT);
                } else {
                    showFeedback(knew ? 'Ignored while it moves.' : 'Nothing. The tap was ignored while it moves.', knew ? C_TEXT : C_LIT);
                }
                return;
            }
            if (gate.g <= 0.001) { gate.dir = 1; gate.lastDir = 1; gate.openFor = 0; gate.beamStopped = false; return; }
            if (gate.g >= 0.999) { gate.dir = -1; gate.lastDir = -1; gate.beamStopped = false; return; }
            // stopped half open: the next tap goes the other way
            gate.dir = gate.lastDir === 1 ? -1 : 1;
            gate.lastDir = gate.dir;
            gate.beamStopped = false;
        }

        function ask() {
            if (busy) { showFeedback('Still reading...', C_DARK); return; }
            busy = { kind: 'ask', t: ASK_MS, T: ASK_MS };
        }

        function finishAsk() {
            busy = null;
            known.moving = 'asked';
            known.beam = 'asked';
            known.after = 'asked';
            showManualT = SHOW_MS;
            asked++;
            showFeedback('The test steps: three rules, as they are now.', C_BLUE_TEXT);
        }

        function acceptUpdate(byYou) {
            if (!banner) { if (byYou) showFeedback('No update to accept.', C_DARK); return; }
            const b = banner;
            banner = null;
            rules[b.rule] = b.value;
            accepted++;
            if (byYou) {
                known[b.rule] = 'read';
                showFeedback('Update ' + b.no + ' accepted. You read it.', C_GOOD);
            } else {
                acceptedUnread++;
                known[b.rule] = false;
                showFeedback('Update ' + b.no + ' accepted itself. Something changed.', C_LIT);
            }
            if (b.rule === 'after' && b.value === 'AUTO' && gate.g >= 0.999 && gate.dir === 0) gate.openFor = 0;
            nextUpdateIn = Math.max(6500, rand(9000, 13000) - 4000 * progress());
        }

        function refuseUpdate() {
            if (!banner) { showFeedback('No update to refuse.', C_DARK); return; }
            const b = banner;
            banner = null;
            refused++;
            showFeedback('Update ' + b.no + ' refused. The gate keeps its rule.', C_BLUE_TEXT);
            nextUpdateIn = Math.max(6500, rand(9000, 13000) - 4000 * progress());
        }

        // ---------------------------------------------------------------- the vendor
        function spawnUpdate() {
            const candidates = [];
            ['moving', 'beam', 'after'].forEach(function (rule) {
                Object.keys(UPDATE_TEXT[rule]).forEach(function (value) {
                    if (rules[rule] !== value) candidates.push({ rule: rule, value: value });
                });
            });
            // the first update reverses a tap, the second closes the gate by itself, the third takes the beam away from small things
            let c;
            if (updateNo === 0 && rules.moving !== 'REVERSE') c = { rule: 'moving', value: 'REVERSE' };
            else if (updateNo === 1 && rules.after !== 'AUTO') c = { rule: 'after', value: 'AUTO' };
            else if (updateNo === 2 && rules.beam !== 'SMALL') c = { rule: 'beam', value: 'SMALL' };
            else c = pick(candidates);
            updateNo++;
            const T = Math.max(2600, 4200 - 1600 * progress());
            banner = { rule: c.rule, value: c.value, text: UPDATE_TEXT[c.rule][c.value], t: T, T: T, no: updateNo };
        }

        // ---------------------------------------------------------------- the people
        function spawnVisitor() {
            const p = progress();
            const kidShare = rules.beam === 'SMALL' ? 0.6 : 0.3;
            const r = Math.random();
            const kind = r < kidShare ? 'kid' : r < kidShare + 0.3 ? 'neighbour' : 'van';
            if (kind === 'neighbour') {
                visitor = { kind: kind, x: LANE_WALK, y: SCENE_Y + 14, w: 12, h: 14, tall: true, dir: 1, speed: WALK_SPEED, waitY: GATE_Y - 20, need: 0.25, linger: 0, lingerT: 0, lingered: false, lingering: false, waiting: false, waitT: 0, giveUp: GIVE_UP_MS };
            } else if (kind === 'kid') {
                // the kid stops in the gateway, as kids do; if the gate stays shut he rides off
                visitor = { kind: kind, x: LANE_WALK, y: SCENE_Y + SCENE_H - 16, w: 12, h: 16, tall: false, dir: -1, speed: BIKE_SPEED, waitY: GATE_Y + GATE_H + 22, need: 0.25, linger: rand(3200, 4400 - 600 * p), lingerT: 0, lingered: false, lingering: false, waiting: false, waitT: 0, giveUp: 12000 };
            } else {
                visitor = { kind: kind, x: LANE_VAN, y: SCENE_Y + 22, w: 30, h: 42, tall: true, dir: 1, speed: VAN_SPEED, waitY: GATE_Y - 34, need: 0.9, linger: 0, lingerT: 0, lingered: false, lingering: false, waiting: false, waitT: 0, giveUp: GIVE_UP_MS };
            }
        }

        function removeVisitor() {
            visitor = null;
            nextVisitorIn = Math.max(3500, rand(6000, 10000) - 3500 * progress());
        }

        function updateVisitor(dt) {
            if (!visitor) {
                nextVisitorIn -= dt;
                if (nextVisitorIn <= 0) spawnVisitor();
                return;
            }
            const v = visitor;
            const s = dt / 1000;
            const mid = GATE_Y + GATE_H / 2;
            // the kid stops in the gateway - whether the beam sees him is the rule's business
            if (v.linger > 0 && !v.lingered && (v.lingerT > 0 || Math.abs(v.y - mid) <= v.speed * s + 0.5)) {
                v.y = mid;
                v.lingerT += dt;
                v.lingering = true;
                v.waiting = false;
                v.waitT = 0;
                if (v.lingerT >= v.linger) { v.lingered = true; v.lingering = false; }
                return;
            }
            const beforeGate = v.dir === 1 ? v.y < v.waitY : v.y > v.waitY;
            const passedGate = v.dir === 1 ? v.y > GATE_Y + GATE_H + v.h : v.y < GATE_Y - v.h;
            if (beforeGate || passedGate || gate.g >= v.need || inBand(v)) {
                v.waiting = false;
                v.y += v.dir * v.speed * s;
            } else {
                v.waiting = true;               // at the line, and the gap is not wide enough
            }
            if (v.waiting) {
                v.waitT += dt;
                if (v.waitT >= v.giveUp) {
                    if (v.kind === 'kid') {
                        showFeedback('The kid rode off.', C_DARK, 1600);
                    } else {
                        gaveUp++;
                        showFeedback(v.kind === 'van' ? 'The van gave up and left.' : 'He thought you had seen him. He left.', C_LIT, 2400);
                    }
                    removeVisitor();
                    return;
                }
            } else {
                v.waitT = 0;
            }
            if (v.y < SCENE_Y - 20 || v.y > SCENE_Y + SCENE_H + 20) removeVisitor();
        }

        // ---------------------------------------------------------------- the car
        function newCar() { return { phase: 'inside', x: LANE_CAR, y: SCENE_Y + SCENE_H - 34, w: 24, h: 40, tall: true, awayT: 0, graceT: 0, judged: true }; }

        function updateCar(dt) {
            const s = dt / 1000;
            if (car.phase === 'inside') {
                if (gate.g >= CAR_GO) car.phase = 'leaving';
            } else if (car.phase === 'leaving') {
                car.y -= CAR_SPEED * s;
                if (car.y < SCENE_Y - 30) {
                    passes++;
                    car.phase = 'away';
                    car.awayT = rand(2600, 4600);
                    car.graceT = 2000;              // a glance in the mirror: is the door closing behind you?
                    car.judged = false;
                }
            } else if (car.phase === 'away') {
                if (!car.judged) {
                    const closing = gate.dir === -1 || gate.g <= 0.001 || (rules.after === 'AUTO' && gate.g >= 0.999 && gate.dir === 0);
                    if (closing) {
                        car.judged = true;
                    } else {
                        car.graceT -= dt;
                        if (car.graceT <= 0) {
                            car.judged = true;
                            halfOpen++;
                            showFeedback('You drove off. The door is ' + (gate.g >= 0.999 ? 'open' : 'half open') + ' behind you.', C_LIT, 2400);
                        }
                    }
                }
                car.awayT -= dt;
                if (car.awayT <= 0) {
                    car.phase = 'arriving';
                    car.y = SCENE_Y - 30;
                }
            } else if (car.phase === 'arriving') {
                const waitY = GATE_Y - 32;
                if (car.y < waitY) car.y = Math.min(waitY, car.y + CAR_SPEED * s);
                else if (gate.g >= CAR_GO) car.phase = 'entering';
            } else if (car.phase === 'entering') {
                car.y += CAR_SPEED * s;
                if (car.y >= SCENE_Y + SCENE_H - 34) {
                    car.y = SCENE_Y + SCENE_H - 34;
                    car.phase = 'inside';
                    passes++;
                    showFeedback('Back in. ' + (gate.g > 0.001 ? 'The door is still open.' : ''), C_TEXT);
                }
            }
        }

        // ---------------------------------------------------------------- the gate
        function updateGate(dt) {
            if (gate.dir !== 0) {
                gate.g = clamp(gate.g + gate.dir * dt / GATE_MS, 0, 1);
                if (gate.g >= 1) { gate.dir = 0; gate.lastDir = 1; gate.openFor = 0; gate.beamStopped = false; }
                if (gate.g <= 0) { gate.dir = 0; gate.lastDir = -1; gate.beamStopped = false; }
            }
            // after it opens
            if (gate.dir === 0 && gate.g >= 0.999 && rules.after === 'AUTO') {
                gate.openFor += dt;
                if (gate.openFor >= AUTO_CLOSE_MS) {
                    gate.dir = -1;
                    gate.lastDir = -1;
                    gate.beamStopped = false;
                    const knew = fired('after');
                    showFeedback(knew ? 'It closed by itself.' : 'It started closing by itself. Nobody tapped.', knew ? C_TEXT : C_LIT);
                }
            }
            // the beam, while closing
            if (gate.dir === -1) {
                const inBeam = actorsInBeam();
                for (let i = 0; i < inBeam.length; i++) {
                    const a = inBeam[i];
                    if (rules.beam === 'SMALL' && !a.tall) {
                        // the beam does not see him; the gate reaches him
                        if (gateEdge() >= a.x - a.w / 2) {
                            hits++;
                            gate.dir = 0;
                            gate.lastDir = -1;
                            shakeTimer = 450;
                            const knew = fired('beam');
                            showFeedback('HIT - the gate closed on the kid. ' + (knew ? 'The beam ignores him, and you knew.' : 'The beam ignores anything under a metre.'), C_RED, 2800);
                            if (visitor === a) removeVisitor();
                        }
                        continue;
                    }
                    if (gate.beamStopped) continue;
                    gate.beamStopped = true;
                    // under a metre is all this rule changes; a tall person stopping the gate is what you expected
                    const knew = rules.beam === 'SMALL' ? true : fired('beam');
                    if (rules.beam === 'REVERSE') {
                        gate.dir = 1;
                        gate.lastDir = 1;
                        showFeedback(knew ? 'Someone in the beam: it reopened.' : 'Someone in the beam, and it reopened. You expected a stop.', knew ? C_TEXT : C_LIT);
                    } else {
                        gate.dir = 0;
                        gate.lastDir = -1;
                        showFeedback(knew ? 'Someone in the beam: it stopped.' : 'Someone in the beam, and it stopped. Half open.', knew ? C_TEXT : C_LIT);
                    }
                }
            }
        }

        // ---------------------------------------------------------------- the loop
        function update(dt) {
            elapsed += dt;
            if (feedbackTimer > 0) feedbackTimer -= dt;
            if (shakeTimer > 0) shakeTimer -= dt;
            if (showManualT > 0) showManualT -= dt;

            if (busy) {
                busy.t -= dt;
                if (busy.t <= 0) finishAsk();
            }

            if (banner) {
                banner.t -= dt;
                if (banner.t <= 0) acceptUpdate(false);
            } else {
                nextUpdateIn -= dt;
                if (nextUpdateIn <= 0) spawnUpdate();
            }

            updateGate(dt);
            updateCar(dt);
            updateVisitor(dt);

            if (!running) return;
            if (hits >= MAX_HITS) {
                endIn = endIn === null ? 900 : endIn - dt;
                if (endIn <= 0) endGame(false);
                return;
            }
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
            ctx.fillStyle = passes >= 6 ? C_GOOD : passes >= 3 ? C_LIT : C_TEXT;
            ctx.fillText('Trips: ' + passes, W - 8, 28);
        }

        function drawBanner() {
            ctx.fillStyle = C_GRID_HEAD;
            ctx.fillRect(8, BANNER_Y, W - 16, BANNER_H);
            ctx.strokeStyle = banner ? C_GOOD : C_GRID;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(8, BANNER_Y, W - 16, BANNER_H);
            ctx.textBaseline = 'alphabetic';
            if (!banner) {
                ctx.fillStyle = '#555';
                ctx.font = 'italic 10px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('The vendor is quiet.', W / 2, BANNER_Y + BANNER_H / 2 + 4);
                return;
            }
            ctx.textAlign = 'left';
            ctx.fillStyle = '#888';
            ctx.font = 'bold 8px Arial';
            ctx.fillText('UPDATE ' + banner.no + ' FROM THE VENDOR', 14, BANNER_Y + 11);
            ctx.fillStyle = C_TEXT;
            ctx.font = '9px Arial';
            const tl = wrapLines(banner.text, W - 116).slice(0, 2);
            for (let i = 0; i < tl.length; i++) ctx.fillText(tl[i], 14, BANNER_Y + 23 + i * 10);
            // accept / refuse, and the timer: it accepts itself
            const bx = W - 92;
            ctx.strokeStyle = C_GOOD;
            ctx.lineWidth = 1;
            ctx.strokeRect(bx, BANNER_Y + 5, 38, 14);
            ctx.strokeStyle = C_RED;
            ctx.strokeRect(bx + 42, BANNER_Y + 5, 38, 14);
            ctx.font = 'bold 7.5px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = C_GOOD;
            ctx.fillText('ACCEPT Y', bx + 19, BANNER_Y + 12);
            ctx.fillStyle = C_RED;
            ctx.fillText('REFUSE N', bx + 61, BANNER_Y + 12);
            ctx.textBaseline = 'alphabetic';
            const frac = clamp(banner.t / banner.T, 0, 1);
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(bx, BANNER_Y + 24, 80, 4);
            ctx.fillStyle = frac < 0.3 ? C_LIT : C_GOOD;
            ctx.fillRect(bx, BANNER_Y + 24, 80 * frac, 4);
            ctx.fillStyle = '#888';
            ctx.font = '7px Arial';
            ctx.textAlign = 'right';
            ctx.fillText('accepts itself in ' + (Math.max(0, banner.t) / 1000).toFixed(1) + ' s', bx + 80, BANNER_Y + 38);
        }

        function drawPerson(x, y, col, small) {
            const r = small ? 3 : 4;
            ctx.strokeStyle = col;
            ctx.fillStyle = col;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(x, y - (small ? 3 : 5), r, 0, Math.PI * 2);
            ctx.fill();
            if (small) {
                // a bike: two wheels
                ctx.beginPath();
                ctx.arc(x - 5, y + 5, 3, 0, Math.PI * 2);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(x + 5, y + 5, 3, 0, Math.PI * 2);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(x - 5, y + 5);
                ctx.lineTo(x, y);
                ctx.lineTo(x + 5, y + 5);
                ctx.stroke();
            } else {
                ctx.beginPath();
                ctx.moveTo(x, y - 1);
                ctx.lineTo(x, y + 6);
                ctx.moveTo(x - 4, y + 2);
                ctx.lineTo(x + 4, y + 2);
                ctx.stroke();
            }
        }

        function drawCarShape(c, col, fill) {
            ctx.fillStyle = fill;
            ctx.fillRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h);
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(c.x - c.w / 2 + 0.5, c.y - c.h / 2 + 0.5, c.w - 1, c.h - 1);
            // windows
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            ctx.fillRect(c.x - c.w / 2 + 4, c.y - c.h / 2 + 8, c.w - 8, 8);
            ctx.fillRect(c.x - c.w / 2 + 4, c.y + c.h / 2 - 14, c.w - 8, 6);
        }

        function drawScene() {
            // the street, the wall, your space
            ctx.fillStyle = C_STREET;
            ctx.fillRect(8, SCENE_Y, W - 16, GATE_Y - SCENE_Y);
            ctx.fillStyle = C_SPACE;
            ctx.fillRect(8, GATE_Y + GATE_H, W - 16, SCENE_Y + SCENE_H - GATE_Y - GATE_H);
            ctx.strokeStyle = C_GRID;
            ctx.lineWidth = 1;
            ctx.strokeRect(8.5, SCENE_Y + 0.5, W - 17, SCENE_H - 1);

            ctx.fillStyle = '#555';
            ctx.font = 'bold 8px Arial';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText('THE STREET', 14, SCENE_Y + 12);
            ctx.fillText('YOUR SPACE', 14, SCENE_Y + SCENE_H - 6);

            // the wall with the opening
            ctx.fillStyle = '#3a3f46';
            ctx.fillRect(8, GATE_Y - 2, OPEN_X0 - 8, GATE_H + 4);
            ctx.fillRect(OPEN_X1, GATE_Y - 2, W - 8 - OPEN_X1, GATE_H + 4);
            // the posts with the sensor
            const beamList = actorsInBeam();
            // the beam only turns red for what it sees - under a metre, it sees nothing
            const broken = beamList.some(function (a) { return !(rules.beam === 'SMALL' && !a.tall); });
            ctx.fillStyle = broken ? C_RED : C_BLUE;
            ctx.fillRect(OPEN_X0 - 3, GATE_Y - 4, 3, GATE_H + 8);
            ctx.fillRect(OPEN_X1, GATE_Y - 4, 3, GATE_H + 8);
            // the beam, across the gap that is open
            const edge = gateEdge();
            if (edge < OPEN_X1 - 2) {
                ctx.save();
                ctx.setLineDash([3, 3]);
                ctx.strokeStyle = broken ? C_RED : 'rgba(127, 179, 208, 0.6)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(edge + 1, GATE_Y + GATE_H / 2);
                ctx.lineTo(OPEN_X1, GATE_Y + GATE_H / 2);
                ctx.stroke();
                ctx.restore();
            }
            // the gate itself
            ctx.fillStyle = C_GATE;
            ctx.fillRect(OPEN_X0, GATE_Y, Math.max(0, edge - OPEN_X0), GATE_H);
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            for (let x = OPEN_X0 + 6; x < edge - 2; x += 10) ctx.fillRect(x, GATE_Y + 1, 2, GATE_H - 2);

            // what the gate is doing
            ctx.fillStyle = gate.dir !== 0 ? C_LIT : gate.g <= 0.001 ? C_GOOD : gate.g >= 0.999 ? C_BLUE_TEXT : C_LIT;
            ctx.font = 'bold 8px Arial';
            ctx.textAlign = 'right';
            const st = gateState();
            ctx.fillText(st.toUpperCase() + (gate.dir !== 0 || (gate.g > 0.001 && gate.g < 0.999) ? ' ' + Math.round(gate.g * 100) + '%' : ''), W - 14, GATE_Y - 6);
            if (rules.after === 'AUTO' && gate.dir === 0 && gate.g >= 0.999) {
                ctx.fillStyle = '#888';
                ctx.font = '7.5px Arial';
                ctx.fillText('closes itself in ' + Math.max(0, (AUTO_CLOSE_MS - gate.openFor) / 1000).toFixed(1) + ' s', W - 14, GATE_Y + GATE_H + 12);
            }

            // the car
            if (car.phase !== 'away') drawCarShape(car, C_TEXT, '#2b3a4a');
            else {
                ctx.fillStyle = '#555';
                ctx.font = 'italic 8.5px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('you are out - back in ' + Math.max(0, car.awayT / 1000).toFixed(1) + ' s', LANE_CAR, SCENE_Y + SCENE_H - 30);
            }

            // the visitor
            if (visitor) {
                const v = visitor;
                const col = v.waiting ? C_LIT : C_TEXT;
                if (v.kind === 'van') drawCarShape(v, col, '#4a3a2b');
                else drawPerson(v.x, v.y, col, v.kind === 'kid');
                if (v.waiting || v.lingering) {
                    ctx.fillStyle = C_LIT;
                    ctx.font = 'italic 7.5px Arial';
                    ctx.textAlign = 'right';
                    const label = v.lingering ? 'the kid stopped in the gateway' : v.kind === 'neighbour' ? 'waiting - he thinks you saw him' : v.kind === 'van' ? 'the van is waiting' : 'the kid is waiting';
                    ctx.fillText(label, v.x - v.w / 2 - 6, v.y + (v.lingering ? -14 : 3));
                }
            }

            // reading
            if (busy) {
                ctx.fillStyle = 'rgba(10,10,10,0.55)';
                ctx.fillRect(8, SCENE_Y, W - 16, SCENE_H);
                ctx.fillStyle = C_BLUE_TEXT;
                ctx.font = 'bold 11px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('Reading the test steps... the gate keeps moving.', W / 2, SCENE_Y + SCENE_H / 2);
            }
        }

        function knownColor(k) {
            if (k === 'asked' || k === 'read') return C_GOOD;
            if (k === 'surprise') return C_LIT;
            if (k === 'assumed') return '#aaa';
            return C_MURKY;
        }

        function drawManual() {
            ctx.fillStyle = C_GRID_HEAD;
            ctx.fillRect(8, MANUAL_Y, W - 16, MANUAL_H);
            ctx.strokeStyle = showManualT > 0 ? C_BLUE : C_GRID;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(8, MANUAL_Y, W - 16, MANUAL_H);
            ctx.textBaseline = 'alphabetic';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#888';
            ctx.font = 'bold 7.5px Arial';
            ctx.fillText('THE MANUAL, AS FAR AS YOU KNOW', 14, MANUAL_Y + 10);
            const order = ['moving', 'beam', 'after'];
            for (let i = 0; i < order.length; i++) {
                const rule = order[i];
                const k = known[rule];
                let text;
                if (k) text = RULE_TEXT[rule][rules[rule]] + (k === 'assumed' ? ' (you assume)' : k === 'surprise' ? LEARNT[rule] : '');
                else text = RULE_LABEL[rule] + ': ? - an update changed it, and you did not read it';
                ctx.fillStyle = knownColor(k);
                ctx.font = (k ? '' : 'italic ') + '8.5px Arial';
                fitText(text, W - 30, 8.5, k ? '' : 'italic');
                ctx.fillText(text, 14, MANUAL_Y + 18 + i * 9.5);
            }
        }

        function buttonDefs() {
            return [
                { key: 'SPACE', label: 'TAP THE REMOTE', col: C_LIT, x: 9, w: 136, act: tap },
                { key: 'A', label: 'ASK HOW IT WORKS', col: C_BLUE, x: 155, w: 136, act: ask }
            ];
        }

        function drawButtons() {
            const defs = buttonDefs();
            ctx.textBaseline = 'middle';
            for (let i = 0; i < defs.length; i++) {
                const d = defs[i];
                const active = busy && i === 1;
                const dim = busy && i === 0;
                if (active) {
                    ctx.fillStyle = C_BLUE_FILL;
                    ctx.fillRect(d.x, BTN_Y, d.w * clamp(1 - busy.t / busy.T, 0, 1), BTN_H);
                }
                ctx.globalAlpha = dim ? 0.35 : 1;
                ctx.strokeStyle = d.col;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(d.x, BTN_Y, d.w, BTN_H);
                ctx.fillStyle = i === 1 ? C_BLUE_TEXT : d.col;
                ctx.font = 'bold 9px Arial';
                ctx.textAlign = 'center';
                ctx.fillText(d.label, d.x + d.w / 2, BTN_Y + BTN_H / 2);
                ctx.fillStyle = '#666';
                ctx.font = '8px Arial';
                ctx.textBaseline = 'alphabetic';
                ctx.fillText(d.key, d.x + d.w / 2, BTN_Y + BTN_H + 11);
                ctx.textBaseline = 'middle';
                ctx.globalAlpha = 1;
            }
            ctx.textBaseline = 'alphabetic';
        }

        function drawFooter() {
            ctx.textBaseline = 'alphabetic';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#aaa';
            const l1 = 'Trips: ' + passes + '   Hits: ' + hits + '   Half open: ' + halfOpen + '   Gave up: ' + gaveUp;
            fitText(l1, W - 16, 9.5);
            ctx.fillText(l1, 8, FOOT_Y);
            const l2 = 'Updates: ' + accepted + ' accepted (' + acceptedUnread + ' unread), ' + refused + ' refused   Asked: ' + asked + '   Surprised: ' + surprises + ' of ' + firings;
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
            drawBanner();
            drawScene();
            drawManual();
            drawButtons();
            ctx.restore();
            drawHeader();
            drawFooter();
            drawFeedback();

            updateDisplays();
            loopId = requestAnimationFrame(drawFrame);
        }

        function updateDisplays() {
            scoreEl.textContent = 'Trips: ' + passes;
            hitsEl.textContent = 'Hits: ' + hits + '/' + MAX_HITS;
            hitsEl.style.color = hits >= 2 ? '#e63946' : hits >= 1 ? '#f4a261' : '#e9c46a';
        }

        function startGame() {
            if (running) return;
            running = true;
            elapsed = 0;
            rules = { moving: 'STOP', beam: 'STOP', after: 'STAYS' };
            known = { moving: 'assumed', beam: 'assumed', after: 'assumed' };
            gate = { g: 0, dir: 0, lastDir: -1, openFor: 0, beamStopped: false };
            car = newCar();
            visitor = null;
            banner = null;
            busy = null;
            showManualT = 0;
            nextVisitorIn = 6500;
            nextUpdateIn = 8500;
            updateNo = 0;
            passes = 0;
            hits = 0;
            halfOpen = 0;
            gaveUp = 0;
            accepted = 0;
            acceptedUnread = 0;
            refused = 0;
            asked = 0;
            firings = 0;
            surprises = 0;
            taps = 0;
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

        // the four things: trips made, rules known, nobody hit, the door closed
        function fourThings() {
            return [
                { label: 'TRIPS', ok: passes >= 6 },
                { label: 'KNEW', ok: firings === 0 ? asked > 0 || acceptedUnread === 0 : surprises / firings <= 0.4 },
                { label: 'NOBODY HIT', ok: hits === 0 },
                { label: 'CLOSED', ok: halfOpen <= 1 }
            ];
        }

        function writeVerdict(won) {
            const knewShare = firings === 0 ? 1 : 1 - surprises / firings;
            if (!won) {
                return { label: 'IN THE BEAM', msg: 'Three times the gate closed on somebody. You made ' + plural(passes, 'trip') + ' and accepted ' + plural(accepted, 'update') + ', ' + acceptedUnread + ' of them without reading.' };
            }
            if (hits === 0 && halfOpen <= 1 && knewShare >= 0.6 && passes >= 6) {
                return { label: 'HOW IT WAS TESTED', msg: 'Nobody hit, the door closed, and the gate surprised you ' + times(surprises) + ' in ' + firings + '. You knew the rules you were tapping on.' };
            }
            if (acceptedUnread >= 3 && surprises >= 3) {
                return { label: 'EIGHTY PERCENT', msg: 'You accepted ' + plural(accepted, 'update') + ', ' + acceptedUnread + ' of them without reading, and the gate surprised you ' + times(surprises) + '. It worked, more or less, and you could not have said why.' };
            }
            if (halfOpen >= 3) {
                return { label: 'HALF OPEN', msg: 'You drove off ' + times(halfOpen) + ' with the door open behind you. The sensor did its job. Nobody asked the gate to close.' };
            }
            if (gaveUp >= 2) {
                return { label: 'NOT SEEN', msg: gaveUp + (gaveUp === 1 ? ' person' : ' people') + ' waited at the gate and left. Each of them thought you had seen them.' };
            }
            if (asked === 0 && surprises >= 1) {
                return { label: 'NEVER ASKED', msg: 'You never asked how it works. Every rule you learnt, you learnt by standing in the beam.' };
            }
            if (asked >= 5 && passes <= 4) {
                return { label: 'TREASURE HUNT', msg: 'You spent the session finding out how the door works. ' + plural(passes, 'trip') + '. It was not fun, was it.' };
            }
            return { label: 'ALMOST', msg: plural(passes, 'trip') + ', ' + plural(hits, 'hit') + ', ' + halfOpen + ' half open, surprised ' + times(surprises) + '. Close, and the door is ' + (gate.g <= 0.001 ? 'closed' : 'still open') + '.' };
        }

        function endGame(won) {
            running = false;
            banner = null;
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
            ctx.fillText(won ? 'THE SESSION IS OVER' : 'THREE HITS', W / 2, 62);

            ctx.font = '15px Arial';
            ctx.fillText('Trips: ' + passes + ', hits: ' + hits + ', half open: ' + halfOpen, W / 2, 90);

            ctx.font = '11.5px Arial';
            ctx.fillStyle = '#aaa';
            const lines = [
                'Updates: ' + accepted + ' accepted, ' + acceptedUnread + ' of them unread, ' + refused + ' refused',
                'Asked how it works: ' + times(asked),
                'The gate surprised you: ' + surprises + ' of ' + times(firings) + ' it showed a rule',
                'Gave up waiting for you: ' + gaveUp + '   Taps: ' + taps
            ];
            for (let i = 0; i < lines.length; i++) {
                fitText(lines[i], W - 16, 11.5);
                ctx.fillText(lines[i], W / 2, 116 + i * 17);
            }

            // the four things, each a box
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
            ctx.fillText('trips made, rules known, nobody hit, the door closed', W / 2, 240);

            // the card the game fills in for you
            const good = verdict.label === 'HOW IT WAS TESTED';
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
            ctx.fillText('How Was It Tested', W / 2, 52);

            ctx.font = '11px Arial';
            ctx.fillStyle = '#aaa';
            fitText('A gate, a remote with one button, and three rules you assume.', W - 12, 11);
            ctx.fillText('A gate, a remote with one button, and three rules you assume.', W / 2, 76);

            const legend = [
                { c: C_LIT, l: 'TAP', t: 'the remote: open, close - or what the rule says mid-way' },
                { c: C_BLUE, l: 'ASK', t: 'the test steps: the three rules as they are, while you read' },
                { c: C_GOOD, l: 'AN UPDATE', t: 'the vendor changes a rule; it accepts itself unless you refuse' },
                { c: C_RED, l: 'THE BEAM', t: 'someone in the gateway: stopped, reopened, or hit - by the rule' }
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

            // a small gate, so you know what you are looking at
            const mx = W / 2 - 66, my = 244;
            ctx.fillStyle = C_STREET;
            ctx.fillRect(mx, my, 132, 16);
            ctx.fillStyle = C_SPACE;
            ctx.fillRect(mx, my + 22, 132, 16);
            ctx.fillStyle = '#3a3f46';
            ctx.fillRect(mx, my + 16, 20, 6);
            ctx.fillRect(mx + 112, my + 16, 20, 6);
            ctx.fillStyle = C_GATE;
            ctx.fillRect(mx + 20, my + 17, 50, 4);
            ctx.save();
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = 'rgba(127, 179, 208, 0.7)';
            ctx.beginPath();
            ctx.moveTo(mx + 70, my + 19);
            ctx.lineTo(mx + 112, my + 19);
            ctx.stroke();
            ctx.restore();
            ctx.fillStyle = '#2b3a4a';
            ctx.fillRect(mx + 62, my + 26, 8, 12);
            ctx.strokeStyle = C_TEXT;
            ctx.lineWidth = 1;
            ctx.strokeRect(mx + 62.5, my + 26.5, 7, 11);
            drawPerson(mx + 40, my + 8, C_LIT, false);
            ctx.fillStyle = '#777';
            ctx.font = '7.5px Arial';
            ctx.textAlign = 'left';
            ctx.fillText('half open', mx + 74, my + 12);

            ctx.fillStyle = '#888';
            ctx.font = '10px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText('SPACE, or tap the gate, to use the remote.', W / 2, H - 70);
            ctx.fillText('A, or tap the manual, to ask how it works.', W / 2, H - 54);
            ctx.fillText('Y accepts an update, N refuses it. Do nothing and it accepts itself.', W / 2, H - 38);
            ctx.fillText('Three hits end the session.', W / 2, H - 22);
        }

        // ---------------------------------------------------------------- input
        function handleKey(e) {
            if (!running) return;
            const k = e.key;
            if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'ArrowDown') { tap(); e.preventDefault(); }
            else if (k === 'a' || k === 'A') { ask(); e.preventDefault(); }
            else if (k === 'y' || k === 'Y' || k === 'Enter') { acceptUpdate(true); e.preventDefault(); }
            else if (k === 'n' || k === 'N') { refuseUpdate(); e.preventDefault(); }
        }

        function pointerAt(clientX, clientY) {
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
            if (y >= BANNER_Y && y <= BANNER_Y + BANNER_H) {
                if (!banner) return;
                if (x >= W - 92 && x < W - 52) acceptUpdate(true);
                else if (x >= W - 50 && x <= W - 10) refuseUpdate();
                else acceptUpdate(true);
                return;
            }
            if (y >= SCENE_Y && y <= SCENE_Y + SCENE_H) { tap(); return; }
            if (y >= MANUAL_Y && y <= MANUAL_Y + MANUAL_H) { ask(); return; }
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
        document.addEventListener('DOMContentLoaded', initGate);
    } else {
        initGate();
    }
})();
