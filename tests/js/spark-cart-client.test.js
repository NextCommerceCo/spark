const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const SCRIPT = path.join(ROOT, 'assets', 'js', 'spark-cart.js');

function plain(value) {
    return JSON.parse(JSON.stringify(value));
}

function createEnvironment(options = {}) {
    const events = [];
    const fetchCalls = [];
    const cookieJar = Object.assign({}, options.cookies);
    const storage = {};
    const responses = (options.responses || []).slice();
    const timers = [];

    const document = {
        dispatchEvent: function(event) {
            events.push(event);
            return true;
        }
    };
    Object.defineProperty(document, 'cookie', {
        get: function() {
            return Object.keys(cookieJar).map(function(key) {
                return key + '=' + encodeURIComponent(cookieJar[key]);
            }).join('; ');
        },
        set: function(value) {
            const pair = value.split(';')[0].split('=');
            cookieJar[pair[0]] = decodeURIComponent(pair.slice(1).join('='));
        }
    });

    const sessionStorage = {
        getItem: function(key) {
            if (options.storageThrows) throw new Error('storage unavailable');
            return Object.prototype.hasOwnProperty.call(storage, key) ? storage[key] : null;
        },
        setItem: function(key, value) {
            if (options.storageThrows) throw new Error('storage unavailable');
            storage[key] = String(value);
        },
        removeItem: function(key) {
            if (options.storageThrows) throw new Error('storage unavailable');
            delete storage[key];
        }
    };

    const context = {
        console: console,
        document: document,
        sessionStorage: sessionStorage,
        CustomEvent: function CustomEvent(type, init) {
            this.type = type;
            this.detail = init && init.detail;
        },
        AbortController: AbortController,
        Intl: Intl,
        Date: Date,
        Promise: Promise,
        clearTimeout: function(timerId) {
            const timer = timers.find(function(item) { return item.id === timerId; });
            if (timer) timer.cleared = true;
        },
        setTimeout: function(callback, delay) {
            if (options.controllableTimers) {
                const timer = { id: timers.length + 1, callback: callback, delay: delay, cleared: false };
                timers.push(timer);
                return timer.id;
            }
            if (delay === 2000) callback();
            return 1;
        },
        fetch: function(url, init) {
            fetchCalls.push({
                url: url,
                init: Object.assign({}, init, { headers: Object.assign({}, init.headers) })
            });
            if (options.onFetch) options.onFetch(fetchCalls.length, cookieJar);
            if (options.neverSettlingFetch) return new Promise(function() {});
            const response = responses.shift();
            if (!response) throw new Error('Unexpected fetch');
            return Promise.resolve({
                status: response.status || 200,
                json: function() {
                    return Promise.resolve(response.json);
                }
            });
        },
        window: {}
    };

    vm.runInNewContext(fs.readFileSync(SCRIPT, 'utf8'), context, { filename: SCRIPT });
    return {
        Client: context.window.SparkCartClient,
        context: context,
        cookieJar: cookieJar,
        events: events,
        fetchCalls: fetchCalls,
        storage: storage,
        timers: timers
    };
}

async function testCreateCartPersistencePaths() {
    const env = createEnvironment();
    const client = new env.Client('/graphql');
    client._request = function() {
        return Promise.resolve({ createCart: { cart: { id: 'cart-storage' } } });
    };
    await client.createCart();
    assert.equal(env.storage.storefront_cart_id, 'cart-storage');
    assert.equal(env.cookieJar.storefront_cart_id, 'cart-storage');

    const fallback = createEnvironment({ storageThrows: true });
    const fallbackClient = new fallback.Client();
    fallbackClient._request = function() {
        return Promise.resolve({ createCart: { cart: { id: 'cart-cookie' } } });
    };
    await fallbackClient.createCart();
    assert.equal(fallback.cookieJar.storefront_cart_id, 'cart-cookie');
    assert.equal(fallbackClient.getCartId(), 'cart-cookie');
}

async function testGetCartOutcomes() {
    const env = createEnvironment();
    const client = new env.Client();
    let requests = 0;
    client._request = function() {
        requests += 1;
        return Promise.resolve({ cart: {} });
    };
    assert.equal(await client.getCart(), null);
    assert.equal(requests, 0);

    client._request = function() {
        return Promise.reject(new Error('Cart not found'));
    };
    assert.equal(await client.getCart('expired'), null);

    const failure = new Error('Network failed');
    client._request = function() {
        return Promise.reject(failure);
    };
    await assert.rejects(client.getCart('current'), function(error) {
        return error === failure;
    });
}

