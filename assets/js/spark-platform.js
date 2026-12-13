/**
 * Spark Platform Compatibility Layer
 *
 * Replaces platform's core_js (which depends on jQuery) with vanilla JS
 * equivalents. This allows Spark to run without jQuery entirely.
 *
 * What this replaces from core_js:
 * - core.refresh_csrf() - CSRF token refresh (already vanilla in platform)
 * - core.language_switcher.init() - Language select auto-submit
 * - core.currency_switcher.init() - Currency select auto-submit
 *   (both now wait for the CSRF refresh, like the region selector)
 * - core.subscription.init() - Subscription option handling
 * - core.delete_confirmation.init() - Delete confirmation dialogs
 * - core.cart.init() - Cart page quantity/frequency auto-submit and line removal
 * - funnel.init() / funnel.basket.init() - Cart open on add, basket callbacks
 * - core.theme_settings_preview - Theme Editor preview: hides the editor's
 *   loading overlay and carries the preview session id on links and forms
 *
 * What was already vanilla in platform and is NOT replaced:
 * - side_cart.js uses vanilla JS + GraphQL internally
 * - cart.js basic cart operations
 *
 * What is intentionally dropped:
 * - jquery.validate.min.js - Use HTML5 validation instead
 * - core.variant.init() - Was empty function, Spark has its own variant picker
 *
 * Preview-session visibility is provided separately by spark-preview.js.
 */

