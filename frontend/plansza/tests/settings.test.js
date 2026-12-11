const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');

function createPage() {
    const handlers = {};
    const elements = {
        'settings-overlay': {
            hidden: true,
            handlers: {},
            addEventListener(type, handler) { this.handlers[type] = handler; },
        },
        'settings-toggle': {
            attributes: {},
            handlers: {},
            addEventListener(type, handler) { this.handlers[type] = handler; },
            setAttribute(name, value) { this.attributes[name] = value; },
            focus() { this.focused = true; },
        },
        'settings-close': {
            handlers: {},
            addEventListener(type, handler) { this.handlers[type] = handler; },
            focus() { this.focused = true; },
        },
        'board-images-toggle': {
            checked: false,
            handlers: {},
            addEventListener(type, handler) { this.handlers[type] = handler; },
        },
        'board-labels-toggle': {
            checked: true,
            handlers: {},
            addEventListener(type, handler) { this.handlers[type] = handler; },
        },
    };
    const boardMap = {
        classes: new Set(),
        classList: {
            toggle(name, force) {
                if (force) boardMap.classes.add(name);
                else boardMap.classes.delete(name);
            },
        },
    };
    const document = {
        addEventListener(type, handler) { handlers[type] = handler; },
        getElementById(id) { return elements[id]; },
        querySelector() { return boardMap; },
    };

    vm.runInNewContext(source, { document });
    handlers.DOMContentLoaded();
    return { elements, boardMap, handlers };
}

test('settings dialog opens and closes with button, backdrop, and Escape', () => {
    const page = createPage();
    const { elements } = page;

    elements['settings-toggle'].handlers.click();
    assert.equal(elements['settings-overlay'].hidden, false);
    assert.equal(elements['settings-toggle'].attributes['aria-expanded'], 'true');
    assert.equal(elements['settings-close'].focused, true);

    page.handlers.keydown({ key: 'Escape' });
    assert.equal(elements['settings-overlay'].hidden, true);
    assert.equal(elements['settings-toggle'].focused, true);

    elements['settings-toggle'].handlers.click();
    elements['settings-overlay'].handlers.click({ target: elements['settings-overlay'] });
    assert.equal(elements['settings-overlay'].hidden, true);
});

test('board settings toggle backgrounds and labels independently', () => {
    const { elements, boardMap } = createPage();
    const images = elements['board-images-toggle'];
    const labels = elements['board-labels-toggle'];

    images.checked = true;
    images.handlers.change();
    assert.equal(boardMap.classes.has('room-backgrounds-visible'), true);

    labels.checked = false;
    labels.handlers.change();
    assert.equal(boardMap.classes.has('board-labels-hidden'), true);
    assert.equal(boardMap.classes.has('room-backgrounds-visible'), true);

    images.checked = false;
    images.handlers.change();
    assert.equal(boardMap.classes.has('room-backgrounds-visible'), false);
    assert.equal(boardMap.classes.has('board-labels-hidden'), true);
});
