/**
 * Spark Theme - GraphQL Cart Client
 *
 * Shared module for cart operations via the Storefront GraphQL API.
 * Dispatches CustomEvents so Web Components and UI can react.
 *
 * Usage:
 *   var cart = new SparkCartClient('/api/graphql/');
 *   cart.addToCart(productPk, quantity).then(function(result) { ... });
 *   cart.addLines([{ productPk: 1, quantity: 2, properties: { Bundle: 'Box (3)' } }]).then(...);
 *   cart.getCart().then(function(cart) { ... });
 *   cart.updateCartLines(cartId, [{lineId: 'x', quantity: 2}]).then(...);
 *   cart.removeCartLines(cartId, ['lineId1']).then(...);
 *   cart.addVoucher(cartId, 'CODE').then(...);
 *   cart.removeVoucher(cartId, 'voucherId').then(...);
 *   SparkCartClient.formatMoney(29.99, 'USD') // "$29.99"
 */

(function() {
    'use strict';

    var CART_ID_KEY = 'storefront_cart_id';
    var CSRF_COOKIE = 'csrftoken';
    // Every cart line asks for a thumbnail, and an add of several lines can take
    // 4 to 7 seconds the first time. Giving up does not cancel the add on the
    // server, so a short timeout leaves shoppers unsure and adding twice.
    var FETCH_TIMEOUT = 15000;
    var RETRY_DELAY = 2000;
    var MAX_QTY_PER_LINE = 15;

    /* --- Cookie helpers --- */

    function getCookie(name) {
        var match = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
        return match ? decodeURIComponent(match[1]) : null;
    }

    function setCookie(name, value, days) {
        var expires = '';
        if (days) {
            var d = new Date();
            d.setTime(d.getTime() + days * 86400000);
            expires = '; expires=' + d.toUTCString();
        }
        document.cookie = name + '=' + encodeURIComponent(value) + expires + '; path=/; SameSite=Lax';
    }

    /* --- Cart ID persistence (sessionStorage + cookie) --- */

    function getCartId() {
        try {
            var id = sessionStorage.getItem(CART_ID_KEY);
            if (id) return id;
        } catch(e) {}
        return getCookie(CART_ID_KEY) || null;
    }

    function setCartId(id) {
        try {
            sessionStorage.setItem(CART_ID_KEY, id);
        } catch(e) {}
        setCookie(CART_ID_KEY, id, 30);
    }

    /**
     * Forget the stored cart id. Called once the platform reports the cart is
     * gone, so the next addToCart creates a fresh cart instead of retrying a
     * consumed one. Checkout completion does not clear this on its own: the
     * order-confirmation page is rendered by the platform, not the theme.
     */
    function clearCartId() {
        try {
            sessionStorage.removeItem(CART_ID_KEY);
        } catch(e) {}
        setCookie(CART_ID_KEY, '', -1);
    }

    /* --- Currency formatting --- */

    function formatMoney(amount, currency) {
        currency = currency || 'USD';
        try {
            return new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: currency
            }).format(amount);
        } catch (e) {
            return currency + ' ' + Number(amount).toFixed(2);
        }
    }

    /* --- Fetch with timeout --- */

    function fetchWithTimeout(url, options, timeout) {
        return new Promise(function(resolve, reject) {
            var controller = new AbortController();
            options.signal = controller.signal;
            var timer = setTimeout(function() {
                controller.abort();
                reject(new Error('Network timeout'));
            }, timeout);
            fetch(url, options).then(function(res) {
                clearTimeout(timer);
                resolve(res);
            }).catch(function(err) {
                clearTimeout(timer);
                reject(err);
            });
        });
    }

    /* --- GraphQL field fragment --- */

    var CART_FIELDS = [
        'id pk currency totalExclTax totalExclTaxExclDiscounts totalDiscount numItems numLines',
        'offerDiscounts { name description amount }',
        'voucherDiscounts { name amount voucher { name code } }',
        'lines {',
        '  pk quantity unitPriceExclTax linePriceExclTax linePriceExclTaxInclDiscounts isUpsell interval intervalCount',
        '  properties { key value }',
        '  product {',
        '    pk title url metadata',
        '    primaryImage { thumbnail: url(transform: { maxWidth: 150, maxHeight: 150, format: webp, crop: center }) }',
        '    subscriptionInfo { interval intervalCount }',
        '    parent { pk title metadata }',
        '    purchaseInfo { priceRetail { value format currency } availableForSale availability }',
        '  }',
        '}'
    ].join(' ');

    /* --- GraphQL queries --- */

    var CREATE_CART = 'mutation CreateCart($input: CreateCartInput!) { createCart(input: $input) { cart { ' + CART_FIELDS + ' } } }';

    var GET_CART = 'query GetCart($id: ID!) { cart(id: $id) { ' + CART_FIELDS + ' } }';

    var ADD_CART_LINES = 'mutation AddCartLines($input: AddCartLinesInput!) { addCartLines(input: $input) { success errors cart { ' + CART_FIELDS + ' } } }';

    var UPDATE_CART_LINES = 'mutation UpdateCartLines($input: UpdateCartLinesInput!) { updateCartLines(input: $input) { success errors cart { ' + CART_FIELDS + ' } } }';

    var REMOVE_CART_LINES = 'mutation RemoveCartLines($input: RemoveCartLinesInput!) { removeCartLines(input: $input) { success errors cart { ' + CART_FIELDS + ' } } }';

    var ADD_VOUCHER = 'mutation AddVoucher($input: AddVoucherInput!) { addVoucher(input: $input) { success errors cart { ' + CART_FIELDS + ' } } }';

    var REMOVE_VOUCHER = 'mutation RemoveVoucher($input: RemoveVoucherInput!) { removeVoucher(input: $input) { success errors cart { ' + CART_FIELDS + ' } } }';

    /* --- SparkCartClient --- */

    function SparkCartClient(graphqlUrl) {
        this.graphqlUrl = graphqlUrl || '/api/graphql/';
    }

    SparkCartClient.prototype._dispatch = function(name, detail) {
        if (window.SparkEvents) {
            SparkEvents.dispatch(name, detail);
            return;
        }
        document.dispatchEvent(new CustomEvent(name, { detail: detail, bubbles: true }));
    };

    SparkCartClient.prototype._dispatchCartUpdated = function(cart, action) {
        if (window.SparkEvents) {
            SparkEvents.cartUpdated(cart, action);
            return;
        }
        this._dispatch('spark:cart:updated', {
            cart: cart,
            count: cart ? cart.numItems : 0,
            action: action
        });
    };

    SparkCartClient.prototype._request = function(query, variables) {
        var self = this;
        var csrfToken = getCookie(CSRF_COOKIE);
        var headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };
        if (csrfToken) {
            headers['X-CSRFToken'] = csrfToken;
        }

        var body = JSON.stringify({ query: query, variables: variables || {} });

        return fetchWithTimeout(this.graphqlUrl, {
            method: 'POST',
            headers: headers,
            body: body,
            credentials: 'same-origin'
        }, FETCH_TIMEOUT).then(function(response) {
            if (response.status === 403) {
                // CSRF token may have expired - refresh and retry once
                var freshToken = getCookie(CSRF_COOKIE);
                if (freshToken && freshToken !== csrfToken) {
                    headers['X-CSRFToken'] = freshToken;
                    return fetchWithTimeout(self.graphqlUrl, {
                        method: 'POST',
                        headers: headers,
                        body: body,
                        credentials: 'same-origin'
                    }, FETCH_TIMEOUT).then(function(r) { return r.json(); });
                }
                throw new Error('CSRF validation failed');
            }
            if (response.status === 429) {
                // Rate limited - wait and retry once
                return new Promise(function(resolve) {
                    setTimeout(resolve, RETRY_DELAY);
                }).then(function() {
                    return fetchWithTimeout(self.graphqlUrl, {
                        method: 'POST',
                        headers: headers,
                        body: body,
                        credentials: 'same-origin'
                    }, FETCH_TIMEOUT).then(function(r) { return r.json(); });
                });
            }
            return response.json();
        }).then(function(json) {
            if (json.errors && json.errors.length) {
                var err = new Error(json.errors[0].message || 'GraphQL error');
                err.graphqlErrors = json.errors;
                throw err;
            }
            return json.data;
        });
    };

    // A bad product or cart line must never cause a new cart to replace a live one.
    function isCartNotFoundMessage(message) {
        return typeof message === 'string' &&
            /^(?:the )?cart (?:not found|does not exist|has expired|expired)\.?$/i.test(message.trim());
    }

    function cartExpiredCode(code) {
        return typeof code === 'string' && /^(cart_not_found|cart_expired)$/i.test(code);
    }

    function isCartExpiredError(err) {
        if (!err) return false;
        return (err.graphqlErrors || [err]).some(function(error) {
            return error && (cartExpiredCode(error.code) ||
                cartExpiredCode(error.extensions && error.extensions.code) ||
                isCartNotFoundMessage(error.message));
        });
    }

    // Resolved validation errors can contain nested lists and field dictionaries.
    function isCartNotFoundResult(result) {
        if (!result || result.success !== false || !result.errors) return false;
        var found = false;
        (function walk(node, depth) {
            if (found || node == null || depth > 6) return;
            if (typeof node === 'string') {
                found = isCartNotFoundMessage(node);
                return;
            }
            if (typeof node !== 'object') return;
            if (cartExpiredCode(node.code) || isCartNotFoundMessage(node.message)) {
                found = true;
                return;
            }
            var keys = Object.keys(node);
            for (var i = 0; i < keys.length && !found; i++) walk(node[keys[i]], depth + 1);
        })(result.errors, 0);
        return found;
    }

    /**
     * Helper: shared post-mutation handling. Clears the stored id when the
     * platform says the cart is gone; otherwise persists the id and notifies.
     * `replaced` is true when the client swapped in a new cart for a consumed
     * one during this call, so even a refused add must announce the new cart.
     */
    function noteMutationResult(client, result, action, replaced) {
        if (isCartNotFoundResult(result)) {
            clearCartId();
            return result;
        }
        if (result && result.cart) {
            setCartId(result.cart.id);
            // A refused add on the same cart changed nothing and stays silent.
            // A refusal on a cart the client just replaced still announces it,
            // so the badge, drawer and loader stop showing the consumed cart.
            if (action !== 'add' || result.success || replaced) client._dispatchCartUpdated(result.cart, action);
        }
        return result;
    }

    /**
     * Create a new empty cart. Stores the cart ID for future requests.
     * @returns {Promise<Object>} Full cart object
     */
    SparkCartClient.prototype.createCart = function() {
        return this._request(CREATE_CART, { input: {} }).then(function(data) {
            var cart = data.createCart && data.createCart.cart;
            if (cart && cart.id) {
                setCartId(cart.id);
            }
            return cart;
        });
    };

    /**
     * Fetch the current cart contents.
     * @param {string} [cartId] - Cart ID (uses stored ID if omitted)
     * @returns {Promise<Object|null>} Full cart object or null if no cart
     */
    SparkCartClient.prototype.getCart = function(cartId) {
        var id = cartId || getCartId();
        if (!id) return Promise.resolve(null);
        return this._request(GET_CART, { id: id }).then(function(data) {
            if (!data.cart) {
                // The platform no longer knows this cart (typically consumed by
                // checkout). Forget it so the next add starts a fresh cart.
                clearCartId();
                return null;
            }
            return data.cart;
        }).catch(function(err) {
            if (isCartExpiredError(err)) {
                clearCartId();
                return null;
            }
            throw err;
        });
    };

    /**
     * Turn one public line description into a CartLineInput.
     * @returns {Object|null} null when the subscription data is not valid
     */
    function buildLineInput(line) {
        var lineInput = { productPk: line.productPk, quantity: line.quantity || 1 };
        if (line.isUpsell) lineInput.isUpsell = true;
        if (line.properties && typeof line.properties === 'object') {
            lineInput.properties = line.properties;
        }
        var sub = line.subscription;
        if (sub && typeof sub === 'object' && sub.subscriptionOption === 'subscribe') {
            var interval = typeof sub.interval === 'string' ? sub.interval.trim() : '';
            var intervalCount = parseInt(sub.intervalCount, 10);
            if (!interval || isNaN(intervalCount) || intervalCount <= 0) return null;
            lineInput.subscription = { interval: interval, intervalCount: intervalCount };
        }
        return lineInput;
    }

    /**
     * Add several lines to the cart in one addCartLines mutation. Auto-creates
     * a cart if none exists and recovers once from an expired cart id.
     * @param {Array<{productPk: number, quantity?: number, properties?: Object,
     *   isUpsell?: boolean, subscription?: Object|null}>} lines
     *   `subscription` takes the shape addToCart documents for subscriptionData.
     * @returns {Promise<{success, errors, cart}>}
     */
    SparkCartClient.prototype.addLines = function(lines) {
        var self = this;
        var lineInputs = [];
        for (var i = 0; i < (lines || []).length; i++) {
            var lineInput = buildLineInput(lines[i]);
            if (!lineInput) {
                var messages = window.SparkI18n || {};
                return Promise.resolve({
                    success: false,
                    errors: [messages.subscriptionFrequencyError || 'Please choose a valid subscription frequency.']
                });
            }
            lineInputs.push(lineInput);
        }

        // The replacement cart is stored before the retry runs, so every retry
        // outcome must announce a cart. A refusal that returns the cart is
        // announced by noteMutationResult; a refusal without one, or a
        // rejected retry, announces the replacement cart here.
        function recreateAndRetry() {
            clearCartId();
            return self.createCart().then(function(cart) {
                return doAdd(cart.id, false, true).then(function(result) {
                    if (!(result && result.cart) && !isCartNotFoundResult(result)) {
                        self._dispatchCartUpdated(cart, 'add');
                    }
                    return result;
                }, function(err) {
                    self._dispatchCartUpdated(cart, 'add');
                    throw err;
                });
            });
        }

        function doAdd(cartId, recover, replaced) {
            var input = {
                cartId: cartId,
                lines: lineInputs
            };
            // Settle the request into an outcome first so the recovery below
            // runs exactly once: a failure inside recreateAndRetry must not
            // re-enter this branch.
            return self._request(ADD_CART_LINES, { input: input }).then(function(data) {
                return { data: data };
            }, function(err) {
                return { err: err };
            }).then(function(outcome) {
                if (outcome.err) {
                    if (recover && isCartExpiredError(outcome.err)) return recreateAndRetry();
                    throw outcome.err;
                }
                var result = outcome.data.addCartLines;
                // The platform answers a consumed cart id with a resolved
                // `success: false` / `cart_not_found` payload, not a rejection.
                if (recover && isCartNotFoundResult(result)) return recreateAndRetry();
                return noteMutationResult(self, result, 'add', replaced);
            });
        }

        var cartId = getCartId();
        if (cartId) {
            return doAdd(cartId, true);
        }

        return this.createCart().then(function(cart) {
            return doAdd(cart.id, false);
        });
    };

    /**
     * Add a product to the cart. Auto-creates cart if none exists.
     * A one-line caller of addLines.
     * @param {number} productPk - The product ID to add
     * @param {number} [quantity=1] - Quantity to add
     * @param {boolean} [isUpsell=false] - Mark as upsell line
     * @param {{subscriptionOption: string, interval: string, intervalCount: number|string}|null} [subscriptionData=null]
     * @returns {Promise<{success, cart}>}
     */
    SparkCartClient.prototype.addToCart = function(productPk, quantity, isUpsell, subscriptionData) {
        return this.addLines([{
            productPk: productPk,
            quantity: quantity || 1,
            isUpsell: !!isUpsell,
            subscription: subscriptionData || null
        }]);
    };

    /**
     * Update quantities on existing cart lines.
     * @param {string} cartId - Cart ID
     * @param {Array<{lineId: string, quantity: number}>} lines - Lines to update
     * @returns {Promise<{success, cart}>}
     */
    SparkCartClient.prototype.updateCartLines = function(cartId, lines) {
        var self = this;
        var input = { cartId: cartId, lines: lines };
        return this._request(UPDATE_CART_LINES, { input: input }).then(function(data) {
            return noteMutationResult(self, data.updateCartLines, 'update');
        });
    };

    /**
     * Remove lines from the cart.
     * @param {string} cartId - Cart ID
     * @param {Array<string>} lineIds - Line PKs to remove
     * @returns {Promise<{success, cart}>}
     */
    SparkCartClient.prototype.removeCartLines = function(cartId, lineIds) {
        var self = this;
        var input = { cartId: cartId, lineIds: lineIds };
        return this._request(REMOVE_CART_LINES, { input: input }).then(function(data) {
            return noteMutationResult(self, data.removeCartLines, 'remove');
        });
    };

    /**
     * Apply a voucher code to the cart.
     * @param {string} cartId - Cart ID
     * @param {string} code - Voucher code
     * @returns {Promise<{success, errors, cart}>}
     */
    SparkCartClient.prototype.addVoucher = function(cartId, code) {
        var self = this;
        var input = { cartId: cartId, vouchers: [code] };
        return this._request(ADD_VOUCHER, { input: input }).then(function(data) {
            var result = data.addVoucher;
            if (isCartNotFoundResult(result)) {
                clearCartId();
                return result;
            }
            if (result && result.cart) {
                self._dispatchCartUpdated(result.cart, 'voucher_add');
            }
            return result;
        });
    };

    /**
     * Remove a voucher from the cart.
     * @param {string} cartId - Cart ID
     * @param {string} voucherCode - Voucher code to remove
     * @returns {Promise<{success, errors, cart}>}
     */
    SparkCartClient.prototype.removeVoucher = function(cartId, voucherCode) {
        var self = this;
        var input = { cartId: cartId, vouchers: [voucherCode] };
        return this._request(REMOVE_VOUCHER, { input: input }).then(function(data) {
            var result = data.removeVoucher;
            if (isCartNotFoundResult(result)) {
                clearCartId();
                return result;
            }
            if (result && result.cart) {
                self._dispatchCartUpdated(result.cart, 'voucher_remove');
            }
            return result;
        });
    };

    /**
     * Get the current cart ID (or null if none).
     * @returns {string|null}
     */
    SparkCartClient.prototype.getCartId = function() {
        return getCartId();
    };

    /* --- Static utilities --- */

    /**
     * Format a monetary value with currency symbol.
     * @param {number} amount
     * @param {string} [currency='USD']
     * @returns {string}
     */
    SparkCartClient.formatMoney = formatMoney;

    /**
     * Maximum allowed quantity per cart line.
     * @type {number}
     */
    SparkCartClient.MAX_QTY_PER_LINE = MAX_QTY_PER_LINE;

    /* --- Export --- */

    window.SparkCartClient = SparkCartClient;

})();
