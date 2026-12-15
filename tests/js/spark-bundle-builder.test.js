const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const SCRIPT = path.join(ROOT, 'assets', 'js', 'components', 'spark-bundle-builder.js');
const SOURCE = fs.readFileSync(SCRIPT, 'utf8');
const LABEL = 'Build your box (3)';

class FakeNode {
    constructor() {
        this.attributes = {};
        this.listeners = {};
        this.textContent = '';
        this.hidden = false;
        this.disabled = false;
    }
    getAttribute(name) {
        return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
    }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, callback) {
        (this.listeners[type] = this.listeners[type] || []).push(callback);
    }
    dispatchEvent(event) {
        for (const callback of (this.listeners[event.type] || []).slice()) callback(event);
        return true;
    }
}

function plain(value) {
    return JSON.parse(JSON.stringify(value));
}

function flush() {
    return new Promise((resolve) => setImmediate(resolve)).then(() => new Promise((resolve) => setImmediate(resolve)));
}

async function settle() {
    for (let i = 0; i < 6; i++) await flush();
}

function line(pk, productPk, quantity, label) {
    return {
        pk: pk,
        quantity: quantity,
        product: { pk: productPk },
        properties: label ? [{ key: 'Bundle', value: label }] : []
    };
}

function cart(lines) {
    return { id: 'cart-1', numItems: lines.reduce((sum, item) => sum + item.quantity, 0), lines: lines };
}

/**
 * choices: [{ pk, max, soldOut }]. client: overrides for the fake SparkCartClient.
 */
function createBuilder(options) {
    const opts = Object.assign({ size: 3, choices: [{ pk: 37, max: 15 }, { pk: 38, max: 15 }, { pk: 39, max: 15 }] }, options);
    const documentEvents = [];
    const calls = { getCart: 0, addLines: [], updateCartLines: [], removeCartLines: [], open: 0 };
    let registered = null;

    const client = Object.assign({
        cartBefore: cart([]),
        getCart: function() {
            calls.getCart += 1;
            return Promise.resolve(this.cartBefore);
        },
        addLines: function(lines) {
            calls.addLines.push(JSON.parse(JSON.stringify(lines)));
            const next = cart(this.cartBefore.lines.concat(lines.map((item, index) => line(900 + index, item.productPk, item.quantity, item.properties.Bundle))));
            return Promise.resolve({ success: true, errors: null, cart: next });
        },
        updateCartLines: function(cartId, lines) {
            calls.updateCartLines.push({ cartId: cartId, lines: lines });
            return Promise.resolve({ success: true, cart: cart([]) });
        },
        removeCartLines: function(cartId, lineIds) {
            calls.removeCartLines.push({ cartId: cartId, lineIds: lineIds });
            return Promise.resolve({ success: true, cart: cart([]) });
        }
    }, opts.client || {});

    const document = {
        dispatchEvent: function(event) {
            documentEvents.push(event);
            return true;
        }
    };
    const context = {
        console: console,
        document: document,
        Promise: Promise,
        Object: Object,
        Array: Array,
        String: String,
        Math: Math,
        setTimeout: function() { return 1; },
        clearTimeout: function() {},
        CustomEvent: function CustomEvent(type, init) {
            this.type = type;
            this.detail = init && init.detail;
        },
        HTMLElement: FakeNode,
        customElements: {
            get: function() { return registered; },
            define: function(name, cls) { registered = cls; }
        }
    };
    context.window = context;
    context.SparkCartClient = function() { return client; };
    context.SparkCartLoader = {
        ensureDrawer: function() { return Promise.resolve(); },
        open: function() { calls.open += 1; return Promise.resolve(); }
    };
    context.SparkEvents = {
        cartAdded: function(cartValue, productId, quantity, detail) {
            documentEvents.push({ type: 'spark:cart:added', detail: Object.assign({ cart: cartValue, productId: productId, quantity: quantity }, detail) });
        },
        cartUpdated: function(cartValue, action) {
            documentEvents.push({ type: 'spark:cart:updated', detail: { cart: cartValue, action: action } });
        }
    };

    vm.runInNewContext(SOURCE, context, { filename: SCRIPT });

    const builder = new registered();
    builder.setAttribute('data-size', String(opts.size));
    builder.setAttribute('data-bundle-label', LABEL);
    builder.setAttribute('data-count-template', '__COUNT__ of ' + opts.size + ' chosen');
    builder.setAttribute('data-label-loading', 'Adding...');
    builder.setAttribute('data-label-added', 'Added');
    builder.setAttribute('data-error-failed', 'Some items could not be added. Your cart has not changed.');
    builder.setAttribute('data-error-check-cart', 'We couldn\'t confirm your items were added. Check your cart.');
    builder.setAttribute('data-error-connection', 'Connection issue - please try again');
    if (opts.allowDuplicates !== undefined) builder.setAttribute('data-allow-duplicates', String(opts.allowDuplicates));

    const steppers = opts.choices.map(function(choice) {
        const stepper = new FakeNode();
        stepper.setAttribute('data-bundle-pk', String(choice.pk));
        stepper.setAttribute('min', '0');
        stepper.setAttribute('value', '0');
        stepper.setAttribute('max', String(choice.max));
        if (choice.soldOut) stepper.setAttribute('disabled', '');
        return stepper;
    });
    const button = new FakeNode();
    button.textContent = 'Add bundle to cart';
    button.disabled = true;
    const count = new FakeNode();
    const error = new FakeNode();
    error.hidden = true;
    const lowStock = new FakeNode();
    lowStock.hidden = true;

    builder.querySelectorAll = function(selector) {
        return selector === 'spark-quantity[data-bundle-pk]' ? steppers : [];
    };
    builder.querySelector = function(selector) {
        return {
            '[data-bundle-add]': button,
            '[data-bundle-count]': count,
            '[data-bundle-error]': error,
            '[data-bundle-low-stock]': lowStock
        }[selector] || null;
    };
    builder.connectedCallback();

    function pick(index, quantity) {
        steppers[index].setAttribute('value', String(quantity));
        builder.dispatchEvent({ type: 'change', target: steppers[index] });
    }

    return { builder, steppers, button, count, error, lowStock, client, calls, documentEvents, pick };
}

