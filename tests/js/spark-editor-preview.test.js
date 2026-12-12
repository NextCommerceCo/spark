const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const PLATFORM_JS = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'spark-platform.js'), 'utf8');
const PAGE = 'https://shop.example.test/catalogue/';

class FakeNode {
    constructor(props) {
        Object.assign(this, props || {});
        this.listeners = {};
        this.attrs = Object.assign({}, (props && props.attrs) || {});
        this.children = [];
    }
    addEventListener(name, callback) {
        (this.listeners[name] = this.listeners[name] || []).push(callback);
    }
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; }
    setAttribute(name, value) { this.attrs[name] = String(value); }
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); }
    appendChild(child) { this.children.push(child); }
    closest() { return null; }
    querySelector(selector) {
        const match = /input\[name="([^"]+)"\]/.exec(selector);
        return match ? this.children.find((c) => c.name === match[1]) || null : null;
    }
}

function makeLink(href, attrs) {
    const link = new FakeNode({ tagName: 'A', attrs: Object.assign({ href: href }, attrs || {}) });
    link.target = (attrs && attrs.target) || '';
    Object.defineProperty(link, 'href', {
        get() { return new URL(link.attrs.href, PAGE).href; },
        set(value) { link.attrs.href = value; },
    });
    return link;
}

function makeForm(method, action) {
    const attrs = {};
    if (method) attrs.method = method;
    if (action !== undefined) attrs.action = action;
    return new FakeNode({ tagName: 'FORM', attrs: attrs });
}

function load(options) {
    const opts = options || {};
    const overlay = { style: { display: 'block' } };
    const frame = { src: opts.frameSrc || 'https://shop.example.test/?tspid=abc123' };
    const forms = opts.forms || [];
    const document = new FakeNode({
        cookie: '',
        getElementById() { return null; },
        querySelector() { return null; },
        querySelectorAll(selector) { return selector === 'form' ? forms : []; },
        createElement(tag) { return new FakeNode({ tagName: tag.toUpperCase() }); },
    });
    const windowListeners = {};
    const window = {
        location: { href: opts.page || PAGE },
        addEventListener(name, callback) { (windowListeners[name] = windowListeners[name] || []).push(callback); },
    };
    function fire(name, event) { for (const callback of windowListeners[name] || []) callback(event || {}); }
    if (opts.notFramed) {
        window.parent = window;
    } else if (opts.crossOrigin) {
        window.parent = {};
        Object.defineProperty(window.parent, 'document', { get() { throw new Error('SecurityError'); } });
    } else {
        window.parent = {
            document: {
                getElementById(id) { return id === 'iframePreviewTheme' && !opts.noFrame ? frame : null; },
                querySelector(selector) { return selector === '.theme-loading-overlay' ? overlay : null; },
            },
        };
    }
    vm.runInNewContext(PLATFORM_JS, {
        document: document,
        window: window,
        URL: URL,
        fetch() { return Promise.reject(new Error('offline')); },
        setTimeout: setTimeout,
        confirm() { return true; },
    });
    function click(link, extra) {
        const event = Object.assign({
            target: link,
            button: 0,
            defaultPrevented: false,
            composedPath() { return [link, document]; },
        }, extra || {});
        for (const callback of document.listeners.click || []) callback(event);
        return event;
    }
    return { overlay: overlay, document: document, click: click, fire: fire };
}

function run(name, fn) {
    try {
        fn();
        console.log('ok - ' + name);
    } catch (error) {
        console.error('not ok - ' + name);
        throw error;
    }
}

run('hides the Theme Editor loading overlay when framed by the editor', () => {
    const page = load();
    assert.equal(page.overlay.style.display, 'none');
});

run('does nothing outside the editor', () => {
    for (const opts of [{ notFramed: true }, { crossOrigin: true }, { noFrame: true }]) {
        const link = makeLink('/products/');
        const page = load(opts);
        assert.equal(page.overlay.style.display, 'block');
        page.click(link);
        assert.equal(link.getAttribute('href'), '/products/');
    }
});

