'use strict';

const assert = require('node:assert/strict');
const preview = require('../../assets/js/spark-preview.js');

function fakeDocument(cookie) {
    const appended = [];
    return {
        cookie,
        appended,
        body: { appendChild(node) { appended.push(node); } },
        getElementById() { return null; },
        createElement(tagName) {
            return {
                tagName,
                children: [],
                attributes: {},
                listeners: {},
                removed: false,
                appendChild(node) { this.children.push(node); },
                setAttribute(name, value) { this.attributes[name] = value; },
                addEventListener(name, handler) { this.listeners[name] = handler; },
                remove() { this.removed = true; }
            };
        }
    };
}

assert.equal(preview.readPreviewTheme('session=x; preview_theme=42'), '42');
assert.equal(preview.readPreviewTheme('preview_theme=%3Cscript%3E'), null);
assert.equal(
    preview.buildExitPreviewUrl({
        pathname: '/products/widget/',
        search: '?preview_theme=theme_42&variant=blue',
        hash: '#reviews'
    }),
    '/products/widget/?variant=blue&deactivate-theme=true#reviews'
);

// A Share Preview link carries a token that turns the preview back on if it stays.
assert.equal(
    preview.buildExitPreviewUrl({ pathname: '/', search: '?preview=0a1b2c&variant=blue', hash: '' }),
    '/?variant=blue&deactivate-theme=true'
);

const ordinary = fakeDocument('session=abc');
assert.equal(preview.initPreviewIndicator(ordinary), null);
assert.equal(ordinary.appended.length, 0);

const active = fakeDocument('preview_theme=theme_42');
const indicator = preview.initPreviewIndicator(active, {
    pathname: '/products/widget/',
    search: '?preview_theme=theme_42&variant=blue',
    hash: '#reviews'
});
assert.equal(active.appended.length, 1);
assert.equal(indicator.attributes.role, 'status');
assert.equal(indicator.attributes['aria-live'], 'polite');
assert.equal(indicator.children[0].textContent, 'Previewing theme theme_42');
const [, hide, exit] = indicator.children;
assert.equal(
    exit.href,
    '/products/widget/?variant=blue&deactivate-theme=true#reviews'
);
assert.equal(exit.textContent, 'Exit preview');

assert.equal(hide.tagName, 'button');
assert.equal(hide.type, 'button');
assert.equal(hide.attributes['aria-label'], 'Hide preview bar');
assert.equal(indicator.removed, false);
hide.listeners.click();
assert.equal(indicator.removed, true);

console.log('spark-preview tests passed');