function eventsOf(env, type) {
    return env.documentEvents.filter((event) => event.type === type);
}

async function testButtonEnablesOnlyAtExactlyTheSize() {
    const env = createBuilder();
    assert.equal(env.count.textContent, '0 of 3 chosen');
    assert.equal(env.button.disabled, true);
    env.pick(0, 1);
    env.pick(1, 1);
    assert.equal(env.count.textContent, '2 of 3 chosen');
    assert.equal(env.button.disabled, true);
    assert.equal(env.steppers[2].getAttribute('max'), '1', 'one slot left caps the next stepper at 1');
    env.pick(2, 1);
    assert.equal(env.button.disabled, false);
    assert.deepEqual(env.steppers.map((s) => s.getAttribute('max')), ['1', '1', '1'], 'a full bundle stops every stepper rising');
    env.pick(2, 0);
    assert.equal(env.button.disabled, true);
    assert.equal(env.steppers[0].getAttribute('max'), '2');
}

async function testOneChoiceCanFillTheBundleWhenRepeatsAreAllowed() {
    const env = createBuilder({ choices: [{ pk: 37, max: 15 }, { pk: 38, max: 15, soldOut: true }] });
    assert.equal(env.lowStock.hidden, true, 'one in-stock choice with a cap of 15 can fill a bundle of 3');
    env.pick(0, 3);
    assert.equal(env.button.disabled, false);
    assert.equal(env.steppers[1].getAttribute('max'), '15', 'a sold-out stepper is left alone');
}

