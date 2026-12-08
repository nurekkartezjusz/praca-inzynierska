const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function createPage(search = '') {
    const callbacks = [];
    const elements = new Map();
    const sockets = [];
    const clearedTimers = [];

    function element(id) {
        if (!elements.has(id)) {
            const handlers = {};
            elements.set(id, {
                handlers,
                style: {},
                classList: { add() {}, remove() {}, contains() { return false; } },
                addEventListener(type, handler) { handlers[type] = handler; },
            });
        }
        return elements.get(id);
    }

    class FakeWebSocket {
        static CONNECTING = 0;
        static OPEN = 1;
        static CLOSED = 3;

        constructor(url) {
            this.url = url;
            this.readyState = FakeWebSocket.CONNECTING;
            this.sent = [];
            sockets.push(this);
        }

        send(message) {
            this.sent.push(JSON.parse(message));
        }

        open() {
            this.readyState = FakeWebSocket.OPEN;
            this.onopen();
        }
    }

    const context = {
        URLSearchParams,
        WebSocket: FakeWebSocket,
        console: { log() {}, warn() {}, error() {} },
        document: {
            readyState: 'loading',
            title: 'Plansza',
            body: element('body'),
            addEventListener(type, callback) {
                if (type === 'DOMContentLoaded') callbacks.push(callback);
            },
            getElementById: element,
            querySelector(selector) { return selector === '.board' ? null : element(selector); },
        },
        localStorage: { getItem(key) { return key === 'access_token' ? 'token' : null; } },
        window: {
            location: { search, protocol: 'http:', host: 'localhost:8000' },
            history: { replaceState() {} },
        },
        setInterval() { return 1; },
        clearInterval() {},
        clearTimeout(id) { clearedTimers.push(id); },
        setTimeout() { return 1; },
        alert(message) { throw new Error(message); },
    };

    vm.createContext(context);
    vm.runInContext(source, context);
    context.isTokenExpired = () => false;
    context.startIncomingPoll = () => {};
    context.checkPendingOutgoing = () => {};
    context.renderLobby = () => {};
    context.updateMyPlayerSlot = () => {};
    context.showMsg = () => {};
    const botGames = [];
    context.startBotGame = klass => botGames.push(klass);
    const setupAfkReturn = callbacks.find(callback => callback.toString().includes('afk-return-btn'));
    assert.ok(setupAfkReturn);
    setupAfkReturn();
    const setup = callbacks.find(callback => callback.toString().includes('var inviteAcceptedId'));
    assert.ok(setup);
    setup();

    return { context, element, sockets, botGames, clearedTimers };
}

function selectClass(page) {
    page.element('btn-sportowiec').handlers.click();
    page.element('confirmYes').handlers.click();
}

test('accepted invitation selects a class in the multiplayer room, not a bot game', () => {
    const page = createPage('?invite_accepted=42');
    const socket = page.sockets[0];
    assert.ok(socket);
    socket.open();
    socket.onmessage({ data: JSON.stringify({
        type: 'system',
        player_id: 1,
        username: 'Invited',
        host_id: 10,
        players: [{ id: 0, user_id: 10, username: 'Host' }, { id: 1, user_id: 11, username: 'Invited' }],
        has_saved_session: false,
    }) });
    selectClass(page);

    assert.equal(page.context.isMultiplayer, true);
    assert.equal(page.context.multiplayerInvitationId, '42');
    assert.equal(page.botGames.length, 0);
    assert.ok(socket.sent.some(message => message.type === 'select_class' && message.class === 'sportowiec'));
});

test('accepting an incoming invitation switches from bot mode to the invited room', async () => {
    const page = createPage();
    page.context.isBotGame = true;
    page.context.pendingIncomingId = 42;
    page.context.fetch = async () => ({ ok: true, json: async () => ({ room_id: 77, inviter: 'Host' }) });

    page.element('inc-accept').handlers.click();
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(page.context.isBotGame, false);
    assert.equal(page.context.isMultiplayer, true);
    assert.equal(page.context.multiplayerInvitationId, 77);
    assert.match(page.sockets[0].url, /\/ws\/game\/77\?/);
});

test('choosing a bot still starts a bot game', () => {
    const page = createPage();
    page.element('bot-choice-btn').handlers.click();
    selectClass(page);
    assert.deepEqual(page.botGames, ['sportowiec']);
    assert.equal(page.sockets.length, 0);
});

test('connecting cancels an already scheduled reconnect', () => {
    const page = createPage();
    page.context.wsReconnectTimer = 123;
    page.context.connectWebSocket(42);
    assert.deepEqual(page.clearedTimers, [123]);
    assert.equal(page.context.wsReconnectTimer, null);
});

test('AFK disconnection waits for a deliberate return to the same multiplayer room', () => {
    const page = createPage('?invite_accepted=42');
    const originalSocket = page.sockets[0];
    originalSocket.open();
    originalSocket.onclose({ code: 4001 });
    page.context.connectWebSocket('42');
    assert.equal(page.sockets.length, 1);
    assert.equal(page.element('afk-return-btn').hidden, false);

    page.element('afk-return-btn').handlers.click();
    const returningSocket = page.sockets[1];
    returningSocket.open();
    assert.match(returningSocket.url, /\/ws\/game\/42\?/);
    assert.ok(returningSocket.sent.some(message => message.type === 'rejoin_game'));
    assert.equal(page.context.isMultiplayer, true);
});