run('keeps the preview session id on same-host links', () => {
    const page = load();
    const link = makeLink('/products/tee/?colour=red');
    page.click(link);
    const url = new URL(link.getAttribute('href'));
    assert.equal(url.pathname, '/products/tee/');
    assert.equal(url.searchParams.get('colour'), 'red');
    assert.equal(url.searchParams.get('tspid'), 'abc123');
    assert.equal(page.overlay.style.display, 'none', 'a click alone does not cover the preview');
});

run('covers the preview only when a navigation starts, and uncovers it on a back/forward restore', () => {
    const page = load();
    page.fire('pagehide');
    assert.equal(page.overlay.style.display, '', 'back to the stylesheet display');
    page.fire('pageshow', { persisted: false });
    assert.equal(page.overlay.style.display, '');
    page.fire('pageshow', { persisted: true });
    assert.equal(page.overlay.style.display, 'none');
});

run('keeps the id inside the preview origin only', () => {
    const page = load();
    for (const href of ['http://shop.example.test/products/', 'https://shop.example.test:8443/products/']) {
        const link = makeLink(href);
        page.click(link);
        assert.equal(link.getAttribute('href'), href);
    }
});

run('carries cspid as well as tspid', () => {
    const page = load({ frameSrc: 'https://shop.example.test/?tspid=t1&cspid=c1' });
    const link = makeLink('/cart/');
    page.click(link);
    const url = new URL(link.getAttribute('href'));
    assert.equal(url.searchParams.get('tspid'), 't1');
    assert.equal(url.searchParams.get('cspid'), 'c1');
});

run('leaves handled, same-page, external and new-tab links alone', () => {
    const page = load();
    const cases = [
        [makeLink('/cart/'), { defaultPrevented: true }],
        [makeLink('#main'), {}],
        [makeLink('https://other.example.test/x/'), {}],
        [makeLink('/products/', { target: '_blank' }), {}],
        [makeLink('/products/'), { metaKey: true }],
        [makeLink('/media/file.pdf', { download: '' }), {}],
        [makeLink('mailto:hi@example.test'), {}],
    ];
    for (const [link, extra] of cases) {
        const before = link.getAttribute('href');
        page.click(link, extra);
        assert.equal(link.getAttribute('href'), before);
    }
    assert.equal(page.overlay.style.display, 'none');
});

run('finds links inside shadow roots through the composed path', () => {
    const page = load();
    const link = makeLink('/products/');
    const host = new FakeNode({ tagName: 'SPARK-CART-DRAWER' });
    page.click(host, { target: host, composedPath() { return [link, host]; } });
    assert.equal(new URL(link.getAttribute('href')).searchParams.get('tspid'), 'abc123');
});

run('adds the id to POST form actions and as a hidden field on GET forms', () => {
    const post = makeForm('post', '/basket/add/12/');
    const search = makeForm('get', '/search/');
    const external = makeForm('post', 'https://other.example.test/hook/');
    load({ forms: [post, search, external] });
    assert.equal(new URL(post.getAttribute('action')).searchParams.get('tspid'), 'abc123');
    assert.equal(search.getAttribute('action'), '/search/');
    assert.deepEqual(search.children.map((c) => [c.type, c.name, c.value]), [['hidden', 'tspid', 'abc123']]);
    assert.equal(external.getAttribute('action'), 'https://other.example.test/hook/');
});

run('hides the overlay but rewrites nothing without a preview session id', () => {
    const form = makeForm('post', '/basket/add/12/');
    const link = makeLink('/products/');
    const page = load({ frameSrc: 'https://shop.example.test/', forms: [form] });
    page.click(link);
    assert.equal(page.overlay.style.display, 'none');
    assert.equal(link.getAttribute('href'), '/products/');
    assert.equal(form.getAttribute('action'), '/basket/add/12/');
});