async function testAddToCartCreationAndDefaults() {
    const env = createEnvironment();
    const client = new env.Client();
    const calls = [];
    client._request = function(query, variables) {
        calls.push({ query: query, variables: plain(variables) });
        if (query.indexOf('CreateCart') !== -1) {
            return Promise.resolve({ createCart: { cart: { id: 'new-cart' } } });
        }
        return Promise.resolve({ addCartLines: { success: true, cart: { id: 'new-cart', numItems: 1 } } });
    };

    await client.addToCart(42, undefined, true);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1].variables, {
        input: { cartId: 'new-cart', lines: [{ productPk: 42, quantity: 1, isUpsell: true }] }
    });
    assert.equal(env.events[0].detail.action, 'add');
    assert.equal(env.events[0].detail.count, 1);
}

async function testZeroQuantityIsPromoted() {
    const env = createEnvironment({ cookies: { storefront_cart_id: 'cart-1' } });
    const client = new env.Client();
    let variables;
    client._request = function(query, inputVariables) {
        variables = plain(inputVariables);
        return Promise.resolve({ addCartLines: { success: true, cart: { id: 'cart-1', numItems: 1 } } });
    };

    // Characterization: zero is silently promoted to one by quantity || 1.
    await client.addToCart(5, 0);
    assert.equal(variables.input.lines[0].quantity, 1);
}

async function testUnvalidatedQuantitiesAreForwarded() {
    const env = createEnvironment({ cookies: { storefront_cart_id: 'cart-1' } });
    const client = new env.Client();
    const quantities = [];
    client._request = function(query, variables) {
        const input = plain(variables.input);
        if (query.indexOf('AddCartLines') !== -1) {
            quantities.push(input.lines[0].quantity);
            return Promise.resolve({ addCartLines: { success: true, cart: { id: 'cart-1', numItems: 1 } } });
        }
        quantities.push(input.lines[0].quantity);
        return Promise.resolve({ updateCartLines: { success: true, cart: { id: 'cart-1', numItems: 1 } } });
    };

    // Characterization: MAX_QTY_PER_LINE (15) is not enforced client-side.
    await client.addToCart(5, 16);
    await client.updateCartLines('cart-1', [{ lineId: 'line-1', quantity: 16 }]);
    // Characterization: negative and string quantities are forwarded unchanged.
    await client.addToCart(5, -2);
    await client.addToCart(5, '7');
    assert.deepEqual(quantities, [16, 16, -2, '7']);
}

async function testAddToCartExpiredRetry() {
    const env = createEnvironment({ cookies: { storefront_cart_id: 'old-cart' } });
    const client = new env.Client();
    const cartIds = [];
    let addAttempts = 0;
    client._request = function(query, variables) {
        if (query.indexOf('CreateCart') !== -1) {
            return Promise.resolve({ createCart: { cart: { id: 'replacement-cart' } } });
        }
        addAttempts += 1;
        cartIds.push(variables.input.cartId);
        if (addAttempts === 1) return Promise.reject(new Error('Cart does not exist'));
        return Promise.resolve({ addCartLines: { success: true, cart: { id: 'replacement-cart', numItems: 2 } } });
    };

    const result = await client.addToCart(7, 2);
    assert.equal(result.success, true);
    assert.deepEqual(cartIds, ['old-cart', 'replacement-cart']);
    assert.equal(env.cookieJar.storefront_cart_id, 'replacement-cart');
}

async function testSubscriptionValidationAndInput() {
    const env = createEnvironment({ cookies: { storefront_cart_id: 'cart-1' } });
    const client = new env.Client();
    let requests = 0;
    client._request = function() {
        requests += 1;
        return Promise.resolve({});
    };

    const badInterval = await client.addToCart(5, 1, false, {
        subscriptionOption: 'subscribe', interval: ' ', intervalCount: 2
    });
    const badCount = await client.addToCart(5, 1, false, {
        subscriptionOption: 'subscribe', interval: 'month', intervalCount: 0
    });
    assert.equal(badInterval.success, false);
    assert.equal(badCount.success, false);
    assert.equal(requests, 0);

    let variables;
    client._request = function(query, inputVariables) {
        variables = plain(inputVariables);
        return Promise.resolve({ addCartLines: { success: true, cart: { id: 'cart-1', numItems: 1 } } });
    };
    await client.addToCart(5, 3, false, {
        subscriptionOption: 'subscribe', interval: ' month ', intervalCount: '2'
    });
    assert.deepEqual(variables.input.lines[0].subscription, { interval: 'month', intervalCount: 2 });
}

