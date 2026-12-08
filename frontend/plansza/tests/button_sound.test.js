const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'events.js'), 'utf8');

function createPage(state = 'running') {
    const listeners = [];
    const contexts = [];
    class FakeAudioContext {
        constructor() {
            this.state = state;
            this.currentTime = 0;
            this.destination = {};
            this.started = 0;
            this.resumed = 0;
            contexts.push(this);
        }
        resume() {
            this.resumed++;
            this.state = 'running';
            return Promise.resolve();
        }
        createOscillator() {
            return {
                frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
                connect() {},
                disconnect() {},
                start: () => { this.started++; },
                stop() {},
            };
        }
        createGain() {
            return {
                gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
                connect() {},
                disconnect() {},
            };
        }
    }
    const context = {
        window: { AudioContext: FakeAudioContext },
        document: { addEventListener(type, handler, capture) { if (capture) listeners.push(handler); } },
        console,
    };
    vm.runInNewContext(source, context);
    return {
        contexts, context,
        click(button) {
            listeners[0]({ target: { closest: () => button } });
        },
    };
}

test('button clicks play a sound and reuse the audio context', () => {
    const page = createPage();
    const button = { matches: () => false };
    page.click(button);
    page.click(button);
    assert.equal(page.contexts.length, 1);
    assert.equal(page.contexts[0].started, 2);
});

test('non-buttons and disabled buttons do not play a sound', () => {
    const page = createPage();
    page.click(null);
    page.click({ matches: () => true });
    assert.equal(page.contexts.length, 0);
});

test('a suspended audio context resumes before playing', async () => {
    const page = createPage('suspended');
    page.click({ matches: () => false });
    await Promise.resolve();
    assert.equal(page.contexts[0].resumed, 1);
    assert.equal(page.contexts[0].started, 1);
});

test('mute silences button clicks and cancels sounds waiting for resume', async () => {
    const page = createPage('suspended');
    const button = { matches: () => false };
    page.click(button);
    page.context.setBoardSoundMuted(true);
    await Promise.resolve();
    page.click(button);
    assert.equal(page.contexts[0].started, 0);
    page.context.setBoardSoundMuted(false);
    page.click(button);
    assert.equal(page.contexts[0].started, 1);
});

test('the mute button itself is silent', () => {
    const page = createPage();
    page.click({ id: 'music-mute-toggle', matches: () => false });
    assert.equal(page.contexts.length, 0);
});
