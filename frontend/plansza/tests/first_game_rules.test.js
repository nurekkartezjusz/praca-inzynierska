const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync(
    path.join(__dirname, '..', 'script.js'),
    'utf8',
);

function createRulesPage({
    token = null,
    gamesPlayed = 0,
    storage = new Map(),
} = {}) {
    const requests = [];
    const elements = {
        'first-game-rules-overlay': { hidden: true },
        'first-game-rules-loading': { hidden: false },
        'first-game-rules-content': { hidden: true },
        'first-game-rules-status': { textContent: '' },
        'first-game-rules-frame': {
            source: null,
            getAttribute(name) { return name === 'src' ? this.source : null; },
            setAttribute(name, value) { if (name === 'src') this.source = value; },
        },
        'first-game-rules-continue': {
            handlers: {},
            addEventListener(type, callback) { this.handlers[type] = callback; },
            focus() {},
        },
    };
    const bodyClasses = new Set();
    const context = {
        console: { log() {}, warn() {}, error() {} },
        document: {
            readyState: 'loading',
            addEventListener() {},
            getElementById(id) { return elements[id] || null; },
            querySelector() { return null; },
            body: {
                classList: {
                    add(name) { bodyClasses.add(name); },
                    remove(name) { bodyClasses.delete(name); },
                },
            },
        },
        localStorage: {
            getItem(key) { return storage.has(key) ? storage.get(key) : null; },
            setItem(key, value) { storage.set(key, value); },
        },
        fetch(url, options) {
            requests.push({ url, options });
            return Promise.resolve({
                ok: true,
                json() {
                    return Promise.resolve({
                        show_rules: gamesPlayed === 0,
                    });
                },
            });
        },
        window: {},
    };
    if (token) context.localStorage.setItem('access_token', token);

    vm.createContext(context);
    vm.runInContext(script, context);

    return { bodyClasses, context, elements, requests, storage };
}

test('guest sees the rules once and the acknowledgement is saved', () => {
    const page = createRulesPage();

    page.context.initFirstGameRules();
    assert.equal(page.elements['first-game-rules-overlay'].hidden, false);
    assert.equal(page.elements['first-game-rules-content'].hidden, false);
    assert.equal(
        page.elements['first-game-rules-frame'].source,
        '../zasady/zasady.html?first-game=1',
    );

    page.elements['first-game-rules-continue'].handlers.click();
    assert.equal(page.elements['first-game-rules-overlay'].hidden, true);
    assert.equal(page.storage.get('firstGameRulesSeen:guest'), '1');
    assert.equal(page.bodyClasses.has('first-game-rules-open'), false);
});

test('new authenticated player sees the rules after the status check', async () => {
    const page = createRulesPage({ token: 'token' });

    page.context.initFirstGameRules();
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(page.elements['first-game-rules-overlay'].hidden, false);
    assert.equal(page.elements['first-game-rules-content'].hidden, false);
});

test('authenticated player with completed games skips the rules', async () => {
    const page = createRulesPage({
        token: 'token',
        gamesPlayed: 1,
    });

    page.context.initFirstGameRules();
    assert.equal(page.elements['first-game-rules-overlay'].hidden, true);
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(page.elements['first-game-rules-overlay'].hidden, true);
    assert.equal(page.elements['first-game-rules-frame'].source, null);
});

test('authenticated player acknowledgement is saved by the server', async () => {
    const page = createRulesPage({ token: 'token' });

    page.context.initFirstGameRules();
    await new Promise(resolve => setImmediate(resolve));
    await page.elements['first-game-rules-continue'].handlers.click();

    assert.equal(page.elements['first-game-rules-overlay'].hidden, true);
    assert.equal(
        page.requests.some(request => (
            request.url === '/api/rules-seen' && request.options.method === 'POST'
        )),
        true,
    );
});