async function testAddLinesSendsEveryLineInOneMutation() {
    const env = createEnvironment({ cookies: { storefront_cart_id: 'cart-1' } });
    const client = new env.Client();
    const calls = [];
    client._request = function(query, inputVariables) {
        calls.push({ query: query, variables: plain(inputVariables) });
        return Promise.resolve({ addCartLines: { success: true, cart: { id: 'cart-1', numItems: 3 } } });
    };

    const result = await client.addLines([
        { productPk: 37, quantity: 1, properties: { Bundle: 'Box (3)' } },
        { productPk: 38, quantity: 2, properties: { Bundle: 'Box (3)' } }
    ]);
    assert.equal(result.success, true);
    assert.equal(calls.length, 1, 'every pick goes in one addCartLines request');
    assert.match(calls[0].query, /AddCartLines/);
    assert.deepEqual(calls[0].variables.input, {
        cartId: 'cart-1',
        lines: [
            { productPk: 37, quantity: 1, properties: { Bundle: 'Box (3)' } },
            { productPk: 38, quantity: 2, properties: { Bundle: 'Box (3)' } }
        ]
    });
    assert.equal(env.events.filter(function(event) { return event.type === 'spark:cart:updated'; }).length, 1);
}

async function testAddToCartIsAOneLineAddLinesCall() {
    const env = createEnvironment({ cookies: { storefront_cart_id: 'cart-1' } });
    const client = new env.Client();
    const lines = [];
    client._request = function(query, inputVariables) {
        lines.push(plain(inputVariables).input.lines);
        return Promise.resolve({ addCartLines: { success: true, cart: { id: 'cart-1', numItems: 1 } } });
    };
    await client.addToCart(9, 1, true);
    await client.addToCart(10, 2, false);
    await client.addToCart(11, 1, false, { subscriptionOption: 'subscribe', interval: 'month', intervalCount: 2 });
    assert.deepEqual(lines, [
        [{ productPk: 9, quantity: 1, isUpsell: true }],
        [{ productPk: 10, quantity: 2 }],
        [{ productPk: 11, quantity: 1, subscription: { interval: 'month', intervalCount: 2 } }]
    ], 'gift adds stay upsell lines, paid adds carry no flag, subscriptions keep their plan');
}

async function testAddLinesRecoversFromAnExpiredCartOnce() {
    const env = createEnvironment({ cookies: { storefront_cart_id: 'old-cart' } });
    const client = new env.Client();
    const cartIds = [];
    client._request = function(query, variables) {
        if (query.indexOf('CreateCart') !== -1) {
            return Promise.resolve({ createCart: { cart: { id: 'new-cart' } } });
        }
        cartIds.push(variables.input.cartId);
        if (cartIds.length === 1) {
            return Promise.resolve({ addCartLines: { success: false, errors: { nonFieldErrors: [[{ code: 'cart_not_found' }]] }, cart: null } });
        }
        return Promise.resolve({ addCartLines: { success: true, cart: { id: 'new-cart', numItems: 2 } } });
    };
    const result = await client.addLines([{ productPk: 1, quantity: 1 }, { productPk: 2, quantity: 1 }]);
    assert.equal(result.success, true);
    assert.deepEqual(cartIds, ['old-cart', 'new-cart']);
}

