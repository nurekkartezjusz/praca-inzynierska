const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const boardDir = path.join(__dirname, '..');
const script = fs.readFileSync(path.join(boardDir, 'script.js'), 'utf8');
const multiplayer = fs.readFileSync(path.join(boardDir, 'multiplayer.js'), 'utf8');

function createGame(lottie, tokenScale) {
    tokenScale = tokenScale || 1;
    const animations = [];
    const containers = [];
    const errors = [];
    const movingTokens = [];
    const rect = { left: 10, top: 20, width: 30 * tokenScale, height: 30 * tokenScale };

    function movingToken() {
        const clone = {
            classes: [],
            style: {},
            classList: {
                remove() {},
                add(name) { clone.classes.push(name); },
            },
            remove() {},
            animate(keyframes, options) {
                const animation = { keyframes, options, cancel() {} };
                animations.push(animation);
                return animation;
            },
        };
        movingTokens.push(clone);
        return clone;
    }

    const token = {
        style: {},
        offsetWidth: 30,
        offsetHeight: 30,
        closest() { return null; },
        getBoundingClientRect() { return rect; },
        cloneNode: movingToken,
    };
    const cell = {
        appendChild() {},
        getBoundingClientRect() { return rect; },
    };
    const context = {
        console: { log() {}, warn() {}, error(...args) { errors.push(args); } },
        document: {
            addEventListener() {},
            querySelector(selector) {
                if (selector === '.player-token-1') return token;
                if (selector === '.c83' || selector === '.c82') return cell;
                return null;
            },
            createElement() {
                const element = { style: {}, remove() { this.removed = true; } };
                containers.push(element);
                return element;
            },
            body: { appendChild() {} },
        },
        window: {},
        localStorage: { getItem() { return null; } },
        setTimeout() { return 1; },
        clearTimeout() {},
        setInterval() { return 1; },
        clearInterval() {},
    };
    if (lottie) context.lottie = lottie;
    vm.createContext(context);
    vm.runInContext(script, context);
    vm.runInContext(multiplayer, context);
    context.gameState = { players: [{ id: 0, pos: 84 }] };
    context.gameSessionVersion = 0;
    context.mpApplyState = message => {
        context.gameSessionVersion = message.version;
        context.appliedVersion = message.version;
    };

    function playMove() {
        context.mpEnqueueState({
            version: 1,
            state: { players: [{ id: 0 }] },
            events: [{ type: 'moved', player_id: 0, path: [83, 82] }],
        });
        context.mpEnqueueState({ version: 2, state: { players: [{ id: 0 }] }, events: [] });
        animations[0].onfinish();
        animations[2].onfinish();
    }

    return { context, containers, errors, movingTokens, animations, playMove };
}

test('board loads the local Lottie library before the game script', () => {
    const html = fs.readFileSync(path.join(boardDir, 'index.html'), 'utf8');
    const lottieIndex = html.indexOf('<script src="lottie.min.js"></script>');
    const gameIndex = html.indexOf('<script src="script.js"></script>');
    assert.ok(lottieIndex !== -1 && gameIndex > lottieIndex);
});

test('floor change animates the black token shadow and shows fireworks', () => {
    let options;
    const listeners = {};
    let destroyed = false;
    const page = createGame({
        loadAnimation(value) {
            options = value;
            return {
                addEventListener(type, callback) { listeners[type] = callback; },
                destroy() { destroyed = true; },
            };
        },
    });
    page.playMove();
    assert.equal(page.movingTokens[1].style.filter, 'brightness(0)');
    assert.equal(page.movingTokens[1].style.opacity, '0.75');
    assert.equal(page.movingTokens[1].style.zIndex, '5999');
    assert.equal(page.movingTokens[0].style.filter, 'none');
    assert.equal(page.animations[1].keyframes[1].left, '12px');
    assert.equal(page.animations[1].keyframes[1].top, '22px');
    assert.equal(page.animations[1].options.duration, page.animations[0].options.duration);
    assert.equal(options.path, '/plansza/fireworks.json');
    assert.equal(page.context.appliedVersion, 2);
    assert.equal(page.context.mpProcessing, false);
    assert.equal(page.context.isPlayerMoving, false);
    listeners.complete();
    assert.equal(destroyed, true);
    assert.equal(page.containers[0].removed, true);
});

test('shadow offset scales with the board zoom', () => {
    const page = createGame(undefined, 3);
    page.playMove();
    assert.equal(page.movingTokens[1].style.left, '16px');
    assert.equal(page.movingTokens[1].style.top, '26px');
    assert.equal(page.animations[1].keyframes[1].left, '16px');
    assert.equal(page.animations[1].keyframes[1].top, '26px');
});

test('failed animation data is reported and removed without interrupting play', () => {
    const listeners = {};
    let destroyed = false;
    const page = createGame({
        loadAnimation() {
            return {
                addEventListener(type, callback) { listeners[type] = callback; },
                destroy() { destroyed = true; },
            };
        },
    });
    page.playMove();
    listeners.data_failed();
    assert.equal(page.context.appliedVersion, 2);
    assert.equal(destroyed, true);
    assert.equal(page.containers[0].removed, true);
    assert.ok(page.errors.length > 0);
});

test('missing or broken Lottie does not block movement or the multiplayer queue', () => {
    for (const lottie of [undefined, { loadAnimation() { throw new Error('Lottie failed'); } }]) {
        const page = createGame(lottie);
        page.playMove();
        assert.equal(page.context.appliedVersion, 2);
        assert.equal(page.context.mpProcessing, false);
        assert.equal(page.context.isPlayerMoving, false);
        assert.ok(page.errors.length > 0);
        assert.ok(page.containers.every(container => container.removed));
    }
});
