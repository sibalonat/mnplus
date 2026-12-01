// ring-game.js - When It Rings
// Four terminals, three clients, and you with the final say. When a terminal
// needs you it rings; if nobody answers in time it stops, waits, and rings again
// with the same change. Pick a ringing terminal and you see the change and the
// client who asked for it. Approve it and it ships. Read it first and you see
// the risk, the other client it reaches, and the ISO 27001 control it touches -
// but while you read, the other terminals keep ringing. Once you have read it,
// you can send it back to be adapted. Send it back without reading and it
// adapts everything except the risk you did not name. A risky change you
// approve, read or not, does not break anything at once: some seconds later, at
// another client, a flow stops. Three broken flows end the session.
(function () {
    'use strict';

    let gameInitialized = false;
    let retryCount = 0;
    const MAX_RETRIES = 20;

    function initRing() {
        const canvas = document.getElementById('ringCanvas');
        const ctx = canvas ? canvas.getContext('2d') : null;
        const startBtn = document.getElementById('startRingGame');
        const scoreEl = document.getElementById('ringScore');
        const breaksEl = document.getElementById('ringBreaks');
        const verdictEl = document.getElementById('ringVerdict');

        if (!canvas || !ctx || !startBtn || !scoreEl || !breaksEl || !verdictEl) {
            if (retryCount < MAX_RETRIES) {
                retryCount++;
                setTimeout(initRing, 200);
            }
            return;
        }

        if (gameInitialized) return;
        gameInitialized = true;

        const W = 300;
        const H = 400;

        // layout, top to bottom
        const TERM_X0 = 9;
        const TERM_Y = 36;
        const TERM_W = 138;
        const TERM_H = 64;
        const TERM_GAP = 6;                     // four terminals, two by two, down to y 170
        const PANEL_Y = 176;
        const PANEL_H = 86;                     // the decision: change, risk, ISO line
        const CLIENT_Y = 268;
        const CLIENT_H = 28;                    // three clients and their way of working
        const BTN_Y = 302;
        const BTN_H = 30;
        const FOOT_Y = 358;

        const SESSION_MS = 75000;
        const READ_MS = 1400;                   // reading the risk and the ISO line
        const MAX_BREAKS = 3;
        const N_TERMS = 4;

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

        const CLIENTS = ['CLIENT A', 'CLIENT B', 'CLIENT C'];

        // changes with nothing behind them
        const CLEAN = [
            'adds a tooltip to the export button',
            'fixes a typo on the login page',
            'makes search on the register faster',
            'adds a filter for overdue tasks',
            'shows the due date on each card',
            'puts a counter on the inbox',
            'lets you sort suppliers by name',
            'adds a dark mode to the dashboard'
        ];

        // changes with a risk behind them: c the change, r the risk, b what breaks, and the ISO 27001:2022 Annex A control
        const RISKY = [
            { c: 'renames the status "In review" to "Pending"', r: 'their weekly report filters on "In review"; it will come back empty', b: 'their weekly report came back empty', iso: 'A.8.32', name: 'change management' },
            { c: 'moves the asset owner into a new flow', r: 'old records need a backfill, and the old records are what the auditors read', b: 'the old records lost their owner', iso: 'A.5.33', name: 'protection of records' },
            { c: 'deletes drafts older than 30 days', r: 'they keep drafts as evidence for a year', b: 'a year of drafts is gone', iso: 'A.8.10', name: 'information deletion' },
            { c: 'shows the approver on the supplier portal', r: 'that puts a person\'s name and email in front of a supplier', b: 'a supplier can see who approved', iso: 'A.5.34', name: 'privacy and protection of PII' },
            { c: 'adds a second approval step', r: 'their team has one approver; the same people cannot finish', b: 'nobody can finish an approval', iso: 'A.5.15', name: 'access control' },
            { c: 'seeds demo records into the shared workspace', r: 'the shared workspace is their production', b: 'demo records sit in their real data', iso: 'A.8.31', name: 'separation of environments' },
            { c: 'changes the column order of the export', r: 'another tool imports that export every night', b: 'their nightly import stopped', iso: 'A.5.30', name: 'ICT readiness for business continuity' },
            { c: 'stops logging who changed a setting', r: 'they have to show who changed what, and when', b: 'nobody can say who changed what', iso: 'A.8.15', name: 'logging' }
        ];

        let running = false;
        let loopId = null;
        let lastTick = 0;
        let elapsed = 0;

        let terms = [];                         // { phase: working | ringing | adapting, t, T, change, read, ringT, ringT0, ringSeq }
        let selected = -1;
        let busy = null;                        // { t, T, term } while you read
        let pending = [];                       // approved risks on their way to a client: { at, client, risk }
        let clientBreaks = [0, 0, 0];
        let clientFlash = [0, 0, 0];
        let ringSeq = 0;

        let shipped = 0;
        let rings = 0;
        let riskyRings = 0;
        let readCount = 0;
        let readRisky = 0;
        let sentBack = 0;
        let adapted = 0;
        let missed = 0;
        let breaks = 0;
        let unreadRisky = 0;
        let approvedKnowing = 0;
        let endIn = null;                       // the third break shows itself before the lights go out

        let shakeTimer = 0;
        let feedbackText = '';
        let feedbackColor = '';
        let feedbackTimer = 0;

        let audio = null;
        let soundOn = true;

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

        function termRect(i) {
            return {
                x: TERM_X0 + (i % 2) * (TERM_W + TERM_GAP),
                y: TERM_Y + Math.floor(i / 2) * (TERM_H + TERM_GAP),
                w: TERM_W,
                h: TERM_H
            };
        }
        function clientRect(i) { return { x: 9 + i * 96, y: CLIENT_Y, w: 90, h: CLIENT_H }; }
        function inRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

        function workTime() { return Math.max(3500, rand(5000, 9000) - 2000 * progress()); }
        function ringWindow() { return Math.max(5000, 8000 - 3000 * progress()); }

        // ---------------------------------------------------------------- the bell
        function beep() {
            if (!soundOn || !audio) return;
            try {
                const now = audio.currentTime;
                const osc = audio.createOscillator();
                const gain = audio.createGain();
                osc.type = 'sine';
                osc.frequency.value = 880;
                gain.gain.setValueAtTime(0.0001, now);
                gain.gain.exponentialRampToValueAtTime(0.05, now + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
                osc.connect(gain);
                gain.connect(audio.destination);
                osc.start(now);
                osc.stop(now + 0.2);
            } catch (e) {
                // no sound, no matter
            }
        }

        function wakeAudio() {
            if (!audio) {
                try {
                    const AC = window.AudioContext || window.webkitAudioContext;
                    if (AC) audio = new AC();
                } catch (e) {
                    audio = null;
                }
            }
            if (audio && audio.state === 'suspended') {
                try {
                    const p = audio.resume();
                    if (p && p.catch) p.catch(function () {});
                } catch (e) {
                    // stays silent
                }
            }
        }

        // ---------------------------------------------------------------- the terminals
        function newChange() {
            const client = Math.floor(Math.random() * CLIENTS.length);
            // the risk never lands on the client who asked: it lands on another one
            const victim = (client + 1 + Math.floor(Math.random() * (CLIENTS.length - 1))) % CLIENTS.length;
            // the first rings carry nothing; after that about half do, more as the session goes on
            if (rings >= 3 && Math.random() < 0.45 + 0.2 * progress()) {
                const r = pick(RISKY);
                return { text: r.c, risk: r, client: client, victim: victim, back: '' };
            }
            return { text: pick(CLEAN), risk: null, client: client, victim: victim, back: '' };
        }

        function startWork(term, ms) {
            term.phase = 'working';
            term.t = ms;
            term.T = ms;
            term.change = null;
            term.read = false;
        }

        function startRing(term) {
            if (!term.change) term.change = newChange();
            term.phase = 'ringing';
            term.read = false;
            term.ringT = ringWindow();
            term.ringT0 = term.ringT;
            term.ringSeq = ++ringSeq;
            rings++;
            if (term.change.risk) riskyRings++;
            beep();
        }

        function current() {
            return selected >= 0 && terms[selected].phase === 'ringing' ? terms[selected] : null;
        }

        function oldestRinging() {
            let best = -1;
            for (let i = 0; i < terms.length; i++) {
                if (terms[i].phase === 'ringing' && (best < 0 || terms[i].ringSeq < terms[best].ringSeq)) best = i;
            }
            return best;
        }

        // ---------------------------------------------------------------- actions
        function select(i) {
            if (busy) { showFeedback('You are reading. The others keep ringing.', C_DARK); return; }
            if (terms[i].phase !== 'ringing') {
                showFeedback('T' + (i + 1) + ' is ' + terms[i].phase + '. It is not ringing.', C_DARK);
                return;
            }
            selected = i;
        }

        function read() {
            if (busy) { showFeedback('Still reading...', C_DARK); return; }
            const term = current();
            if (!term) { showFeedback('Nothing is ringing.', C_DARK); return; }
            if (term.read) { showFeedback('You already read this one.', C_DARK); return; }
            busy = { t: READ_MS, T: READ_MS, term: term };
        }

        function finishRead() {
            const term = busy.term;
            busy = null;
            if (term.phase !== 'ringing') return;
            term.read = true;
            readCount++;
            if (term.change.risk) {
                readRisky++;
                showFeedback('A risk, at ' + CLIENTS[term.change.victim] + '. ISO 27001 ' + term.change.risk.iso + '.', C_LIT);
            } else {
                showFeedback('No risk found.', C_GOOD);
            }
            // you read it: it does not stop ringing on you before you can answer
            term.ringT = Math.max(term.ringT, 3000);
            term.ringT0 = Math.max(term.ringT0, term.ringT);
        }

        function approve() {
            if (busy) { showFeedback('You are reading. Finish first.', C_DARK); return; }
            const term = current();
            if (!term) { showFeedback('Nothing is ringing.', C_DARK); return; }
            const ch = term.change;
            shipped++;
            if (ch.risk) {
                if (term.read) approvedKnowing++;
                else unreadRisky++;
                pending.push({ at: elapsed + rand(5000, 9000), client: ch.victim, risk: ch.risk, read: term.read });
            }
            showFeedback('Shipped to ' + CLIENTS[ch.client] + '.', C_GOOD);
            startWork(term, workTime());
            selected = -1;
        }

        function sendBack() {
            if (busy) { showFeedback('You are reading. Finish first.', C_DARK); return; }
            const term = current();
            if (!term) { showFeedback('Nothing is ringing.', C_DARK); return; }
            const ch = term.change;
            sentBack++;
            if (term.read && ch.risk) {
                adapted++;
                term.change = { text: ch.text, risk: null, client: ch.client, victim: ch.victim, back: 'adapted' };
                showFeedback('Sent back with the risk named. It comes back adapted.', C_BLUE_TEXT);
            } else if (term.read) {
                term.change = { text: ch.text, risk: null, client: ch.client, victim: ch.victim, back: 'again' };
                showFeedback('Sent back. There was no risk to fix.', C_DARK);
            } else {
                // it adapts everything except the risk you did not name
                term.change = { text: ch.text, risk: ch.risk, client: ch.client, victim: ch.victim, back: 'again' };
                showFeedback('Sent back unread. It will adapt something.', C_LIT);
            }
            term.phase = 'adapting';
            term.t = rand(4000, 5500);
            term.T = term.t;
            term.read = false;
            selected = -1;
        }

        function toggleSound() {
            soundOn = !soundOn;
            showFeedback('Bell sound ' + (soundOn ? 'on.' : 'off.'), C_DARK);
        }

        // ---------------------------------------------------------------- the loop
        function update(dt) {
            elapsed += dt;
            if (feedbackTimer > 0) feedbackTimer -= dt;
            if (shakeTimer > 0) shakeTimer -= dt;
            for (let c = 0; c < clientFlash.length; c++) if (clientFlash[c] > 0) clientFlash[c] -= dt;

            if (breaks >= MAX_BREAKS) {
                endIn = endIn === null ? 900 : endIn - dt;
                if (endIn <= 0) endGame(false);
                return;
            }

            if (busy) {
                busy.t -= dt;
                if (busy.t <= 0) finishRead();
            }

            for (let i = 0; i < terms.length; i++) {
                const term = terms[i];
                if (term.phase === 'working' || term.phase === 'adapting') {
                    term.t -= dt;
                    if (term.t <= 0) startRing(term);
                } else if (term.phase === 'ringing') {
                    if (busy && busy.term === term) continue;   // the one you are reading waits for you
                    term.ringT -= dt;
                    if (term.ringT <= 0) {
                        // the decision waits: the same change rings again in a while
                        missed++;
                        showFeedback('T' + (i + 1) + ' rang, and nobody answered. It will ring again.', C_LIT);
                        if (!term.change.back) term.change.back = 'waited';
                        term.phase = 'working';
                        term.t = rand(2500, 4000);
                        term.T = term.t;
                        term.read = false;
                        if (selected === i) selected = -1;
                    }
                }
            }

            // an approved risk reaches the client, some seconds later
            for (let k = pending.length - 1; k >= 0; k--) {
                if (elapsed >= pending[k].at) {
                    const b = pending[k];
                    pending.splice(k, 1);
                    breaks++;
                    clientBreaks[b.client]++;
                    clientFlash[b.client] = 2600;
                    shakeTimer = 450;
                    showFeedback(CLIENTS[b.client] + ': ' + b.risk.b + '.', C_RED, 2800);
                }
            }

            if (selected < 0 || terms[selected].phase !== 'ringing') selected = oldestRinging();

            if (breaks >= MAX_BREAKS) return;   // the third break wins over the clock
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
        function drawBar(x, y, w, frac, col) {
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(x, y, w, 3);
            ctx.fillStyle = col;
            ctx.fillRect(x, y, w * clamp(frac, 0, 1), 3);
        }

        function drawBell(x, y, col, swing) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(swing);
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(-6, 4);
            ctx.quadraticCurveTo(-6, -7, 0, -7);
            ctx.quadraticCurveTo(6, -7, 6, 4);
            ctx.closePath();
            ctx.fill();
            ctx.fillRect(-7, 3, 14, 2);
            ctx.beginPath();
            ctx.arc(0, 7, 1.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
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

            ctx.fillStyle = '#666';
            ctx.font = '8px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('bell ' + (soundOn ? 'on' : 'off') + ' (M)', W / 2 + 10, 27);

            ctx.textAlign = 'right';
            ctx.font = 'bold 11px Arial';
            ctx.fillStyle = shipped >= 10 ? C_GOOD : shipped >= 5 ? C_LIT : C_TEXT;
            ctx.fillText('Shipped: ' + shipped, W - 8, 28);
        }

        function drawTerminal(i) {
            const r = termRect(i);
            const term = terms[i];
            const ringing = term.phase === 'ringing';
            const sel = ringing && i === selected;
            const reading = busy && busy.term === term;

            ctx.fillStyle = C_GRID_HEAD;
            ctx.fillRect(r.x, r.y, r.w, r.h);
            if (ringing) {
                const pulse = 0.5 + 0.5 * Math.sin(elapsed / 110);
                ctx.fillStyle = 'rgba(244, 162, 97, ' + (0.06 + 0.12 * pulse).toFixed(3) + ')';
                ctx.fillRect(r.x, r.y, r.w, r.h);
            }
            ctx.strokeStyle = sel ? C_TEXT : ringing ? C_LIT : term.phase === 'adapting' ? C_BLUE : C_GRID;
            ctx.lineWidth = sel ? 2.5 : 1.5;
            ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);

            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillStyle = '#888';
            ctx.font = 'bold 8px Arial';
            ctx.fillText('T' + (i + 1), r.x + 6, r.y + 12);
            if (term.change && term.phase !== 'working') {
                ctx.textAlign = 'right';
                ctx.fillText(CLIENTS[term.change.client], r.x + r.w - (ringing ? 26 : 6), r.y + 12);
                ctx.textAlign = 'left';
            }

            const barY = r.y + r.h - 9;
            if (term.phase === 'working') {
                ctx.fillStyle = C_MURKY;
                ctx.font = '9px monospace';
                const dots = '...'.slice(0, 1 + (Math.floor(elapsed / 400) + i) % 3);
                ctx.fillText((term.change ? '$ waiting' : '$ working') + dots, r.x + 6, r.y + 30);
                ctx.fillStyle = term.change ? C_LIT : '#555';
                ctx.font = '7.5px Arial';
                ctx.fillText(term.change ? 'rang, nobody answered' : 'it rings when it needs you', r.x + 6, r.y + 43);
                drawBar(r.x + 6, barY, r.w - 12, 1 - term.t / term.T, '#3a3f46');
            } else if (term.phase === 'adapting') {
                ctx.fillStyle = C_BLUE_TEXT;
                ctx.font = '9px monospace';
                ctx.fillText('$ adapting...', r.x + 6, r.y + 30);
                ctx.font = '7.5px Arial';
                ctx.fillText(term.change.back === 'adapted' ? 'taking the risk out' : 'adapting something', r.x + 6, r.y + 43);
                drawBar(r.x + 6, barY, r.w - 12, 1 - term.t / term.T, C_BLUE);
            } else {
                drawBell(r.x + r.w - 13, r.y + 12, C_LIT, reading ? 0 : Math.sin(elapsed / 60) * 0.35);
                ctx.fillStyle = reading ? C_BLUE_TEXT : C_LIT;
                ctx.font = 'bold 9px Arial';
                ctx.fillText(reading ? 'you are reading...' : 'needs your decision', r.x + 6, r.y + 28);
                ctx.fillStyle = '#bbb';
                ctx.font = '8px Arial';
                ctx.fillText(clip(term.change.text, r.w - 12), r.x + 6, r.y + 41);
                const frac = clamp(term.ringT / term.ringT0, 0, 1);
                drawBar(r.x + 6, barY, r.w - 12, frac, frac < 0.3 ? C_RED : C_LIT);
            }
        }

        function drawPanel() {
            const term = current();
            ctx.fillStyle = C_GRID_HEAD;
            ctx.fillRect(9, PANEL_Y, W - 18, PANEL_H);
            ctx.strokeStyle = term ? C_LIT : C_GRID;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(9, PANEL_Y, W - 18, PANEL_H);
            ctx.textBaseline = 'alphabetic';
            const x = 15;
            const maxW = W - 30;

            if (!term) {
                ctx.fillStyle = '#555';
                ctx.font = 'italic 10px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('No terminal is ringing. They are working.', W / 2, PANEL_Y + PANEL_H / 2 + 4);
                return;
            }

            const i = terms.indexOf(term);
            const ch = term.change;
            ctx.textAlign = 'left';
            ctx.fillStyle = '#888';
            ctx.font = 'bold 8px Arial';
            ctx.fillText('T' + (i + 1) + ' ASKS  ·  FOR ' + CLIENTS[ch.client], x, PANEL_Y + 12);
            if (ch.back) {
                ctx.textAlign = 'right';
                ctx.font = 'italic 7.5px Arial';
                ctx.fillText(ch.back === 'waited' ? 'rang before' : 'back from adapting', W - 15, PANEL_Y + 12);
                ctx.textAlign = 'left';
            }

            ctx.fillStyle = C_TEXT;
            ctx.font = '9.5px Arial';
            const cl = wrapLines('Change: ' + ch.text, maxW).slice(0, 2);
            for (let k = 0; k < cl.length; k++) ctx.fillText(cl[k], x, PANEL_Y + 26 + k * 11);

            if (busy && busy.term === term) {
                ctx.fillStyle = C_BLUE_TEXT;
                ctx.font = 'italic 9px Arial';
                ctx.fillText('Reading the risk and the ISO line...', x, PANEL_Y + 56);
                ctx.fillStyle = C_BLUE_FILL;
                ctx.fillRect(x, PANEL_Y + 62, maxW * clamp(1 - busy.t / busy.T, 0, 1), 4);
            } else if (term.read && ch.risk) {
                ctx.fillStyle = C_RED;
                ctx.font = '8.5px Arial';
                const rl = wrapLines('Risk, at ' + CLIENTS[ch.victim] + ': ' + ch.risk.r, maxW).slice(0, 2);
                for (let k = 0; k < rl.length; k++) ctx.fillText(rl[k], x, PANEL_Y + 51 + k * 10);
                const iso = 'ISO 27001 ' + ch.risk.iso + '  ·  ' + ch.risk.name;
                ctx.fillStyle = C_BLUE_TEXT;
                fitText(iso, maxW, 8, 'bold');
                ctx.fillText(iso, x, PANEL_Y + 73);
            } else if (term.read) {
                ctx.fillStyle = C_GOOD;
                ctx.font = '9px Arial';
                ctx.fillText(ch.back === 'adapted' ? 'No risk left. It was adapted.' : 'No risk found. It does what it says.', x, PANEL_Y + 58);
            } else {
                ctx.fillStyle = C_MURKY;
                ctx.font = 'italic 8.5px Arial';
                ctx.fillText('Not read yet: the risk, the client it reaches, the ISO line.', x, PANEL_Y + 58);
            }

            const frac = clamp(term.ringT / term.ringT0, 0, 1);
            drawBar(x, PANEL_Y + PANEL_H - 6, maxW, frac, frac < 0.3 ? C_RED : C_LIT);
        }

        function drawClients() {
            for (let i = 0; i < CLIENTS.length; i++) {
                const r = clientRect(i);
                ctx.fillStyle = clientFlash[i] > 0 ? C_RED_FILL : C_GRID_HEAD;
                ctx.fillRect(r.x, r.y, r.w, r.h);
                ctx.strokeStyle = clientBreaks[i] > 0 ? C_RED : C_GRID;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
                ctx.textAlign = 'left';
                ctx.textBaseline = 'alphabetic';
                ctx.fillStyle = C_TEXT;
                ctx.font = 'bold 8px Arial';
                ctx.fillText(CLIENTS[i], r.x + 6, r.y + 11);
                ctx.font = '7.5px Arial';
                ctx.fillStyle = clientBreaks[i] > 0 ? C_RED : C_MURKY;
                ctx.fillText(clientBreaks[i] > 0 ? plural(clientBreaks[i], 'flow') + ' broken' : 'working as usual', r.x + 6, r.y + 22);
            }
        }

        function buttonDefs() {
            return [
                { key: 'R', label: 'READ', col: C_BLUE, text: C_BLUE_TEXT, x: 9, w: 90, act: read },
                { key: 'Y', label: 'APPROVE', col: C_GOOD, text: C_GOOD, x: 105, w: 90, act: approve },
                { key: 'B', label: 'SEND BACK', col: C_LIT, text: C_LIT, x: 201, w: 90, act: sendBack }
            ];
        }

        function drawButtons() {
            const defs = buttonDefs();
            const term = current();
            for (let i = 0; i < defs.length; i++) {
                const d = defs[i];
                let dim = !term || !!busy;
                if (i === 0 && term && term.read) dim = true;
                if (i === 0 && busy) {
                    ctx.fillStyle = C_BLUE_FILL;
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
                ctx.fillText(d.label, d.x + d.w / 2, BTN_Y + BTN_H / 2);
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
            const l1 = 'Shipped: ' + shipped + '   Read: ' + readCount + '   Sent back: ' + sentBack + '   Missed: ' + missed;
            fitText(l1, W - 16, 9.5);
            ctx.fillText(l1, 8, FOOT_Y);
            const l2 = 'Risky, approved unread: ' + unreadRisky + '   Broken: ' + Math.min(breaks, MAX_BREAKS) + '/' + MAX_BREAKS;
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
            for (let i = 0; i < terms.length; i++) drawTerminal(i);
            drawPanel();
            drawClients();
            drawButtons();
            ctx.restore();
            drawHeader();
            drawFooter();
            drawFeedback();

            updateDisplays();
            loopId = requestAnimationFrame(drawFrame);
        }

        function updateDisplays() {
            scoreEl.textContent = 'Shipped: ' + shipped;
            const b = Math.min(breaks, MAX_BREAKS);
            breaksEl.textContent = 'Broken: ' + b + '/' + MAX_BREAKS;
            breaksEl.style.color = b >= 2 ? '#e63946' : b >= 1 ? '#f4a261' : '#e9c46a';
        }

        function startGame() {
            if (running) return;
            wakeAudio();
            running = true;
            elapsed = 0;
            terms = [];
            for (let i = 0; i < N_TERMS; i++) {
                const term = { phase: 'working', t: 0, T: 1, change: null, read: false, ringT: 0, ringT0: 1, ringSeq: 0 };
                startWork(term, 1500 + i * 1800);
                terms.push(term);
            }
            selected = -1;
            busy = null;
            pending = [];
            clientBreaks = [0, 0, 0];
            clientFlash = [0, 0, 0];
            ringSeq = 0;
            shipped = 0;
            rings = 0;
            riskyRings = 0;
            readCount = 0;
            readRisky = 0;
            sentBack = 0;
            adapted = 0;
            missed = 0;
            breaks = 0;
            unreadRisky = 0;
            approvedKnowing = 0;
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

        // the four things: shipped, read the risk, nothing broke, answered
        function fourThings() {
            return [
                { label: 'SHIPPED', ok: shipped >= 10 },
                { label: 'READ THE RISK', ok: unreadRisky === 0 },
                { label: 'NOTHING BROKE', ok: breaks === 0 },
                { label: 'ANSWERED', ok: missed <= 2 }
            ];
        }

        function writeVerdict(won) {
            const unreadOnTheWay = pending.filter(function (p) { return !p.read; }).length;
            if (!won) {
                return { label: 'THREE BROKEN', msg: 'Three flows broke at your clients. You shipped ' + plural(shipped, 'change') + '; of the risky ones, you approved ' + unreadRisky + ' without reading.' };
            }
            if (breaks === 0 && shipped >= 10 && missed <= 2 && unreadRisky === 0) {
                return { label: 'WHEN IT RANG', msg: 'Nothing broke, and you read every risk you said yes to. ' + plural(shipped, 'change') + ' shipped, ' + adapted + ' adapted with the risk taken out.' };
            }
            if (unreadRisky >= 3) {
                return { label: 'EVERY TIME', msg: 'You approved ' + unreadRisky + ' risky changes without reading them.' + (unreadOnTheWay ? ' ' + unreadOnTheWay + ' of them had not reached a client yet when the session ended.' : '') + ' You had the final say, and you said it fast.' };
            }
            if (missed >= 4) {
                return { label: 'STILL RINGING', msg: plural(missed, 'ring') + ' nobody answered. Each one came back, still waiting for you.' };
            }
            if (readCount >= 10 && shipped <= 6) {
                return { label: 'TWO AND A HALF DAYS', msg: 'You read ' + readCount + ' changes and shipped ' + shipped + '. The reading is the slow part, and it is still yours to do.' };
            }
            if (adapted >= 3 && breaks <= 1) {
                return { label: 'THEIR WAY OF WORKING', msg: 'You sent ' + adapted + ' changes back with the risk named. Fewer shipped, and ' + (breaks === 0 ? 'the clients' : 'most of the clients') + ' kept working the way they were used to.' };
            }
            return { label: 'ALMOST', msg: plural(shipped, 'change') + ' shipped, ' + plural(breaks, 'flow') + ' broken, ' + missed + ' missed. Not enough, but close.' };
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
            ctx.fillText(won ? 'THE SESSION IS OVER' : 'THREE FLOWS BROKE', W / 2, 62);

            ctx.font = '15px Arial';
            ctx.fillText('Shipped: ' + shipped + ', broken: ' + Math.min(breaks, MAX_BREAKS) + ', missed: ' + missed, W / 2, 90);

            ctx.font = '11.5px Arial';
            ctx.fillStyle = '#aaa';
            const lines = [
                'Rings: ' + rings + ', ' + riskyRings + ' of them with a risk in them',
                'Read before deciding: ' + readCount + ', risks among them: ' + readRisky,
                'Risky, approved without reading: ' + unreadRisky + ', after reading: ' + approvedKnowing,
                'Sent back: ' + sentBack + ', adapted with the risk named: ' + adapted,
                'Still on their way to a client: ' + pending.length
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
            ctx.fillText('shipped, read the risk, nothing broke, answered', W / 2, 240);

            // the card the game fills in for you
            const good = verdict.label === 'WHEN IT RANG';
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
            ctx.fillText('When It Rings', W / 2, 52);

            ctx.fillStyle = '#aaa';
            const sub = 'Four terminals, three clients, and the final say is yours.';
            fitText(sub, W - 12, 11);
            ctx.fillText(sub, W / 2, 76);

            const legend = [
                { c: C_LIT, l: 'IT RINGS', t: 'a terminal needs your decision; miss it and it rings again later' },
                { c: C_BLUE, l: 'READ', t: 'the risk, the client it reaches, the ISO 27001 line, while others ring' },
                { c: C_GOOD, l: 'APPROVE', t: 'it ships; a risky change breaks another client later, read or not' },
                { c: C_RED, l: 'A BROKEN FLOW', t: 'their report, their import, their records; three end it' }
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

            // a small terminal, ringing, and the client it works for
            const tx = 46, ty = 240;
            ctx.fillStyle = 'rgba(244, 162, 97, 0.14)';
            ctx.fillRect(tx, ty, 120, 36);
            ctx.strokeStyle = C_LIT;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(tx + 0.5, ty + 0.5, 119, 35);
            drawBell(tx + 108, ty + 12, C_LIT, 0.25);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillStyle = C_LIT;
            ctx.font = 'bold 8.5px Arial';
            ctx.fillText('needs your decision', tx + 6, ty + 15);
            ctx.fillStyle = '#bbb';
            ctx.font = '7.5px Arial';
            ctx.fillText('renames a status...', tx + 6, ty + 28);
            ctx.save();
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = '#555';
            ctx.beginPath();
            ctx.moveTo(tx + 122, ty + 18);
            ctx.lineTo(tx + 150, ty + 18);
            ctx.stroke();
            ctx.restore();
            ctx.fillStyle = C_GRID_HEAD;
            ctx.fillRect(tx + 152, ty, 70, 36);
            ctx.strokeStyle = C_GRID;
            ctx.strokeRect(tx + 152.5, ty + 0.5, 69, 35);
            ctx.fillStyle = C_TEXT;
            ctx.font = 'bold 8px Arial';
            ctx.fillText('CLIENT B', tx + 158, ty + 14);
            ctx.fillStyle = C_MURKY;
            ctx.font = '7.5px Arial';
            ctx.fillText('working as usual', tx + 158, ty + 27);

            ctx.fillStyle = '#888';
            ctx.font = '10px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('1 to 4, or tap a terminal, to pick one that rings.', W / 2, H - 70);
            ctx.fillText('R reads, Y approves, B sends it back to adapt.', W / 2, H - 54);
            ctx.fillText('Send it back unread, and the risk stays in it.', W / 2, H - 38);
            ctx.fillText('M turns the bell sound on or off.', W / 2, H - 22);
        }

        // ---------------------------------------------------------------- input
        function handleKey(e) {
            if (!running || breaks >= MAX_BREAKS) return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;   // leave the browser's own shortcuts alone
            const k = e.key;
            if (k.length === 1 && k >= '1' && k <= '4') { select(Number(k) - 1); e.preventDefault(); }
            else if (k === 'r' || k === 'R') { read(); e.preventDefault(); }
            else if (k === 'y' || k === 'Y') { approve(); e.preventDefault(); }
            else if (k === 'b' || k === 'B') { sendBack(); e.preventDefault(); }
            else if (k === 'm' || k === 'M') { toggleSound(); e.preventDefault(); }
        }

        function pointerAt(clientX, clientY) {
            if (breaks >= MAX_BREAKS) return;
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
            for (let i = 0; i < terms.length; i++) {
                if (inRect(x, y, termRect(i))) { select(i); return; }
            }
            if (y >= PANEL_Y && y <= PANEL_Y + PANEL_H) { read(); return; }
            if (y >= 14 && y <= 32 && x >= W / 2 - 30 && x <= W / 2 + 50) toggleSound();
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
        document.addEventListener('DOMContentLoaded', initRing);
    } else {
        initRing();
    }
})();