async function testMutationVariablesAndEvents() {
    const env = createEnvironment();
    const client = new env.Client();
    const seen = [];
    client._request = function(query, variables) {
        const operation = ['updateCartLines', 'removeCartLines', 'addVoucher', 'removeVoucher'].find(function(name) {
            return query.indexOf(name + '(input') !== -1;
        });
        seen.push({ operation: operation, variables: plain(variables) });
        const data = {};
        data[operation] = { success: true, cart: { id: 'cart-9', numItems: 4 } };
        return Promise.resolve(data);
    };

    await client.updateCartLines('cart-9', [{ lineId: 'line-1', quantity: 3 }]);
    await client.removeCartLines('cart-9', ['line-2']);
    await client.addVoucher('cart-9', 'SAVE10');
    await client.removeVoucher('cart-9', 'SAVE10');

    assert.deepEqual(seen.map(function(call) { return call.variables.input; }), [
        { cartId: 'cart-9', lines: [{ lineId: 'line-1', quantity: 3 }] },
        { cartId: 'cart-9', lineIds: ['line-2'] },
        { cartId: 'cart-9', vouchers: ['SAVE10'] },
        { cartId: 'cart-9', vouchers: ['SAVE10'] }
    ]);
    assert.deepEqual(env.events.map(function(event) {
        return [event.detail.action, event.detail.count];
    }), [
        ['update', 4], ['remove', 4], ['voucher_add', 4], ['voucher_remove', 4]
    ]);
}

async function testRequestErrorsAndRetries() {
    const graphql = createEnvironment({
        responses: [{ json: { errors: [{ message: 'Bad query', extensions: { code: 'BAD' } }] } }]
    });
    await assert.rejects(new graphql.Client()._request('query Test', {}), function(error) {
        assert.equal(error.message, 'Bad query');
        assert.equal(error.graphqlErrors[0].extensions.code, 'BAD');
        return true;
    });

    const csrf = createEnvironment({
        cookies: { csrftoken: 'old-token' },
        responses: [
            { status: 403, json: {} },
            { status: 200, json: { data: { retried: true } } }
        ],
        onFetch: function(count, cookies) {
            if (count === 1) cookies.csrftoken = 'fresh-token';
        }
    });
    assert.equal((await new csrf.Client()._request('query Test', {})).retried, true);
    assert.equal(csrf.fetchCalls.length, 2);
    assert.equal(csrf.fetchCalls[0].init.headers['X-CSRFToken'], 'old-token');
    assert.equal(csrf.fetchCalls[1].init.headers['X-CSRFToken'], 'fresh-token');

    const limited = createEnvironment({ responses: [
        { status: 429, json: {} },
        { status: 200, json: { data: { retried: true } } }
    ] });
    assert.equal((await new limited.Client()._request('query Test', {})).retried, true);
    assert.equal(limited.fetchCalls.length, 2);
}

async function testSecondRateLimitResponseStatusIsIgnored() {
    const env = createEnvironment({ responses: [
        { status: 429, json: {} },
        { status: 429, json: { data: { acceptedFromSecond429: true } } }
    ] });

    // Characterization: the retry body is used without checking its HTTP status.
    const result = await new env.Client()._request('query Test', {});
    assert.equal(result.acceptedFromSecond429, true);
    assert.equal(env.fetchCalls.length, 2);
}

async function testUnchangedCsrfTokenRejectsWithoutRetry() {
    const env = createEnvironment({
        cookies: { csrftoken: 'unchanged-token' },
        responses: [{ status: 403, json: {} }]
    });

    await assert.rejects(new env.Client()._request('query Test', {}), {
        message: 'CSRF validation failed'
    });
    assert.equal(env.fetchCalls.length, 1);
}

async function testDirectServerErrorBodyIsParsed() {
    const env = createEnvironment({
        responses: [{ status: 500, json: { data: { acceptedFrom500: true } } }]
    });

    // Characterization: a direct 500 response is parsed as if it were successful.
    const result = await new env.Client()._request('query Test', {});
    assert.equal(result.acceptedFrom500, true);
    assert.equal(env.fetchCalls.length, 1);
}

async function testRequestTimeoutAbortsFetch() {
    const env = createEnvironment({ controllableTimers: true, neverSettlingFetch: true });
    const request = new env.Client()._request('query Test', {});
    const timer = env.timers.find(function(item) { return item.delay === 15000; });

    assert.ok(timer, 'expected a 15000ms timeout');
    assert.equal(env.fetchCalls.length, 1);
    assert.equal(env.fetchCalls[0].init.signal.aborted, false);
    timer.callback();
    await assert.rejects(request, { message: 'Network timeout' });
    assert.equal(env.fetchCalls[0].init.signal.aborted, true);
}

async function testStaticUtilities() {
    const env = createEnvironment();
    assert.equal(env.Client.formatMoney(29.99, 'USD'), '$29.99');
    assert.equal(env.Client.MAX_QTY_PER_LINE, 15);
}