async function testDistinctModeNeedsThreeDifferentChoices() {
    const env = createBuilder({ choices: [{ pk: 37, max: 1 }, { pk: 38, max: 1 }, { pk: 39, max: 1 }, { pk: 69, max: 1 }] });
    env.pick(0, 1);
    env.pick(1, 1);
    assert.equal(env.button.disabled, true);
    env.pick(3, 1);
    assert.equal(env.button.disabled, false);
    assert.equal(env.steppers[2].getAttribute('max'), '0');
}

async function testTooFewChoicesInStockShowTheMessage() {
    const distinct = createBuilder({ choices: [{ pk: 37, max: 1 }, { pk: 38, max: 1 }, { pk: 39, max: 1, soldOut: true }] });
    assert.equal(distinct.button.hidden, true);
    assert.equal(distinct.lowStock.hidden, false);

    const repeats = createBuilder({ choices: [{ pk: 37, max: 2 }, { pk: 38, max: 15, soldOut: true }] });
    assert.equal(repeats.button.hidden, true, 'caps adding up to less than the size cannot fill it');

    const none = createBuilder({ choices: [{ pk: 37, max: 15, soldOut: true }] });
    assert.equal(none.button.hidden, true);
}

async function testSuccessfulAddIsOneMutationAndOneAddedEvent() {
    const env = createBuilder();
    env.pick(0, 2);
    env.pick(1, 1);
    env.button.dispatchEvent({ type: 'click' });
    assert.equal(env.button.disabled, true, 'busy while adding');
    assert.equal(env.button.getAttribute('data-state'), 'loading', 'the spinner shows while adding');
    assert.equal(env.button.textContent, 'Adding...', 'the loading label stays for screen readers');
    await settle();

    assert.equal(env.calls.getCart, 1, 'reads the cart before adding');
    assert.equal(env.calls.addLines.length, 1);
    assert.deepEqual(env.calls.addLines[0], [
        { productPk: 37, quantity: 2, properties: { Bundle: LABEL } },
        { productPk: 38, quantity: 1, properties: { Bundle: LABEL } }
    ]);
    const added = eventsOf(env, 'spark:cart:added');
    assert.equal(added.length, 1);
    assert.equal(added[0].detail.productId, null);
    assert.equal(added[0].detail.quantity, 3);
    assert.equal(added[0].detail.source, 'bundle');
    assert.deepEqual(JSON.parse(JSON.stringify(added[0].detail.lines)), [{ productPk: 37, quantity: 2 }, { productPk: 38, quantity: 1 }]);
    assert.deepEqual(env.steppers.map((s) => s.getAttribute('value')), ['0', '0', '0'], 'picks reset after a successful add');
    assert.equal(env.button.textContent, 'Added');
    assert.equal(env.button.getAttribute('data-state'), 'added');
    assert.equal(env.error.hidden, true);
    assert.equal(env.calls.updateCartLines.length + env.calls.removeCartLines.length, 0);
}

async function testRejectedAddKeepsPicksAndLeavesTheCart() {
    const before = cart([line(500, 37, 3, LABEL)]);
    const env = createBuilder({
        client: {
            cartBefore: before,
            addLines: function(lines) {
                this.calls = (this.calls || 0) + 1;
                return Promise.resolve({
                    success: false,
                    errors: { nonFieldErrors: [{ quantity: [{ message: 'Quantity of The Box - Blue cannot be more than 15 per order.', code: '' }] }] },
                    cart: before
                });
            }
        }
    });
    env.pick(0, 3);
    env.button.dispatchEvent({ type: 'click' });
    await settle();

    assert.equal(eventsOf(env, 'spark:cart:added').length, 0, 'the drawer does not open');
    assert.equal(env.calls.updateCartLines.length, 0, 'an earlier bundle line of 3 is already back at 3');
    assert.equal(env.calls.removeCartLines.length, 0);
    assert.equal(env.error.hidden, false);
    assert.equal(env.error.textContent, 'Some items could not be added. Your cart has not changed. Quantity of The Box - Blue cannot be more than 15 per order.');
    assert.equal(env.steppers[0].getAttribute('value'), '3', 'picks stay in the builder');
    assert.equal(env.button.disabled, false, 'the shopper can try again');
    assert.equal(env.button.textContent, 'Add bundle to cart');
    assert.equal(env.button.getAttribute('data-state'), 'error', 'the button shakes');
}

