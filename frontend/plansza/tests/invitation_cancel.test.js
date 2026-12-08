const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function createPage() {
    const callbacks = [];
    const elements = new Map();
    const alerts = [];
    const toasts = [];
    const refreshes = [];

    function element() {
        const classes = new Set();
        return {
            children: [],
            style: {},
            dataset: {},
            handlers: {},
            classList: {
                add(value) { classes.add(value); },
                remove(value) { classes.delete(value); },
                contains(value) { return classes.has(value); },
            },
            appendChild(child) { this.children.push(child); },
            append(...children) { this.children.push(...children); },
            replaceChildren() { this.children = []; },
            addEventListener(type, handler) { this.handlers[type] = handler; },
            setAttribute(name, value) { this[name] = value; },
            remove() {},
        };
    }

    function byId(id) {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
    }

    const context = {
        URLSearchParams,
        console: { log() {}, warn() {}, error() {} },
        document: {
            title: 'Plansza',
            body: element(),
            addEventListener(type, callback) {
                if (type === 'DOMContentLoaded') callbacks.push(callback);
            },
            getElementById: byId,
            createElement: element,
            querySelector(selector) { return selector === '.board' ? null : element(); },
        },
        localStorage: { getItem() { return 'token'; } },
        window: { location: { search: '' }, history: { replaceState() {} } },
        setInterval() { return 1; },
        clearInterval() {},
        setTimeout() { return 1; },
        clearTimeout() {},
        alert(message) { alerts.push(message); },
    };
    vm.createContext(context);
    vm.runInContext(source, context);
    context.startIncomingPoll = () => {};
    context.checkPendingOutgoing = () => {};
    context.refreshLobby = () => refreshes.push(true);
    context.showCancelToast = message => toasts.push(message);
    callbacks.find(callback => callback.toString().includes('var inviteAcceptedId'))();
    return { context, byId, alerts, toasts, refreshes };
}

function response(ok, data, status = ok ? 200 : 400) {
    return { ok, status, json: async () => data };
}

function flush() {
    return new Promise(resolve => setImmediate(resolve));
}

test('host cancels the chosen invitation without closing the room', async () => {
    const page = createPage();
    const requests = [];
    page.context.isRoomHost = true;
    page.context.multiplayerInvitationId = 10;
    page.context.pendingInvitationId = 10;
    page.context.roomPlayers = [{ user_id: 1, username: 'Host' }];
    page.context.fetch = async (url, options) => {
        requests.push({ url, method: options.method });
        return response(true, { message: 'Zaproszenie anulowane' });
    };
    page.context.renderLobby([
        { id: 10, username: 'Pierwszy' },
        { id: 11, username: 'Drugi' },
    ]);
    const rows = page.byId('lobby-roster').children;
    assert.equal(rows[1].children[1].textContent, 'Anuluj');
    rows[2].children[1].handlers.click();
    await flush();
    assert.deepEqual(requests, [{ url: '/api/game-invitations/cancel/11', method: 'POST' }]);
    assert.equal(page.context.pendingInvitationId, 10);
    assert.equal(page.context.multiplayerInvitationId, 10);
    assert.equal(page.refreshes.length, 1);
    assert.equal(page.toasts.length, 1);
    page.context.isRoomHost = false;
    page.context.renderLobby([{ id: 11, username: 'Drugi' }]);
    assert.equal(page.byId('lobby-roster').children[1].children.length, 1);
});

test('failed cancellation keeps the invitation and reports the error', async () => {
    const page = createPage();
    page.context.isRoomHost = true;
    page.context.multiplayerInvitationId = 10;
    page.context.pendingInvitationId = 10;
    page.context.fetch = async () => response(false, { detail: 'Zaproszenie nie jest już aktywne' });
    await page.context.cancelInvitation(10);
    assert.equal(page.context.pendingInvitationId, 10);
    assert.match(page.alerts[0], /nie jest już aktywne/);
    assert.equal(page.toasts.length, 0);
    assert.equal(page.refreshes.length, 1);
});

test('recipient sees cancellation and cannot join on a rejected acceptance', async () => {
    const page = createPage();
    page.context.pendingIncomingId = 10;
    page.byId('inc-modal').classList.add('show');
    page.context.fetch = async () => response(true, []);
    page.context.checkIncoming();
    await flush();
    assert.equal(page.context.pendingIncomingId, null);
    assert.equal(page.byId('inc-modal').classList.contains('show'), false);
    assert.equal(page.toasts.length, 1);

    page.context.pendingIncomingId = 10;
    page.byId('inc-modal').classList.add('show');
    let connected = false;
    page.context.connectWebSocket = () => { connected = true; };
    page.context.fetch = async () => response(false, { detail: 'Zaproszenie nie jest już aktywne' });
    page.byId('inc-accept').handlers.click();
    await flush();
    assert.equal(connected, false);
    assert.equal(page.context.pendingIncomingId, null);
    assert.match(page.alerts[0], /nie jest już aktywne/);
});

test('a stale poll cannot reopen an invitation after it is accepted', async () => {
    const page = createPage();
    let resolvePoll;
    page.context.pendingIncomingId = 10;
    page.byId('inc-modal').classList.add('show');
    page.context.connectWebSocket = () => {};
    page.context.fetch = url => {
        if (url.endsWith('/received')) return new Promise(resolve => { resolvePoll = resolve; });
        return Promise.resolve(response(true, { room_id: 10, inviter: 'Host' }));
    };
    page.context.checkIncoming();
    page.byId('inc-accept').handlers.click();
    await flush();
    resolvePoll(response(true, [{ id: 10, game_type: 'wielka-studencka-batalla', inviter: { username: 'Host' } }]));
    await flush();
    assert.equal(page.context.pendingIncomingId, null);
    assert.equal(page.byId('inc-modal').classList.contains('show'), false);
});