// Exact payload the platform returned on aptest.29next.store on 2026-09-03 for
// every addCartLines after checkout consumed the stored cart: HTTP 200, no
// top-level GraphQL errors, so _request resolves instead of rejecting.
const CART_NOT_FOUND_RESULT = {
    success: false,
    errors: { nonFieldErrors: [[{ message: 'Cart not found.', code: 'cart_not_found' }]] },
    cart: null
};

async function testAddToCartRecoversFromResolvedCartNotFound() {
    const env = createEnvironment({ cookies: { storefront_cart_id: 'consumed-cart' } });
    env.storage.storefront_cart_id = 'consumed-cart';
    const client = new env.Client();
    const calls = [];
    client._request = function(query, variables) {
        if (query.indexOf('CreateCart') !== -1) {
            calls.push('createCart');
            return Promise.resolve({ createCart: { cart: { id: 'fresh-cart' } } });
        }
        calls.push('addCartLines:' + variables.input.cartId);
        if (variables.input.cartId === 'consumed-cart') {
            return Promise.resolve({ addCartLines: CART_NOT_FOUND_RESULT });
        }
        return Promise.resolve({ addCartLines: { success: true, cart: { id: 'fresh-cart', numItems: 1 } } });
    };

    const result = await client.addToCart(7, 1);
    assert.equal(result.success, true);
    assert.deepEqual(calls, ['addCartLines:consumed-cart', 'createCart', 'addCartLines:fresh-cart']);
    assert.equal(env.storage.storefront_cart_id, 'fresh-cart');
    assert.equal(env.cookieJar.storefront_cart_id, 'fresh-cart');
    assert.equal(env.events.length, 1);
    assert.equal(env.events[0].detail.action, 'add');
}

async function testAddToCartRecoveryRunsOnlyOnce() {
    const env = createEnvironment({ cookies: { storefront_cart_id: 'consumed-cart' } });
    const client = new env.Client();
    let adds = 0;
    client._request = function(query) {
        if (query.indexOf('CreateCart') !== -1) {
            return Promise.resolve({ createCart: { cart: { id: 'fresh-cart' } } });
        }
        adds += 1;
        return Promise.resolve({ addCartLines: CART_NOT_FOUND_RESULT });
    };

    const result = await client.addToCart(7, 1);
    assert.equal(result.success, false);
    assert.equal(adds, 2, 'one recovery attempt, then the platform answer is returned as-is');
    assert.equal(env.storage.storefront_cart_id, undefined, 'a second miss leaves no stale id behind');
}

async function testGoneCartClearsStoredId() {
    // getCart: the first storefront request after the platform's own
    // order-confirmation page is badge hydration, which must forget the id.
    const nullEnv = createEnvironment({ cookies: { storefront_cart_id: 'consumed-cart' } });
    nullEnv.storage.storefront_cart_id = 'consumed-cart';
    const nullClient = new nullEnv.Client();
    nullClient._request = function() { return Promise.resolve({ cart: null }); };
    assert.equal(await nullClient.getCart(), null);
    assert.equal(nullClient.getCartId(), null);
    assert.equal(nullEnv.storage.storefront_cart_id, undefined);

    const rejectEnv = createEnvironment({ cookies: { storefront_cart_id: 'consumed-cart' } });
    const rejectClient = new rejectEnv.Client();
    rejectClient._request = function() { return Promise.reject(new Error('Cart not found')); };
    assert.equal(await rejectClient.getCart(), null);
    assert.equal(rejectClient.getCartId(), null);

    // Explicit-id mutations do not recreate (the caller is editing a cart it
    // believes exists) but must stop the stale id from leaking into the next add.
    for (const [method, field, args] of [
        ['updateCartLines', 'updateCartLines', ['consumed-cart', [{ lineId: '1', quantity: 2 }]]],
        ['removeCartLines', 'removeCartLines', ['consumed-cart', ['1']]],
        ['addVoucher', 'addVoucher', ['consumed-cart', 'SAVE']],
        ['removeVoucher', 'removeVoucher', ['consumed-cart', 'SAVE']]
    ]) {
        const env = createEnvironment({ cookies: { storefront_cart_id: 'consumed-cart' } });
        env.storage.storefront_cart_id = 'consumed-cart';
        const client = new env.Client();
        client._request = function() {
            const data = {};
            data[field] = CART_NOT_FOUND_RESULT;
            return Promise.resolve(data);
        };
        const result = await client[method].apply(client, args);
        assert.equal(result.success, false, method);
        assert.equal(client.getCartId(), null, method + ' clears the stored id');
        assert.equal(env.events.length, 0, method + ' dispatches nothing for a gone cart');
    }
}

