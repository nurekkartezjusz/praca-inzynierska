const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'music.js'), 'utf8');

function createPage() {
    const elements = {};
    for (const id of ['music-player', 'music-toggle', 'music-panel-toggle', 'music-play-toggle', 'music-mute-toggle', 'music-player-status']) {
        elements[id] = {
            hidden: id === 'music-player',
            disabled: false,
            textContent: '',
            attributes: {},
            handlers: {},
            addEventListener(type, handler) { this.handlers[type] = handler; },
            setAttribute(name, value) { this.attributes[name] = value; },
        };
    }

    let ready;
    let options;
    let state = -1;
    let muted = false;
    let playCalls = 0;
    let pauseCalls = 0;
    let soundMuted = false;
    const timers = new Map();
    let nextTimer = 1;
    const scripts = [];
    const context = {
        window: {},
        setTimeout(callback, delay) {
            const id = nextTimer++;
            timers.set(id, { callback, delay });
            return id;
        },
        clearTimeout(id) { timers.delete(id); },
        setBoardSoundMuted(value) { soundMuted = value; },
        document: {
            addEventListener(type, handler) { if (type === 'DOMContentLoaded') ready = handler; },
            getElementById(id) { return elements[id]; },
            createElement() { return {}; },
            head: { appendChild(script) { scripts.push(script); } },
        },
        YT: {
            PlayerState: { PLAYING: 1, PAUSED: 2, BUFFERING: 3, ENDED: 0, CUED: 5 },
            Player: function(id, playerOptions) {
                options = playerOptions;
                this.getPlayerState = () => state;
                this.playVideo = () => { playCalls++; };
                this.pauseVideo = () => { pauseCalls++; };
                this.mute = () => { muted = true; };
                this.unMute = () => { muted = false; };
                this.isMuted = () => muted;
            },
        },
    };
    vm.runInNewContext(source, context);
    ready();

    return {
        context, elements, scripts,
        click(id) { elements[id].handlers.click(); },
        loadPlayer() { context.window.onYouTubeIframeAPIReady(); options.events.onReady(); },
        setState(value) { state = value; options.events.onStateChange({ data: value }); },
        autoplayBlocked() { options.events.onAutoplayBlocked(); },
        runTimers() {
            for (const [id, timer] of timers) {
                timers.delete(id);
                timer.callback();
            }
        },
        get timers() { return [...timers.values()]; },
        get playCalls() { return playCalls; },
        get pauseCalls() { return pauseCalls; },
        get muted() { return muted; },
        get soundMuted() { return soundMuted; },
    };
}

test('game start loads the playlist and requests playback only once', () => {
    const page = createPage();
    page.context.window.startBoardMusic();
    assert.equal(page.elements['music-player'].hidden, true);
    assert.equal(page.scripts.length, 1);
    page.context.window.startBoardMusic();
    page.loadPlayer();
    assert.equal(page.playCalls, 1);

    page.setState(page.context.YT.PlayerState.PLAYING);
    assert.equal(page.timers[0].delay, 1000);
    page.runTimers();
    assert.equal(page.elements['music-player'].hidden, true);
    assert.equal(page.elements['music-panel-toggle'].attributes['aria-expanded'], 'false');
    page.click('music-toggle');
    page.setState(page.context.YT.PlayerState.PAUSED);
    page.context.window.startBoardMusic();
    assert.equal(page.pauseCalls, 1);
    assert.equal(page.playCalls, 1);
    page.click('music-toggle');
    assert.equal(page.playCalls, 2);
});

test('mute can be selected before the player loads and toggled afterwards', () => {
    const page = createPage();
    page.click('music-mute-toggle');
    assert.equal(page.elements['music-mute-toggle'].attributes['aria-pressed'], 'true');
    assert.equal(page.soundMuted, true);
    page.context.window.startBoardMusic();
    page.loadPlayer();
    assert.equal(page.muted, true);
    page.click('music-mute-toggle');
    assert.equal(page.muted, false);
    assert.equal(page.soundMuted, false);
    assert.equal(page.elements['music-mute-toggle'].attributes['aria-pressed'], 'false');
    page.click('music-mute-toggle');
    assert.equal(page.muted, true);
});

test('blocked autoplay prompts the user to start playback', () => {
    const page = createPage();
    page.context.window.startBoardMusic();
    page.loadPlayer();
    page.autoplayBlocked();
    page.runTimers();
    assert.equal(page.elements['music-player'].hidden, false);
    assert.equal(page.elements['music-play-toggle'].disabled, false);
    assert.match(page.elements['music-player-status'].textContent, /zablokowała/);
    page.click('music-toggle');
    assert.equal(page.playCalls, 2);
});

test('manual panel interaction cancels automatic hiding', () => {
    const page = createPage();
    page.context.window.startBoardMusic();
    page.loadPlayer();
    page.setState(page.context.YT.PlayerState.PLAYING);
    page.click('music-panel-toggle');
    page.click('music-panel-toggle');
    page.click('music-panel-toggle');
    page.runTimers();
    assert.equal(page.elements['music-player'].hidden, false);
});

test('manual panel interaction while loading cancels automatic hiding', () => {
    const page = createPage();
    page.context.window.startBoardMusic();
    page.click('music-panel-toggle');
    page.loadPlayer();
    page.setState(page.context.YT.PlayerState.PLAYING);
    page.runTimers();
    assert.equal(page.elements['music-player'].hidden, false);
});

test('starting the game does not resume a playlist paused by the user', () => {
    const page = createPage();
    page.click('music-panel-toggle');
    page.loadPlayer();
    page.setState(page.context.YT.PlayerState.PAUSED);
    page.context.window.startBoardMusic();
    assert.equal(page.playCalls, 0);
});

test('the music button can cancel pending autoplay while the player loads', () => {
    const page = createPage();
    page.context.window.startBoardMusic();
    page.click('music-toggle');
    page.loadPlayer();
    assert.equal(page.playCalls, 0);
    page.click('music-toggle');
    assert.equal(page.playCalls, 1);
});

test('the music button shows the error again if the YouTube API failed to load', () => {
    const page = createPage();
    page.click('music-toggle');
    page.scripts[0].onerror();
    assert.equal(page.elements['music-player'].hidden, false);
    page.click('music-panel-toggle');
    page.click('music-toggle');
    assert.equal(page.elements['music-player'].hidden, false);
    assert.equal(page.scripts.length, 1);
});