function writes(env) {
    return env.calls.updateCartLines.length + env.calls.removeCartLines.length;
}

async function testShortSuccessNeverWritesAndShowsTheCart() {
    const before = cart([line(500, 37, 3, LABEL), line(501, 38, 1, null)]);
    const returned = cart([line(500, 37, 4, LABEL), line(501, 38, 1, null), line(502, 39, 1, LABEL)]);
    const env = createBuilder({
        client: {
            cartBefore: before,
            addLines: function() {
                // The earlier bundle line rose by 1 instead of 2.
                return Promise.resolve({ success: true, errors: null, cart: returned });
            }
        }
    });
    env.pick(0, 2);
    env.pick(2, 1);
    env.button.dispatchEvent({ type: 'click' });
    await settle();

    assert.equal(writes(env), 0, 'the builder never changes the cart itself');
    assert.equal(eventsOf(env, 'spark:cart:added').length, 0);
    const updated = eventsOf(env, 'spark:cart:updated');
    assert.equal(updated.length, 1);
    assert.equal(updated[0].detail.cart, returned, 'announces the cart the add returned');
    assert.equal(env.calls.open, 1, 'opens the drawer so the shopper sees the cart');
    assert.equal(env.error.textContent, 'We couldn\'t confirm your items were added. Check your cart.');
    assert.deepEqual(env.steppers.map((s) => s.getAttribute('value')), ['2', '0', '1'], 'picks stay');
}

async function testRefusedAddWithAChangedCartShowsIt() {
    const returned = cart([line(900, 37, 1, LABEL)]);
    const env = createBuilder({
        client: {
            addLines: function() {
                return Promise.resolve({ success: false, errors: ['Out of stock'], cart: returned });
            }
        }
    });
    env.pick(0, 3);
    env.button.dispatchEvent({ type: 'click' });
    await settle();

    assert.equal(writes(env), 0);
    const updated = eventsOf(env, 'spark:cart:updated');
    assert.equal(updated.length, 1);
    assert.equal(updated[0].detail.cart, returned);
    assert.equal(env.calls.open, 1);
    assert.equal(env.error.textContent, 'We couldn\'t confirm your items were added. Check your cart. Out of stock');
}

async function testTimeoutNeverTouchesAnUnpickedProduct() {
    let reads = 0;
    const reread = cart([line(987, 38, 3, LABEL)]);
    const env = createBuilder({
        client: {
            getCart: function() {
                reads += 1;
                // After the timeout another tab's bundle of product 38 is in the cart; 37 never landed.
                return Promise.resolve(reads === 1 ? cart([]) : reread);
            },
            addLines: function() { return Promise.reject(new Error('Network timeout')); }
        }
    });
    env.pick(0, 3);
    env.button.dispatchEvent({ type: 'click' });
    await settle();

    assert.equal(reads, 2, 'rereads the cart after the request failed');
    assert.equal(writes(env), 0, 'line 987 is not this request\'s, so it stays');
    const updated = eventsOf(env, 'spark:cart:updated');
    assert.equal(updated.length, 1);
    assert.equal(updated[0].detail.cart, reread, 'shows the cart as it is now');
    assert.equal(env.calls.open, 1);
    assert.equal(env.error.textContent, 'We couldn\'t confirm your items were added. Check your cart. Connection issue - please try again');
    assert.equal(env.steppers[0].getAttribute('value'), '3', 'picks stay');
    assert.equal(eventsOf(env, 'spark:cart:added').length, 0);
}