async function testValidationErrorsKeepTheStoredId() {
    // Ordinary resolved validation errors carry no cart_not_found code and
    // often contain "invalid"; they must not be mistaken for a missing cart.
    const cases = [
        ['addCartLines', 'addToCart', [7, 1], { lines: [[{ message: 'Invalid quantity', code: 'invalid' }]] }],
        ['addVoucher', 'addVoucher', ['live-cart', 'NOPE'], { vouchers: [[{ message: 'Invalid voucher code' }]] }],
        ['updateCartLines', 'updateCartLines', ['live-cart', [{ lineId: '1', quantity: 99 }]], { nonFieldErrors: ['Invalid quantity for line 1'] }]
    ];
    for (const [field, method, args, errors] of cases) {
        const env = createEnvironment({ cookies: { storefront_cart_id: 'live-cart' } });
        env.storage.storefront_cart_id = 'live-cart';
        const client = new env.Client();
        let creates = 0;
        client._request = function(query) {
            if (query.indexOf('CreateCart') !== -1) {
                creates += 1;
                return Promise.resolve({ createCart: { cart: { id: 'unwanted-cart' } } });
            }
            const data = {};
            data[field] = { success: false, errors: errors, cart: null };
            return Promise.resolve(data);
        };
        const result = await client[method].apply(client, args);
        assert.equal(result.success, false, method);
        assert.equal(creates, 0, method + ' must not recreate the cart');
        assert.equal(client.getCartId(), 'live-cart', method + ' keeps the stored id');
    }
}


async function testOnlyExpiredCartsAreReplaced() {
    for (const message of ['Invalid product value', 'Cart line not found', 'Product does not exist']) {
        for (const read of [true, false]) {
            const env = createEnvironment({
                cookies: { storefront_cart_id: 'live' },
                responses: [{ json: { errors: [{ message }] } }]
            });
            const client = new env.Client();
            await assert.rejects(read ? client.getCart() : client.addLines([{ productPk: 37 }]), { message });
            assert.equal(env.fetchCalls.length, 1);
            assert.equal(client.getCartId(), 'live');
        }
    }
    const env = createEnvironment({
        cookies: { storefront_cart_id: 'expired' },
        responses: [{ json: { errors: [{ message: 'Panier introuvable', extensions: { code: 'CART_NOT_FOUND' } }] } }]
    });
    assert.equal(await new env.Client().getCart(), null);
    assert.ok(!env.cookieJar.storefront_cart_id);
}


async function testRefusedAddsStaySilent() {
    const cart = { id: 'live', numItems: 2 };
    const env = createEnvironment({
        cookies: { storefront_cart_id: cart.id },
        responses: [{ json: { data: { addCartLines: { success: false, cart, errors: ['Out of stock'] } } } }]
    });
    const result = await new env.Client().addLines([{ productPk: 37, quantity: 3 }]);
    assert.equal(result.cart, cart);
    assert.deepEqual(env.events, []);
}

async function testRefusalOnAReplacedCartIsAnnounced() {
    const env = createEnvironment({ cookies: { storefront_cart_id: 'old-cart' } });
    const client = new env.Client();
    const fresh = { id: 'new-cart', numItems: 0 };
    let adds = 0;
    client._request = function(query) {
        if (query.indexOf('CreateCart') !== -1) {
            return Promise.resolve({ createCart: { cart: { id: fresh.id } } });
        }
        adds += 1;
        if (adds === 1) {
            return Promise.resolve({ addCartLines: { success: false, errors: { nonFieldErrors: [[{ code: 'cart_not_found' }]] }, cart: null } });
        }
        return Promise.resolve({ addCartLines: { success: false, errors: ['Out of stock'], cart: fresh } });
    };
    const result = await client.addLines([{ productPk: 37, quantity: 3 }]);
    assert.equal(result.success, false);
    assert.equal(env.cookieJar.storefront_cart_id, 'new-cart');
    const updates = env.events.filter(function(event) { return event.type === 'spark:cart:updated'; });
    assert.equal(updates.length, 1, 'the replacement cart is announced once');
    assert.equal(updates[0].detail.cart, fresh);
    assert.equal(updates[0].detail.action, 'add');
}