(function() {
    'use strict';

    // --- CSRF Token Refresh ---
    // Fetches a fresh CSRF token and updates all hidden inputs. Resolves true
    // once the inputs carry the fresh token, false when the request fails,
    // times out, or returns no token; it never rejects. Forms still post with
    // the cached token when it resolves false.
    var CSRF_ATTEMPT_MS = 3000;
    var SWITCH_WAIT_MS = 6000;

    async function refreshCSRF() {
        var controller = typeof AbortController === 'function' ? new AbortController() : null;
        var timer = controller ? setTimeout(function() { controller.abort(); }, CSRF_ATTEMPT_MS) : null;
        try {
            var options = { credentials: 'same-origin' };
            if (controller) options.signal = controller.signal;
            var response = await fetch('/csrf/', options);
            if (!response || response.ok === false) return false;
            var data = await response.json();
            if (!data || !data.csrfToken) return false;
            var inputs = document.querySelectorAll('input[name="csrfmiddlewaretoken"][type="hidden"]');
            inputs.forEach(function(input) {
                input.value = data.csrfToken;
            });
            return true;
        } catch(e) {
            return false;
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    var csrfReady = null;

    function attemptCSRF() {
        csrfReady = refreshCSRF();
        return csrfReady;
    }

    // Page load: one attempt and one retry.
    function refreshOnLoad() {
        attemptCSRF().then(function(ok) {
            if (!ok) attemptCSRF();
        });
    }

    // Settles true once the page's tokens are fresh. Waits for the attempt in
    // flight (following the load retry if one starts); if the page's last
    // attempt failed, makes a new attempt with its own retry.
    function freshCSRF() {
        var current = csrfReady || attemptCSRF();
        return current.then(function(ok) {
            if (ok) return true;
            if (csrfReady !== current) return freshCSRF();
            return attemptCSRF().then(function(again) {
                return again || attemptCSRF();
            });
        });
    }

    // --- Market Switching ---
    // The region selector forms and the single-market currency and language
    // selects all change the shopper's market. A switch waits for the CSRF
    // refresh (capped at SWITCH_WAIT_MS, then it posts with the cached token),
    // and while one switch waits every other switch is ignored, so a double
    // click or a second choice never sends a second POST.
    var SWITCH_RELEASE_MS = 10000;
    var pendingSwitch = null;
    var pendingTimer = null;
    var pendingSelectValue = null;

    function switchButtons() {
        return document.querySelectorAll('form[data-region-form] button[type="submit"]');
    }

    function clearPendingSwitch() {
        if (pendingTimer) clearTimeout(pendingTimer);
        pendingTimer = null;
        if (pendingSwitch && pendingSwitch.removeAttribute) pendingSwitch.removeAttribute('aria-busy');
        pendingSwitch = null;
        pendingSelectValue = null;
        switchButtons().forEach(function(button) {
            button.removeAttribute('aria-disabled');
        });
    }

    // Returns false when another switch is already pending.
    function submitSwitch(form) {
        if (pendingSwitch) return false;
        pendingSwitch = form;
        form.setAttribute('aria-busy', 'true');
        switchButtons().forEach(function(button) {
            if (!form.contains(button)) button.setAttribute('aria-disabled', 'true');
        });
        var sent = false;
        function send() {
            if (sent || pendingSwitch !== form) return;
            sent = true;
            if (pendingTimer) clearTimeout(pendingTimer);
            form.submit();
            // If the navigation is stopped or blocked, release the lock so the
            // shopper can switch again without reloading.
            pendingTimer = setTimeout(clearPendingSwitch, SWITCH_RELEASE_MS);
        }
        pendingTimer = setTimeout(send, SWITCH_WAIT_MS);
        freshCSRF().then(send, send);
        return true;
    }

    function selectedValue(select) {
        var chosen = null;
        Array.prototype.forEach.call(select.options || [], function(option) {
            if (option.selected) chosen = option.value;
        });
        return chosen;
    }

    // Put a select back on the given value, or on the option the page
    // rendered as selected when value is null.
    function restoreSelect(select, value) {
        Array.prototype.forEach.call(select.options || [], function(option) {
            option.selected = value === null ? option.defaultSelected : option.value === value;
        });
    }

    function initMarketSwitching() {
        document.addEventListener('submit', function(e) {
            var form = e.target;
            if (!form || !form.matches || !form.matches('form[data-region-form]')) return;
            e.preventDefault();
            submitSwitch(form);
        });

        ['set-currency', 'set-language'].forEach(function(id) {
            var form = document.getElementById(id);
            if (!form) return;
            form.addEventListener('change', function(e) {
                var select = e.target;
                if (!select || select.tagName !== 'SELECT') return;
                var value = selectedValue(select);
                if (submitSwitch(form)) {
                    pendingSelectValue = value;
                    return;
                }
                // The pending POST serialises this form when it is sent, so a
                // second change to the same select goes back to the first choice.
                restoreSelect(select, pendingSwitch === form ? pendingSelectValue : null);
            });
        });

        // A page restored from the back/forward cache can switch again. The
        // first load fires pageshow too, so only a restore clears the switch:
        // a click made before the page finished loading must still post.
        if (window.addEventListener) {
            window.addEventListener('pageshow', function(e) {
                if (e && e.persisted) clearPendingSwitch();
            });
        }
    }

    // --- Region Selector Disclosure ---
    // Escape closes an open selector and returns focus to its summary. The
    // listener runs in the capture phase on document, so it sees Escape
    // wherever focus is (Safari does not focus a clicked summary, and
    // #mobile-nav focuses its close button) and stops it before the listener
    // that closes #mobile-nav. A click outside closes the selector.
    function initRegionSelectors() {
        var selectors = document.querySelectorAll('details[data-region-selector]');
        if (!selectors.length) return;
        document.addEventListener('keydown', function(e) {
            if (e.key !== 'Escape') return;
            var open = null;
            selectors.forEach(function(details) {
                if (!details.open) return;
                if (!open || details.contains(e.target)) open = details;
            });
            if (!open) return;
            e.stopPropagation();
            open.open = false;
            var summary = open.querySelector('summary');
            if (summary) summary.focus();
        }, true);
        document.addEventListener('click', function(e) {
            selectors.forEach(function(details) {
                if (details.open && !details.contains(e.target)) details.open = false;
            });
        });
    }

    // --- Delete Confirmation ---
    // Confirm before deleting items (account pages, etc.)
    function initDeleteConfirmation() {
        document.addEventListener('click', function(e) {
            var el = e.target.closest(':not(form)[data-delete-id]');
            if (!el) return;
            var messages = window.SparkI18n || {};
            if (!confirm(messages.deleteConfirm || 'Are you sure you want to delete?')) {
                e.stopImmediatePropagation();
                e.preventDefault();
                return;
            }
            // Add hidden ID input and submit parent form
            var form = el.closest('form');
            if (form) {
                var input = form.querySelector('input[name="id"]');
                if (!input) {
                    input = document.createElement('input');
                    input.type = 'hidden';
                    input.name = 'id';
                    form.appendChild(input);
                }
                input.value = el.getAttribute('data-delete-id');
                form.submit();
            }
        });
    }

    // --- Subscription Options ---
    // Handle subscription vs one-time purchase toggle on PDP
    function initSubscription() {
        var options = document.getElementById('id_subscription_options');
        if (!options) return;

        // Show/hide subscription options based on product option selection
        var oneTimeBtn = document.getElementById('product-option-1');
        var subscriptionBtn = document.getElementById('product-option-2');

        if (oneTimeBtn) {
            oneTimeBtn.addEventListener('click', function() {
                if (options) options.style.display = 'none';
                // Clear subscription interval when switching to one-time
                var intervalInput = document.querySelector('input[name="subscription_interval"]');
                if (intervalInput) intervalInput.value = '';
            });
        }

        if (subscriptionBtn) {
            subscriptionBtn.addEventListener('click', function() {
                if (options) options.style.display = '';
                // Set default subscription interval
                var firstOption = options.querySelector('input[type="radio"]');
                if (firstOption) firstOption.checked = true;
            });
        }

        // Label clicks within subscription options
        options.addEventListener('click', function(e) {
            var label = e.target.closest('label');
            if (!label) return;
            var radio = label.querySelector('input[type="radio"]');
            if (radio) {
                radio.checked = true;
                // Update hidden field if present
                var hidden = document.querySelector('input[name="subscription_option"]');
                if (hidden) hidden.value = radio.value;
            }
        });

        // Subscription range (frequency) select changes
        var subLineForm = document.getElementById('subscription_line_form');
        if (subLineForm) {
            subLineForm.addEventListener('change', function(e) {
                if (e.target.tagName === 'SELECT') {
                    // Auto-submit subscription frequency changes
                    subLineForm.submit();
                }
            });
        }

        // Price update on subscription change
        var priceInputs = document.querySelectorAll('input[name="prod-price"]');
        priceInputs.forEach(function(input) {
            input.addEventListener('change', function() {
                var priceDisplay = document.querySelector('[data-subscription-price]');
                if (priceDisplay) priceDisplay.textContent = input.value;
            });
        });
    }

    // --- Cart Modal Integration ---
    // Replace funnel.basket.init() cart-open behavior.
    // openSideCart=1 cookie handling lives in spark-cart-loader.js, which loads
    // before this file and lazy-loads the drawer stack before opening it.
    function initCartIntegration() {
        // Handle remove buttons in side cart (platform renders these)
        document.addEventListener('click', function(e) {
            var removeBtn = e.target.closest('button[data-behaviours~="remove"]');
            if (!removeBtn) return;
            var span = e.target.closest('[data-id]');
            if (span && span.getAttribute('aria-hidden') === 'false') {
                var lineId = span.getAttribute('data-id');
                if (lineId && window.sidecart && sidecart.basket) {
                    sidecart.basket.removeBasketLine(lineId);
                }
            }
            e.preventDefault();
        });
    }

    // --- Cart Page Formset ---
    // The cart page renders one formset row per line. A quantity or
    // subscription frequency change submits the form; the remove link ticks
    // the row's hidden DELETE checkbox and submits.
    function initCartFormset() {
        var form = document.getElementById('cart_formset');
        if (!form) return;
        form.addEventListener('change', function(e) {
            var field = e.target;
            if (field && field.name && /-(quantity|subscription_range)$/.test(field.name)) {
                form.submit();
            }
        });
        form.addEventListener('click', function(e) {
            var link = e.target && e.target.closest ? e.target.closest('.remove-from-cart') : null;
            if (!link) return;
            e.preventDefault();
            var box = link.querySelector('input[type="checkbox"]');
            if (!box) return;
            box.checked = true;
            form.submit();
        });
    }

    // --- Theme Editor Preview ---
    // Replaces core.theme_settings_preview. The Theme Editor frames the
    // storefront in #iframePreviewTheme and lays a .theme-loading-overlay
    // over it that only the framed page removes; while it stays, the preview
    // cannot be scrolled or clicked. The editor's iframe src carries the
    // preview session id (tspid, or cspid for checkout) that shows unsaved
    // settings; every same-host link and form inside the preview keeps it so
    // navigating does not fall back to the saved settings.
    function initThemeEditorPreview() {
        var frame;
        try {
            if (window.parent === window) return;
            frame = window.parent.document.getElementById('iframePreviewTheme');
        } catch (e) {
            return; // parent on another origin: not the Theme Editor
        }
        if (!frame) return;

        function setOverlay(show) {
            try {
                var overlay = window.parent.document.querySelector('.theme-loading-overlay');
                if (overlay) overlay.style.display = show ? '' : 'none';
            } catch (e) {}
        }
        setOverlay(false);
        // Cover the preview again only once a navigation really starts (a
        // download or a cancelled click never fires pagehide), and uncover it
        // when the browser restores this page from its back/forward cache
        // without running scripts again.
        window.addEventListener('pagehide', function() { setOverlay(true); });
        window.addEventListener('pageshow', function(e) { if (e.persisted) setOverlay(false); });

        var src;
        try { src = new URL(frame.src); } catch (e) { return; }
        var ids = [];
        ['tspid', 'cspid'].forEach(function(name) {
            var value = src.searchParams.get(name);
            if (value) ids.push([name, value]);
        });
        if (!ids.length) return;

        function previewUrl(location) {
            var url;
            try { url = new URL(location, window.location.href); } catch (e) { return null; }
            if (url.origin !== src.origin) return null;
            ids.forEach(function(pair) { url.searchParams.set(pair[0], pair[1]); });
            return url;
        }

        // Forms: a GET form replaces the action's query string with its own
        // fields, so it carries the ids as hidden inputs; other forms carry
        // them in the action.
        document.querySelectorAll('form').forEach(function(form) {
            var method = (form.getAttribute('method') || 'get').toLowerCase();
            if (method === 'get') {
                if (!previewUrl(form.getAttribute('action') || window.location.href)) return;
                ids.forEach(function(pair) {
                    if (form.querySelector('input[name="' + pair[0] + '"]')) return;
                    var input = document.createElement('input');
                    input.type = 'hidden';
                    input.name = pair[0];
                    input.value = pair[1];
                    form.appendChild(input);
                });
            } else {
                var url = previewUrl(form.getAttribute('action') || window.location.href);
                if (url) form.setAttribute('action', url.href);
            }
        });

        // Links: rewrite the href as the click goes through, after every other
        // handler has had its say, so links that Spark handles itself (the
        // cart drawer, menus) and same-page anchors are left alone. The
        // composed path reaches links inside shadow roots.
        document.addEventListener('click', function(e) {
            if (e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            var path = e.composedPath ? e.composedPath() : [e.target];
            var link = null;
            for (var i = 0; i < path.length; i++) {
                if (path[i] && path[i].tagName === 'A' && path[i].hasAttribute('href')) { link = path[i]; break; }
            }
            if (!link || link.hasAttribute('download')) return;
            if (link.target && link.target !== '_self') return;
            var href = link.getAttribute('href');
            if (!href || href.charAt(0) === '#') return;
            var url = previewUrl(link.href);
            if (!url) return;
            var here = new URL(window.location.href);
            if (url.hash && url.pathname === here.pathname && url.search === here.search) return;
            link.href = url.href;
        });
    }

    // --- Init ---
    // Run after DOM is ready (this script loads after the DOM)
    // First, so a failure further down never leaves the editor preview frozen.
    initThemeEditorPreview();
    refreshOnLoad();
    initMarketSwitching();
    initRegionSelectors();
    initDeleteConfirmation();
    initSubscription();
    initCartIntegration();
    initCartFormset();

})();
