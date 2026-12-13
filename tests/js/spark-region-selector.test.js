// Market switching in spark-platform.js: region selector forms and the
// single-market footer selects wait for the CSRF refresh (capped), only one
// switch can be pending, and the disclosure handles Escape and outside clicks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const PLATFORM_JS = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'spark-platform.js'), 'utf8');

class FakeElement {
    constructor(props) {
        Object.assign(this, props || {});
        this.listeners = {};
        this.attributes = {};
        this.children = [];
    }
    addEventListener(name, callback) {
        (this.listeners[name] = this.listeners[name] || []).push(callback);
    }
    dispatch(type, props) {
        const event = Object.assign({
            type: type,
            defaultPrevented: false,
            propagationStopped: false,
            preventDefault() { this.defaultPrevented = true; },
            stopPropagation() { this.propagationStopped = true; },
        }, props || {});
        for (const callback of (this.listeners[type] || []).slice()) callback(event);
        return event;
    }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    getAttribute(name) { return name in this.attributes ? this.attributes[name] : null; }
    contains(node) { return node === this || this.children.some((child) => child.contains(node)); }
    closest() { return null; }
}

function makeTimers() {
    let now = 0;
    let queue = [];
    return {
        setTimeout(fn, ms) { const t = { fn, at: now + ms }; queue.push(t); return t; },
        clearTimeout(t) { queue = queue.filter((x) => x !== t); },
        advance(ms) {
            now += ms;
            const due = queue.filter((t) => t.at <= now);
            queue = queue.filter((t) => t.at > now);
            due.forEach((t) => t.fn());
        },
    };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

function regionForm(label) {
    const button = new FakeElement({ label: label, type: 'submit' });
    const form = new FakeElement({ submitCount: 0, isRegion: true });
    form.children.push(button);
    form.button = button;
    form.matches = (selector) => selector === 'form[data-region-form]';
    form.submit = () => { form.submitCount += 1; };
    return form;
}

function selectForm(id) {
    const options = [
        { value: 'GBP', defaultSelected: true, selected: true },
        { value: 'USD', defaultSelected: false, selected: false },
    ];
    const select = new FakeElement({ tagName: 'SELECT', options: options });
    const form = new FakeElement({ id: id, submitCount: 0 });
    form.children.push(select);
    form.select = select;
    form.submit = () => { form.submitCount += 1; };
    return form;
}

// fetchPlan: list of 'ok' | 'fail' | 'hang' consumed per /csrf/ request.
function load(options) {
    const opts = options || {};
    const plan = (opts.fetchPlan || ['ok']).slice();
    const timers = makeTimers();
    const regionForms = opts.regionForms || [];
    const selectForms = opts.selectForms || [];
    const details = opts.details || [];
    const tokens = [new FakeElement({ value: 'cached' })];
    let fetchCount = 0;
    const document = new FakeElement({
        getElementById(id) { return selectForms.find((form) => form.id === id) || null; },
        querySelector() { return null; },
        querySelectorAll(selector) {
            if (selector === 'input[name="csrfmiddlewaretoken"][type="hidden"]') return tokens;
            if (selector === 'form[data-region-form] button[type="submit"]') return regionForms.map((form) => form.button);
            if (selector === 'details[data-region-selector]') return details;
            return [];
        },
    });
    const window = new FakeElement({});
    const context = {
        document: document,
        window: window,
        setTimeout: timers.setTimeout,
        clearTimeout: timers.clearTimeout,
        confirm() { return true; },
        fetch() {
            fetchCount += 1;
            const step = plan.length ? plan.shift() : 'ok';
            if (step === 'hang') return new Promise(() => {});
            if (step === 'fail') return Promise.reject(new Error('offline'));
            return Promise.resolve({ ok: true, json: () => Promise.resolve({ csrfToken: 'fresh' }) });
        },
    };
    vm.runInNewContext(PLATFORM_JS, context);
    return { document, window, timers, tokens, fetchCount: () => fetchCount };
}

(async () => {
    // A region submit waits for the refresh, then posts once with the fresh token.
    {
        const uk = regionForm('uk');
        const us = regionForm('us');
        const page = load({ regionForms: [uk, us], fetchPlan: ['hang'] });
        const event = page.document.dispatch('submit', { target: uk });
        assert.equal(event.defaultPrevented, true);
        assert.equal(uk.submitCount, 0, 'waits for the CSRF refresh');
        assert.equal(uk.getAttribute('aria-busy'), 'true');
        assert.equal(us.button.getAttribute('aria-disabled'), 'true');
        assert.equal(uk.button.getAttribute('aria-disabled'), null);

        // Double click and a second market while pending are ignored.
        const again = page.document.dispatch('submit', { target: uk });
        const second = page.document.dispatch('submit', { target: us });
        assert.equal(again.defaultPrevented, true);
        assert.equal(second.defaultPrevented, true);

        // The hung load-time request never settles: the 6 s cap sends the switch.
        page.timers.advance(5999);
        await flush();
        assert.equal(uk.submitCount, 0);
        page.timers.advance(1);
        await flush();
        assert.equal(uk.submitCount, 1, 'cap submits with the cached token');
        assert.equal(us.submitCount, 0, 'only the first switch posts');
        page.timers.advance(9999);
        await flush();
        assert.equal(uk.submitCount, 1, 'no second POST after the cap');
        page.document.dispatch('submit', { target: us });
        assert.equal(us.getAttribute('aria-busy'), null, 'still locked while the navigation may be loading');

        // A navigation that never happens releases the lock 10 s after the POST.
        page.timers.advance(1);
        assert.equal(uk.getAttribute('aria-busy'), null);
        page.document.dispatch('submit', { target: us });
        assert.equal(us.getAttribute('aria-busy'), 'true', 'a new switch works after the release');
    }

    // Fresh token on load: the switch posts as soon as the refresh has settled.
    {
        const uk = regionForm('uk');
        const page = load({ regionForms: [uk], fetchPlan: ['ok'] });
        await flush();
        assert.equal(page.tokens[0].value, 'fresh');
        page.document.dispatch('submit', { target: uk });
        await flush();
        assert.equal(uk.submitCount, 1);
        assert.equal(page.fetchCount(), 1, 'no extra refresh when the load-time one worked');
    }

    // Refresh failing at load and on retry still submits with the cached token.
    {
        const uk = regionForm('uk');
        const page = load({ regionForms: [uk], fetchPlan: ['fail', 'fail', 'fail', 'fail'] });
        for (let i = 0; i < 5; i += 1) await flush();
        assert.equal(page.fetchCount(), 2, 'load attempt and load retry');
        page.document.dispatch('submit', { target: uk });
        for (let i = 0; i < 8; i += 1) await flush();
        assert.equal(uk.submitCount, 1);
        assert.equal(page.tokens[0].value, 'cached');
        assert.equal(page.fetchCount(), 4, 'the switch makes its own attempt and retry');
    }

    // After the load-time attempts failed, a transient failure at switch time is retried.
    {
        const uk = regionForm('uk');
        const page = load({ regionForms: [uk], fetchPlan: ['fail', 'fail', 'fail', 'ok'] });
        for (let i = 0; i < 5; i += 1) await flush();
        page.document.dispatch('submit', { target: uk });
        for (let i = 0; i < 8; i += 1) await flush();
        assert.equal(page.tokens[0].value, 'fresh', 'switch-time retry refreshed the token');
        assert.equal(uk.submitCount, 1);
    }

    // A switch during the load attempt follows the load retry instead of starting its own.
    {
        const uk = regionForm('uk');
        const page = load({ regionForms: [uk], fetchPlan: ['fail', 'ok'] });
        page.document.dispatch('submit', { target: uk });
        for (let i = 0; i < 8; i += 1) await flush();
        assert.equal(page.fetchCount(), 2);
        assert.equal(page.tokens[0].value, 'fresh');
        assert.equal(uk.submitCount, 1);
    }

    // Failing once then succeeding refreshes the token before posting.
    {
        const uk = regionForm('uk');
        const page = load({ regionForms: [uk], fetchPlan: ['fail', 'ok'] });
        for (let i = 0; i < 5; i += 1) await flush();
        page.document.dispatch('submit', { target: uk });
        await flush();
        assert.equal(page.tokens[0].value, 'fresh');
        assert.equal(uk.submitCount, 1);
    }

    // Footer selects go through the same guard; a change during a pending switch is undone.
    {
        const uk = regionForm('uk');
        const currency = selectForm('set-currency');
        const page = load({ regionForms: [uk], selectForms: [currency], fetchPlan: ['hang'] });
        page.document.dispatch('submit', { target: uk });
        currency.select.options[0].selected = false;
        currency.select.options[1].selected = true;
        currency.dispatch('change', { target: currency.select });
        assert.equal(currency.select.options[0].selected, true, 'select restored');
        assert.equal(currency.select.options[1].selected, false);
        page.timers.advance(6000);
        await flush();
        assert.equal(uk.submitCount, 1);
        assert.equal(currency.submitCount, 0);
    }

    // A second change to the pending select goes back to the first choice, not the rendered one.
    {
        const currency = selectForm('set-currency');
        currency.select.options.push({ value: 'EUR', defaultSelected: false, selected: false });
        const page = load({ selectForms: [currency], fetchPlan: ['hang'] });
        const choose = (value) => currency.select.options.forEach((o) => { o.selected = o.value === value; });
        choose('USD');
        currency.dispatch('change', { target: currency.select });
        choose('EUR');
        currency.dispatch('change', { target: currency.select });
        const selected = currency.select.options.filter((o) => o.selected).map((o) => o.value);
        assert.deepEqual(selected, ['USD'], 'the first choice is what posts');
        page.timers.advance(6000);
        await flush();
        assert.equal(currency.submitCount, 1);
    }

    // A single-market select change waits for the refresh, then submits.
    {
        const language = selectForm('set-language');
        const page = load({ selectForms: [language], fetchPlan: ['ok'] });
        language.dispatch('change', { target: language.select });
        assert.equal(language.submitCount, 0);
        await flush(); await flush();
        assert.equal(language.submitCount, 1);
    }

    // The first load's pageshow (not persisted) leaves an early switch pending.
    {
        const uk = regionForm('uk');
        const page = load({ regionForms: [uk], fetchPlan: ['hang'] });
        page.document.dispatch('submit', { target: uk });
        page.window.dispatch('pageshow', { persisted: false });
        assert.equal(uk.getAttribute('aria-busy'), 'true');
        page.timers.advance(6000);
        await flush();
        assert.equal(uk.submitCount, 1, 'a click before load still posts');
    }

    // pageshow (back/forward cache) clears the pending switch.
    {
        const uk = regionForm('uk');
        const us = regionForm('us');
        const page = load({ regionForms: [uk, us], fetchPlan: ['hang', 'ok', 'ok'] });
        page.document.dispatch('submit', { target: uk });
        page.window.dispatch('pageshow', { persisted: true });
        assert.equal(uk.getAttribute('aria-busy'), null);
        assert.equal(us.button.getAttribute('aria-disabled'), null);
        page.document.dispatch('submit', { target: us });
        assert.equal(us.getAttribute('aria-busy'), 'true');
        page.timers.advance(6000);
        await flush();
        assert.equal(us.submitCount, 1);
        assert.equal(uk.submitCount, 0, 'the cleared switch never posts');
    }

    // Escape closes an open selector wherever focus is, focuses its summary, and
    // stops before the #mobile-nav listener.
    {
        const summary = { focused: false, focus() { this.focused = true; } };
        const details = new FakeElement({ open: true, querySelector: () => summary });
        const page = load({ details: [details] });
        const closeButton = new FakeElement();
        const event = page.document.dispatch('keydown', { key: 'Escape', target: closeButton });
        assert.equal(details.open, false, 'closes even with focus outside the disclosure');
        assert.equal(summary.focused, true);
        assert.equal(event.propagationStopped, true);
        const closed = page.document.dispatch('keydown', { key: 'Escape', target: closeButton });
        assert.equal(closed.propagationStopped, false, 'a closed selector lets Escape reach #mobile-nav');

        // Outside click closes; inside click does not.
        details.open = true;
        const inside = new FakeElement();
        details.children.push(inside);
        page.document.dispatch('click', { target: inside });
        assert.equal(details.open, true);
        page.document.dispatch('click', { target: new FakeElement() });
        assert.equal(details.open, false);
    }

    console.log('spark-region-selector tests passed');
})().catch((error) => {
    console.error(error);
    process.exit(1);
});
