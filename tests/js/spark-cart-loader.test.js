const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const LOADER_SCRIPT = path.join(ROOT, 'assets', 'js', 'spark-cart-loader.js');

const ASSETS = {
    cart: '/a/spark-cart.js',
    cartRewards: '/a/spark-cart-rewards.js',
    cartRenderer: '/a/spark-cart-drawer-renderer.js',
    progressBar: '/a/spark-progress-bar.js',
    upsellItem: '/a/spark-upsell-item.js',
    cartDrawer: '/a/spark-cart-drawer.js'
};
const ORDER = Object.keys(ASSETS).map((key) => ASSETS[key]);
const GLOBALS = {
    '/a/spark-cart.js': 'SparkCartClient',
    '/a/spark-cart-rewards.js': 'SparkCartRewards',
    '/a/spark-cart-drawer-renderer.js': 'SparkCartDrawerRenderer'
};

function flush() {
    return new Promise((resolve) => setImmediate(resolve));
}

function createHarness() {
    const head = [];
    const listeners = {};
    const toggles = [];
    const document = {
        cookie: '',
        readyState: 'complete',
        head: { appendChild(node) { head.push(node); return node; } },
        createElement(tag) { return { tagName: tag.toUpperCase() }; },
        addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
        removeEventListener(type, fn) {
            listeners[type] = (listeners[type] || []).filter((f) => f !== fn);
        },
        getElementById() { return null; },
        querySelector() { return null; }
    };
    const context = {
        document,
        SparkCartAssets: ASSETS,
        customElements: { whenDefined: () => Promise.resolve() },
        requestAnimationFrame: (fn) => setImmediate(fn),
        console: { warn() {}, error() {}, log() {} },
        sessionStorage: { getItem: () => null },
        Promise,
        setTimeout,
        CustomEvent: function CustomEvent(type) { this.type = type; }
    };
    context.window = context;
    vm.createContext(context);
    vm.runInContext(fs.readFileSync(LOADER_SCRIPT, 'utf8'), context, { filename: LOADER_SCRIPT });

    function scripts() { return head.filter((n) => n.tagName === 'SCRIPT'); }
    function preloads() { return head.filter((n) => n.tagName === 'LINK'); }

    // Simulate the browser finishing a script: define its global, then fire onload.
    function finish(src, ok = true) {
        const node = scripts().find((n) => n.src === src);
        assert.ok(node, 'script was inserted: ' + src);
        if (!ok) { node.onerror(); return; }
        if (GLOBALS[src]) context[GLOBALS[src]] = {};
        if (src === ASSETS.cartDrawer) {
            context.SparkSideCart = {
                toggle() { toggles.push('toggle'); },
                open() { toggles.push('open'); }
            };
        }
        node.onload();
    }

    function dispatch(type, target, detail) {
        (listeners[type] || []).slice().forEach((fn) => fn({ type, target, detail }));
    }

    return { context, scripts, preloads, finish, dispatch, toggles, listeners };
}

function cartToggleTarget() {
    return { closest: (sel) => (sel === '[data-toggle="side-cart"]' ? {} : null) };
}

async function testFirstToggleDownloadsStackInParallel() {
    const h = createHarness();
    h.dispatch('spark:cart:toggle', null);

    assert.deepEqual(h.preloads().map((n) => n.href), ORDER, 'all six files preload at once, in order');
    assert.ok(h.preloads().every((n) => n.rel === 'preload' && n.as === 'script'));
    assert.deepEqual(h.scripts().map((n) => n.src), [ASSETS.cart], 'only the first script executes before its predecessor loads');

    for (let i = 0; i < ORDER.length; i += 1) {
        assert.equal(h.scripts().length, i + 1, 'scripts execute strictly one after another');
        h.finish(ORDER[i]);
        await flush();
    }
    await flush();
    assert.deepEqual(h.toggles, ['toggle'], 'drawer toggles once after the stack loads');
    assert.equal((h.listeners.pointerover || []).length, 0, 'intent listeners are removed even when loaded via toggle');
}

async function testAddedEventLoadsAndRemovesIntentListeners() {
    const h = createHarness();
    h.dispatch('spark:cart:added', null, { cart: { numItems: 1 }, count: 1 });
    assert.equal(h.preloads().length, 6, 'added event preloads the stack');

    for (const src of ORDER) {
        h.finish(src);
        await flush();
    }
    await flush();
    assert.deepEqual(h.toggles, ['open'], 'drawer opens once after add');
    assert.equal((h.listeners.pointerover || []).length, 0, 'intent listeners are removed after load via add');
    assert.equal((h.listeners.focusin || []).length, 0);
    assert.equal((h.listeners.touchstart || []).length, 0);
}

async function testIntentStartsLoadingOnce() {
    const h = createHarness();
    h.dispatch('pointerover', { closest: () => null });
    assert.equal(h.preloads().length, 0, 'hovering elsewhere loads nothing');

    h.dispatch('pointerover', cartToggleTarget());
    assert.equal(h.preloads().length, 6, 'hovering the cart toggle preloads the stack');
    assert.equal(h.scripts().length, 1);

    h.dispatch('focusin', cartToggleTarget());
    h.dispatch('touchstart', cartToggleTarget());
    assert.equal(h.preloads().length, 6, 'repeat intent reuses the in-flight load');
    assert.equal(h.scripts().length, 1, 'repeat intent does not re-request scripts');

    for (const src of ORDER) {
        h.finish(src);
        await flush();
    }
    await flush();
    assert.equal((h.listeners.pointerover || []).length, 0, 'intent listeners are removed once the stack loads');
    assert.deepEqual(h.toggles, [], 'intent loads the drawer without opening it');
}

async function testFailedIntentLoadRetriesOnNextIntent() {
    const h = createHarness();
    h.dispatch('pointerover', cartToggleTarget());
    h.finish(ASSETS.cart);
    await flush();
    h.finish(ASSETS.cartRewards, false);
    await flush();
    await flush();
    assert.equal((h.listeners.pointerover || []).length, 1, 'intent listeners survive a failed load');

    h.dispatch('pointerover', cartToggleTarget());
    await flush();
    assert.equal(h.scripts().filter((n) => n.src === ASSETS.cartRewards).length, 2, 'next hover retries the failed script');
}

async function testFailedDependencyStopsBeforeDrawer() {
    const h = createHarness();
    h.dispatch('spark:cart:toggle', null);
    h.finish(ASSETS.cart);
    await flush();
    h.finish(ASSETS.cartRewards, false);
    await flush();
    await flush();
    assert.ok(!h.scripts().some((n) => n.src === ASSETS.cartDrawer), 'drawer never executes after a failed dependency');
    assert.deepEqual(h.toggles, []);

    h.dispatch('spark:cart:toggle', null);
    await flush();
    const rewards = h.scripts().filter((n) => n.src === ASSETS.cartRewards);
    assert.equal(rewards.length, 2, 'retry re-requests the failed script');
    assert.equal(h.preloads().length, 6, 'retry does not duplicate preload hints');
}

(async () => {
    await testFirstToggleDownloadsStackInParallel();
    await testAddedEventLoadsAndRemovesIntentListeners();
    await testIntentStartsLoadingOnce();
    await testFailedIntentLoadRetriesOnNextIntent();
    await testFailedDependencyStopsBeforeDrawer();
    console.log('spark-cart-loader tests passed');
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
