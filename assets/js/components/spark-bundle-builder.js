/**
 * <spark-bundle-builder> Web Component
 *
 * Light DOM bundle builder for templates/catalogue/product.bundle.html. The
 * shopper picks exactly `data-size` items with one <spark-quantity> per choice
 * and adds them in one addCartLines call. Every line carries the property
 * `Bundle: <data-bundle-label>`. The price comes from a dashboard Offer; this
 * component never computes one.
 *
 * addCartLines is all or nothing, so the builder never changes the cart
 * itself. Before adding, it reads the cart and records the quantity of each
 * line that already carries this bundle's property. On success it checks
 * that every pick raised its line by at least the picked quantity (the whole
 * pick on a cart the client recreated mid-add). A refused add leaves the cart
 * as it was: the builder keeps the picks and shows an error. When the outcome
 * is uncertain (the request failed, a success it cannot confirm, or a refusal
 * whose cart shows this bundle's lines changed), it announces the newest cart,
 * opens the drawer, keeps the picks and asks the shopper to check the cart.
 *
 * Attributes:
 *   data-size              - Items per bundle (default 3)
 *   data-allow-duplicates  - "false" caps each product at 1 (the server also renders max="1")
 *   data-bundle-label      - Line property value, for example "Build your box (3)"
 *   data-count-template    - Count text with __COUNT__ for the running total
 *   data-label-loading, data-label-added, data-error-failed,
 *   data-error-check-cart, data-error-connection - Localized strings
 *   graphql-url            - Storefront GraphQL endpoint
 *
 * Events:
 *   spark:cart:added once on success, through SparkEvents.cartAdded, with
 *   productId null, quantity the total picked, detail.lines the
 *   { productPk, quantity } list and detail.source "bundle".
 */

