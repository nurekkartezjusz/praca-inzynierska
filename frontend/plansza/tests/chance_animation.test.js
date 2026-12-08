const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'multiplayer.js'), 'utf8');

function createGame(lottie) {
    const timers = new Map();
    const messages = [];
    const cards = [];
    const errors = [];
    const containers = [];
    let timerId = 0;
    const context = {
        console: { error(...args) { errors.push(args); } },
        document: {
            body: { appendChild() {} },
            querySelector(selector) {
                if (selector === '.c15') {
                    return { getBoundingClientRect() { return { left: 100, top: 200, width: 70, height: 60 }; } };
                }
                if (selector === '.c56') {
                    return { getBoundingClientRect() { return { left: 300, top: 400, width: 60, height: 80 }; } };
                }
                return null;
            },
            createElement() {
                const container = { style: {}, setAttribute() {}, remove() { this.removed = true; } };
                containers.push(container);
                return container;
            },
        },
        window: { animateDiceCard(message) { cards.push(message); } },
        setTimeout(callback, delay) {
            const id = ++timerId;
            timers.set(id, { callback, delay });
            return id;
        },
        clearTimeout(id) { timers.delete(id); },
        showMsg(message) { messages.push(message); },
        myPlayerId: 0,
        gameState: { players: [{ id: 0 }, { id: 1 }] },
        gameSessionVersion: 0,
    };
    if (lottie) context.lottie = lottie;
    vm.createContext(context);
    vm.runInContext(source, context);
    context.mpApplyState = msg => { context.appliedVersion = msg.version; };

    function enqueueChance(playerId = 0, position) {
        const players = [{ id: 0, name: 'A', pos: 15 }, { id: 1, name: 'B', pos: 56 }];
        if (position !== undefined) players[playerId].pos = position;
        context.mpEnqueueState({
            version: 1,
            state: { players },
            events: [{ type: 'chance_card', player_id: playerId, message: 'Efekt Szansy' }],
        });
    }

    function runTimer(delay) {
        const entry = [...timers.entries()].find(([, timer]) => timer.delay === delay);
        assert.ok(entry, `No timer with delay ${delay}`);
        timers.delete(entry[0]);
        entry[1].callback();
    }

    return { context, timers, messages, cards, errors, containers, enqueueChance, runTimer };
}

function fakeLottie() {
    const listeners = {};
    const player = {
        addEventListener(type, callback) { listeners[type] = callback; },
        destroy() { this.destroyed = true; },
    };
    return {
        listeners,
        player,
        loadAnimation(options) {
            this.options = options;
            return player;
        },
    };
}

test('chance animation finishes before the effect card and state update', () => {
    const lottie = fakeLottie();
    const game = createGame(lottie);
    game.enqueueChance();
    assert.equal(lottie.options.path, '/plansza/szansa.json');
    assert.equal(game.containers[0].style.left, '135px');
    assert.equal(game.containers[0].style.top, '230px');
    assert.equal(game.context.mpProcessing, true);
    assert.equal(game.messages.length, 0);
    assert.equal(game.cards.length, 0);
    lottie.listeners.complete();
    assert.deepEqual(game.messages, ['Efekt Szansy']);
    assert.deepEqual(game.cards, ['Efekt Szansy']);
    assert.equal(game.context.mpProcessing, true);
    assert.equal(lottie.player.destroyed, true);
    assert.equal(game.containers[0].removed, true);
    game.runTimer(1800);
    assert.equal(game.context.appliedVersion, 1);
    assert.equal(game.context.mpProcessing, false);
});

test('animation is visible for another player without showing their private card', () => {
    const lottie = fakeLottie();
    const game = createGame(lottie);
    game.enqueueChance(1);
    assert.equal(game.containers[0].style.left, '330px');
    assert.equal(game.containers[0].style.top, '440px');
    assert.equal(game.messages.length, 0);
    lottie.listeners.complete();
    assert.deepEqual(game.messages, ['Efekt Szansy']);
    assert.equal(game.cards.length, 0);
    game.runTimer(1800);
    assert.equal(game.context.mpProcessing, false);
});

test('a missing board cell skips the animation without blocking the game', () => {
    const game = createGame(fakeLottie());
    game.enqueueChance(0, 999);
    assert.equal(game.containers.length, 0);
    assert.ok(game.errors.length > 0);
    assert.deepEqual(game.cards, ['Efekt Szansy']);
    game.runTimer(1800);
    assert.equal(game.context.mpProcessing, false);
});

test('missing or failed animation does not block the card or subsequent state', () => {
    for (const mode of ['missing', 'throws', 'data_failed', 'timeout']) {
        const lottie = mode === 'missing' ? undefined : fakeLottie();
        if (mode === 'throws') lottie.loadAnimation = () => { throw new Error('failed'); };
        const game = createGame(lottie);
        game.enqueueChance();
        if (mode === 'data_failed') lottie.listeners.data_failed();
        if (mode === 'timeout') game.runTimer(8000);
        assert.ok(game.errors.length > 0, mode);
        assert.deepEqual(game.cards, ['Efekt Szansy'], mode);
        assert.equal(game.containers[0].removed, true, mode);
        game.runTimer(1800);
        assert.equal(game.context.mpProcessing, false, mode);
        if (mode === 'timeout') lottie.listeners.complete();
        assert.equal(game.cards.length, 1, mode);
    }
});