async function testTimeoutAfterTheAddLandedStillOnlyShowsTheCart() {
    let reads = 0;
    const env = createBuilder({
        client: {
            getCart: function() {
                reads += 1;
                return Promise.resolve(reads === 1 ? cart([]) : cart([line(901, 37, 3, LABEL)]));
            },
            addLines: function() { return Promise.reject(new Error('Network timeout')); }
        }
    });
    env.pick(0, 3);
    env.button.dispatchEvent({ type: 'click' });
    await settle();
    assert.equal(writes(env), 0, 'the landed bundle is never removed');
    assert.equal(eventsOf(env, 'spark:cart:updated').length, 1);
}

async function testAnotherTabsMatchingAddIsKept() {
    // Two tabs each add 3 of product 37 from the same empty cart; this response shows both.
    const env = createBuilder({
        client: {
            addLines: function() {
                return Promise.resolve({ success: true, errors: null, cart: cart([line(900, 37, 6, LABEL)]) });
            }
        }
    });
    env.pick(0, 3);
    env.button.dispatchEvent({ type: 'click' });
    await settle();
    assert.equal(writes(env), 0, 'all 6 stay');
    assert.equal(eventsOf(env, 'spark:cart:added').length, 1, 'this tab\'s 3 landed');
}

async function testFailedAddInsideTheSuccessWindowRestoresTheLabel() {
    let adds = 0;
    const env = createBuilder({
        client: {
            addLines: function(lines) {
                adds += 1;
                if (adds === 1) {
                    return Promise.resolve({ success: true, errors: null, cart: cart(lines.map((item, index) => line(900 + index, item.productPk, item.quantity, LABEL))) });
                }
                return Promise.resolve({ success: false, errors: ['Out of stock'], cart: cart([]) });
            }
        }
    });
    env.pick(0, 3);
    env.button.dispatchEvent({ type: 'click' });
    await settle();
    assert.equal(env.button.textContent, 'Added');
    env.pick(1, 3);
    env.button.dispatchEvent({ type: 'click' });
    await settle();
    assert.equal(env.button.textContent, 'Add bundle to cart', 'a failed add inside the success window does not stay on the loading label');
}

async function testFailedFirstReadSendsNothing() {
    const env = createBuilder({
        client: {
            getCart: function() { return Promise.reject(new Error('Network timeout')); }
        }
    });
    env.pick(0, 3);
    env.button.dispatchEvent({ type: 'click' });
    await settle();

    assert.equal(env.calls.addLines.length, 0);
    assert.equal(env.calls.updateCartLines.length + env.calls.removeCartLines.length, 0);
    assert.equal(env.error.textContent, 'Some items could not be added. Your cart has not changed. Connection issue - please try again');
    assert.equal(env.button.disabled, false);
}

async function testOneProductListedTwiceCountsAsOneLine() {
    // A parent and one of its own children both in Bundle Choices: product 37 has two steppers.
    const env = createBuilder({ choices: [{ pk: 37, max: 15 }, { pk: 38, max: 15 }, { pk: 37, max: 15 }] });
    env.pick(0, 1);
    env.pick(2, 1);
    env.pick(1, 1);
    env.button.dispatchEvent({ type: 'click' });
    await settle();
    assert.deepEqual(env.calls.addLines[0], [
        { productPk: 37, quantity: 2, properties: { Bundle: LABEL } },
        { productPk: 38, quantity: 1, properties: { Bundle: LABEL } }
    ], 'picks of the same product go as one line');
    assert.equal(eventsOf(env, 'spark:cart:added').length, 1, 'the merged cart line counts as landed');
    assert.equal(env.calls.updateCartLines.length + env.calls.removeCartLines.length, 0);
}