(function() {
    'use strict';

    var PROPERTY_KEY = 'Bundle';
    var SUCCESS_DURATION = 2000;
    var SHAKE_DURATION = 400;

    function toInt(value, fallback) {
        var parsed = parseInt(value, 10);
        return isNaN(parsed) ? fallback : parsed;
    }

    /** Map product pk -> { lineId, quantity } for cart lines carrying this bundle's property. */
    function bundleLines(cart, label) {
        var map = {};
        var lines = (cart && cart.lines) || [];
        for (var i = 0; i < lines.length; i++) {
            var line = lines[i];
            var props = line.properties || [];
            var matches = false;
            for (var j = 0; j < props.length; j++) {
                if (props[j] && props[j].key === PROPERTY_KEY && props[j].value === label) {
                    matches = true;
                    break;
                }
            }
            if (matches && line.product) {
                map[line.product.pk] = { lineId: String(line.pk), quantity: line.quantity };
            }
        }
        return map;
    }

    /** Collect the platform's error messages from whatever shape `errors` takes; `code` values stay internal. */
    function errorMessages(errors) {
        var found = [];
        (function walk(node, depth) {
            if (node == null || depth > 6) return;
            if (typeof node === 'string') {
                if (found.indexOf(node) === -1) found.push(node);
                return;
            }
            if (typeof node !== 'object') return;
            if (typeof node.message === 'string') {
                walk(node.message, depth + 1);
                return;
            }
            var keys = Object.keys(node);
            for (var i = 0; i < keys.length; i++) {
                if (keys[i] !== 'code') walk(node[keys[i]], depth + 1);
            }
        })(errors, 0);
        return found;
    }

    function dispatch(name, detail) {
        document.dispatchEvent(new CustomEvent(name, { detail: detail, bubbles: true }));
    }

    class SparkBundleBuilder extends HTMLElement {
        connectedCallback() {
            if (this._ready) return;
            this._ready = true;

            this._size = toInt(this.getAttribute('data-size'), 3);
            this._label = this.getAttribute('data-bundle-label') || '';
            this._countTemplate = this.getAttribute('data-count-template') || '__COUNT__';
            this._steppers = Array.prototype.slice.call(this.querySelectorAll('spark-quantity[data-bundle-pk]'));
            // A choice's cap is the most it can ever hold: 0 when sold out, 1 when repeats are off.
            var distinct = this.getAttribute('data-allow-duplicates') === 'false';
            this._caps = this._steppers.map(function(stepper) {
                if (stepper.hasAttribute('disabled')) return 0;
                var cap = Math.max(toInt(stepper.getAttribute('max'), 1), 0);
                return distinct ? Math.min(cap, 1) : cap;
            });
            this._pks = this._steppers.map(function(stepper) {
                return toInt(stepper.getAttribute('data-bundle-pk'), 0);
            });
            // A product listed twice shares one cart line, so its cap is per product, not per stepper.
            this._productCaps = {};
            for (var c = 0; c < this._pks.length; c++) {
                this._productCaps[this._pks[c]] = Math.max(this._productCaps[this._pks[c]] || 0, this._caps[c]);
            }
            this._button = this.querySelector('[data-bundle-add]');
            this._countEl = this.querySelector('[data-bundle-count]');
            this._errorEl = this.querySelector('[data-bundle-error]');
            this._lowStockEl = this.querySelector('[data-bundle-low-stock]');
            this._buttonText = this._button ? this._button.textContent.trim() : '';
            this._busy = false;
            this._successTimer = null;

            var graphqlUrl = this.getAttribute('graphql-url') || '/api/graphql/';
            this._client = typeof window.SparkCartClient === 'function' ? new window.SparkCartClient(graphqlUrl) : null;

            var self = this;
            this.addEventListener('change', function(e) {
                var target = e.target;
                if (target && target.hasAttribute && target.hasAttribute('data-bundle-pk')) self._update();
            });
            if (this._button) {
                this._button.addEventListener('click', function() {
                    self._add();
                });
            }

            if (!this._reachable()) {
                if (this._button) this._button.hidden = true;
                if (this._lowStockEl) this._lowStockEl.hidden = false;
            }
            this._update();
        }

        _reachable() {
            var total = 0;
            for (var pk in this._productCaps) {
                if (Object.prototype.hasOwnProperty.call(this._productCaps, pk)) total += this._productCaps[pk];
            }
            return total >= this._size;
        }

        _quantity(stepper) {
            return Math.max(toInt(stepper.getAttribute('value'), 0), 0);
        }

        /**
         * One pick per product. The same product can reach the builder twice (a parent
         * and one of its own children both in Bundle Choices), and the cart merges both
         * into one line, so the add and the landed check both count per product.
         */
        _picks() {
            var picks = [];
            var byPk = {};
            for (var i = 0; i < this._steppers.length; i++) {
                var quantity = this._quantity(this._steppers[i]);
                if (quantity <= 0) continue;
                var pk = toInt(this._steppers[i].getAttribute('data-bundle-pk'), 0);
                if (byPk[pk]) {
                    byPk[pk].quantity += quantity;
                } else {
                    byPk[pk] = { productPk: pk, quantity: quantity };
                    picks.push(byPk[pk]);
                }
            }
            return picks;
        }

        _total() {
            var total = 0;
            for (var i = 0; i < this._steppers.length; i++) total += this._quantity(this._steppers[i]);
            return total;
        }

        _update() {
            var total = this._total();
            var remaining = Math.max(this._size - total, 0);
            var used = {};
            for (var u = 0; u < this._steppers.length; u++) {
                used[this._pks[u]] = (used[this._pks[u]] || 0) + this._quantity(this._steppers[u]);
            }
            // Each stepper can rise only as far as the bundle and its product have room,
            // so the total never passes the size and a product never passes its cap
            // (1 when repeat picks are off), even when it is listed twice.
            for (var i = 0; i < this._steppers.length; i++) {
                if (this._caps[i] === 0) continue;
                var own = this._quantity(this._steppers[i]);
                var productRoom = Math.max(this._productCaps[this._pks[i]] - used[this._pks[i]], 0);
                var max = Math.min(this._caps[i], own + remaining, own + productRoom);
                if (this._steppers[i].getAttribute('max') !== String(max)) {
                    this._steppers[i].setAttribute('max', String(max));
                }
            }
            if (this._countEl) {
                this._countEl.textContent = this._countTemplate.replace('__COUNT__', String(total));
            }
            if (this._button) {
                this._button.disabled = this._busy || !this._client || total !== this._size;
            }
        }

        _setBusy(busy) {
            this._busy = busy;
            if (busy) {
                this.setAttribute('aria-busy', 'true');
            } else {
                this.removeAttribute('aria-busy');
            }
            for (var i = 0; i < this._steppers.length; i++) {
                if (this._caps[i] === 0) continue;
                if (busy) {
                    this._steppers[i].setAttribute('disabled', '');
                } else {
                    this._steppers[i].removeAttribute('disabled');
                }
            }
            if (this._button) {
                if (busy) {
                    // The label stays for screen readers; CSS hides it behind the spinner.
                    this._button.textContent = this.getAttribute('data-label-loading') || this._buttonText;
                    this._button.setAttribute('data-state', 'loading');
                } else if (this._successTimer === null) {
                    // A successful add shows the added label until its timer runs out.
                    this._button.textContent = this._buttonText;
                    if (this._button.getAttribute('data-state') === 'loading') this._button.removeAttribute('data-state');
                }
            }
            this._update();
        }

        _clearError() {
            if (!this._errorEl) return;
            this._errorEl.textContent = '';
            this._errorEl.hidden = true;
        }

        _showError(message, details) {
            if (!this._errorEl) return;
            var text = message || '';
            if (details && details.length) text += ' ' + details.join(' ');
            this._errorEl.textContent = text;
            this._errorEl.hidden = false;
        }

        /** Show the error under the button and shake the button, as the PDP add-to-cart does. */
        _fail(message, details) {
            this._showError(message, details);
            var button = this._button;
            if (!button) return;
            button.setAttribute('data-state', 'error');
            setTimeout(function() {
                if (button.getAttribute('data-state') === 'error') button.removeAttribute('data-state');
            }, SHAKE_DURATION);
        }

        _reset() {
            for (var i = 0; i < this._steppers.length; i++) {
                if (this._caps[i] === 0) continue;
                this._steppers[i].setAttribute('max', String(this._caps[i]));
                this._steppers[i].setAttribute('value', '0');
            }
            this._update();
        }

        /** The outcome is uncertain: show the shopper the cart as it is now, and keep the picks. */
        _checkCart(cart, details) {
            if (cart && window.SparkEvents && SparkEvents.cartUpdated) {
                SparkEvents.cartUpdated(cart, 'update');
            } else if (cart) {
                dispatch('spark:cart:updated', { cart: cart, count: cart.numItems, action: 'update' });
            }
            if (window.SparkCartLoader && SparkCartLoader.open) {
                SparkCartLoader.open().catch(function() {});
            } else if (window.SparkSideCart && SparkSideCart.open) {
                SparkSideCart.open();
            }
            this._fail(this.getAttribute('data-error-check-cart'), details);
        }

        _succeed(cart, picks, total) {
            var lines = picks.map(function(pick) {
                return { productPk: pick.productPk, quantity: pick.quantity };
            });
            if (window.SparkEvents && SparkEvents.cartAdded) {
                SparkEvents.cartAdded(cart, null, total, { lines: lines, source: 'bundle' });
            } else {
                dispatch('spark:cart:added', {
                    cart: cart, count: cart ? cart.numItems : 0, action: 'add',
                    productId: null, quantity: total, lines: lines, source: 'bundle'
                });
            }
            this._reset();
            var button = this._button;
            var self = this;
            if (button) {
                button.textContent = this.getAttribute('data-label-added') || this._buttonText;
                button.setAttribute('data-state', 'added');
                if (this._successTimer !== null) clearTimeout(this._successTimer);
                this._successTimer = setTimeout(function() {
                    self._successTimer = null;
                    if (self._busy) return;
                    button.textContent = self._buttonText;
                    button.removeAttribute('data-state');
                }, SUCCESS_DURATION);
            }
        }

        /**
         * True when every pick raised its line by at least the picked quantity. Another
         * tab can add the same bundle at the same time, so more than the pick still counts.
         * On a cart the client recreated mid-add, the old cart's quantities do not apply.
         */
        _landed(cart, before, beforeId, picks) {
            if (!cart) return false;
            var sameCart = !beforeId || !cart.id || cart.id === beforeId;
            var now = bundleLines(cart, this._label);
            return picks.every(function(pick) {
                var was = sameCart && before[pick.productPk] ? before[pick.productPk].quantity : 0;
                var has = now[pick.productPk] ? now[pick.productPk].quantity : 0;
                return has - was >= pick.quantity;
            });
        }

        /** True when this bundle's lines differ from the pre-add read, or the cart was recreated. */
        _changed(cart, before, beforeId) {
            if (beforeId && cart.id && cart.id !== beforeId) return true;
            var now = bundleLines(cart, this._label);
            var pks = Object.keys(now).concat(Object.keys(before));
            return pks.some(function(pk) {
                var was = before[pk] ? before[pk].quantity : 0;
                var has = now[pk] ? now[pk].quantity : 0;
                return was !== has;
            });
        }

        _refreshUncertainCart(details) {
            var self = this;
            return this._client.getCart().then(function(cart) {
                self._checkCart(cart, details);
            }, function() {
                self._checkCart(null, details);
            });
        }

        _add() {
            if (this._busy || !this._client || this._total() !== this._size) return;
            var self = this;
            var client = this._client;
            var label = this._label;
            var picks = this._picks();
            var total = this._total();
            var failed = this.getAttribute('data-error-failed');
            var before = {};
            var beforeId = null;
            var sent = false;

            // A new add ends any earlier success label, so a failure here restores the button text.
            if (this._successTimer !== null) {
                clearTimeout(this._successTimer);
                this._successTimer = null;
            }
            this._clearError();
            this._setBusy(true);
            if (window.SparkCartLoader && SparkCartLoader.ensureDrawer) {
                SparkCartLoader.ensureDrawer().catch(function() {});
            }

            // The client keeps no cart, and window.SparkCartInitialCart can be stale: read it now.
            return client.getCart().then(function(cart) {
                before = bundleLines(cart, label);
                beforeId = cart && cart.id ? cart.id : null;
                sent = true;
                return client.addLines(picks.map(function(pick) {
                    var properties = {};
                    properties[PROPERTY_KEY] = label;
                    return { productPk: pick.productPk, quantity: pick.quantity, properties: properties };
                }));
            }).then(function(result) {
                var cart = result && result.cart;
                var details = errorMessages(result && result.errors);
                if (!cart && (!result || result.success !== false)) {
                    return self._refreshUncertainCart(details);
                }
                if (result && result.success) {
                    if (self._landed(cart, before, beforeId, picks)) {
                        self._succeed(cart, picks, total);
                    } else {
                        self._checkCart(cart, details);
                    }
                    return;
                }
                // A refused addCartLines adds nothing. If the returned cart says otherwise, show it.
                if (cart && self._changed(cart, before, beforeId)) {
                    self._checkCart(cart, details);
                } else {
                    self._fail(failed, details);
                }
            }, function(err) {
                var connection = err && err.message && err.message.toLowerCase().indexOf('timeout') !== -1;
                var details = connection ? [self.getAttribute('data-error-connection')] : [];
                // The first cart read failed: nothing was sent, so the cart is unchanged.
                if (!sent) {
                    self._fail(failed, details);
                    return;
                }
                // The add request failed, so whether it landed is unknown: show the cart as it is now.
                return self._refreshUncertainCart(details);
            }).then(function() {
                self._setBusy(false);
            }, function(err) {
                self._setBusy(false);
                self._fail(failed, []);
                if (window.console) console.error('[spark-bundle-builder]', err);
            });
        }
    }

    SparkBundleBuilder.bundleLines = bundleLines;
    SparkBundleBuilder.errorMessages = errorMessages;

    if (!customElements.get('spark-bundle-builder')) {
        customElements.define('spark-bundle-builder', SparkBundleBuilder);
    }
})();