async function testReplacedCartIsAnnouncedWhenTheRetryReturnsNoCart() {
    const outcomes = [
        ['refusal without a cart', function() {
            return Promise.resolve({ addCartLines: { success: false, errors: { lines: [[{ message: 'Invalid quantity', code: 'invalid' }]] }, cart: null } });
        }],
        ['rejected retry', function() {
            return Promise.reject(new Error('Request timed out'));
        }]
    ];
    for (const [label, retry] of outcomes) {
        const env = createEnvironment({ cookies: { storefront_cart_id: 'old-cart' } });
        const client = new env.Client();
        const fresh = { id: 'new-cart', numItems: 0 };
        let adds = 0;
        client._request = function(query) {
            if (query.indexOf('CreateCart') !== -1) {
                return Promise.resolve({ createCart: { cart: fresh } });
            }
            adds += 1;
            if (adds === 1) {
                return Promise.resolve({ addCartLines: { success: false, errors: { nonFieldErrors: [[{ code: 'cart_not_found' }]] }, cart: null } });
            }
            return retry();
        };
        let rejected = null;
        try {
            await client.addLines([{ productPk: 37, quantity: 3 }]);
        } catch (err) {
            rejected = err;
        }
        assert.equal(!!rejected, label === 'rejected retry', label + ' keeps its outcome');
        assert.equal(env.cookieJar.storefront_cart_id, 'new-cart', label);
        const updates = env.events.filter(function(event) { return event.type === 'spark:cart:updated'; });
        assert.equal(updates.length, 1, label + ' announces the replacement cart once');
        assert.equal(updates[0].detail.cart, fresh, label);
    }
}

const tests = [
    ['testRefusedAddsStaySilent', testRefusedAddsStaySilent],
    ['testReplacedCartIsAnnouncedWhenTheRetryReturnsNoCart', testReplacedCartIsAnnouncedWhenTheRetryReturnsNoCart],
    ['testRefusalOnAReplacedCartIsAnnounced', testRefusalOnAReplacedCartIsAnnounced],
    ['testOnlyExpiredCartsAreReplaced', testOnlyExpiredCartsAreReplaced],
    ['createCart persistence paths', testCreateCartPersistencePaths],
    ['getCart outcomes', testGetCartOutcomes],
    ['addToCart creation and defaults', testAddToCartCreationAndDefaults],
    ['zero quantity is promoted', testZeroQuantityIsPromoted],
    ['unvalidated quantities are forwarded', testUnvalidatedQuantitiesAreForwarded],
    ['addToCart expired retry', testAddToCartExpiredRetry],
    ['addToCart recovers from resolved cart_not_found', testAddToCartRecoversFromResolvedCartNotFound],
    ['addToCart recovery runs only once', testAddToCartRecoveryRunsOnlyOnce],
    ['gone cart clears stored id', testGoneCartClearsStoredId],
    ['validation errors keep the stored id', testValidationErrorsKeepTheStoredId],
    ['subscription validation and input', testSubscriptionValidationAndInput],
    ['addLines sends every line in one mutation', testAddLinesSendsEveryLineInOneMutation],
    ['addToCart is a one-line addLines call', testAddToCartIsAOneLineAddLinesCall],
    ['addLines recovers from an expired cart once', testAddLinesRecoversFromAnExpiredCartOnce],
    ['mutation variables and events', testMutationVariablesAndEvents],
    ['request errors and retries', testRequestErrorsAndRetries],
    ['second rate limit response status is ignored', testSecondRateLimitResponseStatusIsIgnored],
    ['unchanged CSRF token rejects without retry', testUnchangedCsrfTokenRejectsWithoutRetry],
    ['direct server error body is parsed', testDirectServerErrorBodyIsParsed],
    ['request timeout aborts fetch', testRequestTimeoutAbortsFetch],
    ['static utilities', testStaticUtilities]
];

(async function main() {
    for (const test of tests) {
        await test[1]();
        console.log('ok - ' + test[0]);
    }
    console.log(tests.length + ' spark cart client tests passed');
})().catch(function(error) {
    console.error('not ok - ' + error.stack);
    process.exitCode = 1;
});