function testDistinctProductListedTwiceHoldsOne() {
    // Repeat picks off: product 37 listed twice must still count once.
    const env = createBuilder({ size: 2, choices: [{ pk: 37, max: 1 }, { pk: 37, max: 1 }, { pk: 38, max: 1 }] });
    env.pick(0, 1);
    assert.equal(env.steppers[1].getAttribute('max'), '0', 'the second stepper of the same product cannot add a repeat');
    assert.equal(env.steppers[2].getAttribute('max'), '1');
}

function testProductListedTwiceCountsOnceForLowStock() {
    const env = createBuilder({ size: 2, choices: [{ pk: 37, max: 1 }, { pk: 37, max: 1 }] });
    assert.equal(env.button.hidden, true, 'one product cannot fill a two-item distinct bundle');
    assert.equal(env.lowStock.hidden, false);
}

async function testRecreatedCartChecksWhatLanded() {
    const old = cart([line(500, 37, 3, LABEL)]);
    old.id = 'old-cart';
    const short = cart([line(700, 37, 1, LABEL)]);
    short.id = 'new-cart';
    const env = createBuilder({
        client: {
            cartBefore: old,
            addLines: function() { return Promise.resolve({ success: true, errors: null, cart: short }); }
        }
    });
    env.pick(0, 3);
    env.button.dispatchEvent({ type: 'click' });
    await settle();
    assert.equal(eventsOf(env, 'spark:cart:added').length, 0, '1 of 3 on the new cart is not a success');
    assert.equal(writes(env), 0, 'nothing is written to either cart');
    assert.equal(eventsOf(env, 'spark:cart:updated')[0].detail.cart, short);
    assert.equal(env.steppers[0].getAttribute('value'), '3');

    const fresh = cart([line(700, 37, 1, LABEL), line(701, 38, 2, LABEL)]);
    fresh.id = 'new-cart';
    const whole = createBuilder({
        client: {
            cartBefore: old,
            addLines: function() { return Promise.resolve({ success: true, errors: null, cart: fresh }); }
        }
    });
    whole.pick(0, 1);
    whole.pick(1, 2);
    whole.button.dispatchEvent({ type: 'click' });
    await settle();
    assert.equal(eventsOf(whole, 'spark:cart:added').length, 1, 'every pick on the new cart is a success, without the old cart\'s quantities');
    assert.equal(writes(whole), 0);
}

async function testCodeOnlyErrorsStayOffTheErrorLine() {
    const Builder = createBuilder({}).builder.constructor;
    assert.deepEqual(plain(Builder.errorMessages({ nonFieldErrors: [[{ code: 'cart_not_found' }]] })), []);
    assert.deepEqual(plain(Builder.errorMessages({ nonFieldErrors: [[{ message: 'Product not found.', code: 'product_not_found' }]] })), ['Product not found.']);
}

function testDistinctAttributeCapsEachProductAtOne() {
    // A theme override renders max="15" but keeps data-allow-duplicates="false".
    const env = createBuilder({ size: 2, allowDuplicates: false, choices: [{ pk: 37, max: 15 }, { pk: 38, max: 15 }] });
    assert.deepEqual(env.steppers.map((s) => s.getAttribute('max')), ['1', '1']);
    env.pick(0, 1);
    assert.equal(env.steppers[0].getAttribute('max'), '1', 'one pick of a product is its limit');
}

async function testRepeatClicksWhileBusyAddOnce() {
    const env = createBuilder();
    env.pick(0, 3);
    env.button.dispatchEvent({ type: 'click' });
    env.button.dispatchEvent({ type: 'click' });
    await settle();
    assert.equal(env.calls.addLines.length, 1);
}

async function testHelpersReadPropertiesAndErrors() {
    const env = createBuilder();
    const Builder = env.builder.constructor;
    assert.deepEqual(JSON.parse(JSON.stringify(Builder.bundleLines(cart([line(1, 37, 2, LABEL), line(2, 38, 1, 'Other (3)'), line(3, 39, 1, null)]), LABEL))), { 37: { lineId: '1', quantity: 2 } });
    assert.deepEqual(plain(Builder.errorMessages({ nonFieldErrors: [[{ message: 'Product not found.', code: 'product_not_found' }]] })), ['Product not found.']);
    assert.deepEqual(plain(Builder.errorMessages(['A', 'A', 'B'])), ['A', 'B']);
    assert.deepEqual(plain(Builder.errorMessages(null)), []);
}

function testJsAssetStaysAscii() {
    const offender = SOURCE.split('').find((character) => character.charCodeAt(0) > 127);
    assert.equal(offender, undefined, 'spark-bundle-builder.js must stay ASCII-only');
    assert.doesNotMatch(SOURCE, /\{\{|\{%/, 'no template markers in a JS asset');
}


async function testMissingSuccessCartIsReadAgain() {
    const previous = cart([line(900, 37, 1, LABEL)]);
    const current = cart([line(900, 37, 4, LABEL)]);
    let reads = 0;
    const env = createBuilder({ client: {
        getCart: async () => ++reads === 1 ? previous : current,
        addLines: async () => ({ success: true, cart: null })
    } });
    env.pick(0, 3);
    await env.builder._add();
    assert.equal(reads, 2);
    assert.equal(env.calls.open, 1);
    assert.deepEqual(eventsOf(env, 'spark:cart:updated').map(event => event.detail.cart), [current]);
    assert.equal(eventsOf(env, 'spark:cart:added').length, 0);
    assert.equal(env.steppers[0].getAttribute('value'), '3');
}

const tests = [
    ['testMissingSuccessCartIsReadAgain', testMissingSuccessCartIsReadAgain],
    ['button enables only at exactly the size', testButtonEnablesOnlyAtExactlyTheSize],
    ['one choice can fill the bundle when repeats are allowed', testOneChoiceCanFillTheBundleWhenRepeatsAreAllowed],
    ['distinct mode needs N different choices', testDistinctModeNeedsThreeDifferentChoices],
    ['too few choices in stock show the message', testTooFewChoicesInStockShowTheMessage],
    ['successful add is one mutation and one added event', testSuccessfulAddIsOneMutationAndOneAddedEvent],
    ['rejected add keeps picks and leaves the cart', testRejectedAddKeepsPicksAndLeavesTheCart],
    ['short success never writes and shows the cart', testShortSuccessNeverWritesAndShowsTheCart],
    ['refused add with a changed cart shows it', testRefusedAddWithAChangedCartShowsIt],
    ['timeout never touches an unpicked product', testTimeoutNeverTouchesAnUnpickedProduct],
    ['timeout after the add landed only shows the cart', testTimeoutAfterTheAddLandedStillOnlyShowsTheCart],
    ["another tab's matching add is kept", testAnotherTabsMatchingAddIsKept],
    ['failed add inside the success window restores the label', testFailedAddInsideTheSuccessWindowRestoresTheLabel],
    ['failed first read sends nothing', testFailedFirstReadSendsNothing],
    ['one product listed twice counts as one line', testOneProductListedTwiceCountsAsOneLine],
    ['distinct product listed twice holds one', testDistinctProductListedTwiceHoldsOne],
    ['product listed twice counts once for low stock', testProductListedTwiceCountsOnceForLowStock],
    ['recreated cart checks what landed', testRecreatedCartChecksWhatLanded],
    ['code-only errors stay off the error line', testCodeOnlyErrorsStayOffTheErrorLine],
    ['distinct attribute caps each product at one', testDistinctAttributeCapsEachProductAtOne],
    ['repeat clicks while busy add once', testRepeatClicksWhileBusyAddOnce],
    ['helpers read properties and errors', testHelpersReadPropertiesAndErrors],
    ['JavaScript asset stays ASCII', testJsAssetStaysAscii]
];

(async function() {
    for (const test of tests) {
        await test[1]();
        console.log('ok - ' + test[0]);
    }
    console.log(tests.length + ' spark bundle builder tests passed');
})().catch(function(err) {
    console.error(err);
    process.exit(1);
});
