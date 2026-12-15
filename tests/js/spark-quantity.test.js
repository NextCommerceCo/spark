const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const SCRIPT = path.join(ROOT, 'assets', 'js', 'components', 'spark-quantity.js');
const SOURCE = fs.readFileSync(SCRIPT, 'utf8');

class FakeNode {
    constructor(id) {
        this.id = id;
        this.attributes = {};
        this.listeners = {};
        this.disabled = false;
        this.value = '';
        this.children = [];
    }
    getAttribute(name) {
        return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
    }
    setAttribute(name, value) {
        const old = this.getAttribute(name);
        this.attributes[name] = String(value);
        if (this.attributeChangedCallback && (this.constructor.observedAttributes || []).includes(name)) {
            this.attributeChangedCallback(name, old, String(value));
        }
    }
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name); }
    removeAttribute(name) {
        const old = this.getAttribute(name);
        delete this.attributes[name];
        if (this.attributeChangedCallback && (this.constructor.observedAttributes || []).includes(name)) {
            this.attributeChangedCallback(name, old, null);
        }
    }
    addEventListener(type, callback) { (this.listeners[type] = this.listeners[type] || []).push(callback); }
    dispatchEvent(event) {
        for (const callback of (this.listeners[event.type] || []).slice()) callback(event);
        return true;
    }
    appendChild(child) { this.children.push(child); return child; }
}

function load() {
    let registered = null;
    const context = {
        console: console,
        CustomEvent: function CustomEvent(type, init) {
            this.type = type;
            this.detail = init && init.detail;
        },
        document: {
            createElement: function(tag) {
                const node = new FakeNode(tag);
                if (tag === 'template') node.content = { cloneNode: function() { return {}; } };
                return node;
            }
        },
        customElements: {
            get: function() { return registered; },
            define: function(name, cls) { registered = cls; }
        }
    };
    class FakeHTMLElement extends FakeNode {
        attachShadow() {
            const parts = { qty: new FakeNode('qty'), dec: new FakeNode('dec'), inc: new FakeNode('inc') };
            this.shadowRoot = {
                appendChild: function() {},
                getElementById: function(id) { return parts[id]; }
            };
            return this.shadowRoot;
        }
    }
    context.HTMLElement = FakeHTMLElement;
    vm.runInNewContext(SOURCE, context, { filename: SCRIPT });
    return registered;
}

const SparkQuantity = load();

function stepper(attributes) {
    const el = new SparkQuantity();
    Object.keys(attributes || {}).forEach((name) => { el.attributes[name] = String(attributes[name]); });
    el.connectedCallback();
    return {
        el: el,
        input: el.shadowRoot.getElementById('qty'),
        dec: el.shadowRoot.getElementById('dec'),
        inc: el.shadowRoot.getElementById('inc')
    };
}

function testZeroMinAndValueAreKept() {
    const q = stepper({ min: 0, value: 0, max: 3 });
    assert.equal(q.input.value, 0, 'value 0 no longer coerces to 1');
    assert.equal(q.input.getAttribute('aria-valuemin'), '0');
    assert.equal(q.dec.disabled, true);
    assert.equal(q.inc.disabled, false);
    q.inc.dispatchEvent({ type: 'click' });
    assert.equal(q.el.getAttribute('value'), '1');
    q.dec.dispatchEvent({ type: 'click' });
    assert.equal(q.el.getAttribute('value'), '0', 'stepping down reaches 0');
}

function testPdpDefaultsAreUnchanged() {
    const bare = stepper({});
    assert.equal(bare.input.value, 1);
    assert.equal(bare.input.getAttribute('aria-valuemin'), '1');
    assert.equal(bare.input.getAttribute('aria-valuemax'), '99');
    const pdp = stepper({ name: 'quantity', value: 1, min: 1, max: 15 });
    assert.equal(pdp.input.value, 1);
    assert.equal(pdp.dec.disabled, true);
    assert.equal(pdp.el.children[0].value, 1, 'the hidden form input still carries the value');
    const junk = stepper({ min: 'x', value: '', max: 'y' });
    assert.equal(junk.input.value, 1, 'unparseable attributes fall back to the old defaults');
}

function testDisabledLocksBothButtonsAndTheInput() {
    const q = stepper({ min: 0, value: 0, max: 5, disabled: '' });
    assert.equal(q.dec.disabled, true);
    assert.equal(q.inc.disabled, true);
    assert.equal(q.input.disabled, true);
    q.el.removeAttribute('disabled');
    assert.equal(q.inc.disabled, false);
    assert.equal(q.input.disabled, false);
}

function testLabelsAreLocalizable() {
    const english = stepper({});
    assert.equal(english.dec.getAttribute('aria-label'), 'Decrease quantity');
    assert.equal(english.inc.getAttribute('aria-label'), 'Increase quantity');
    assert.equal(english.input.getAttribute('aria-label'), null);
    const french = stepper({ 'decrease-label': 'Diminuer', 'increase-label': 'Augmenter', label: 'Quantite de Bleu' });
    assert.equal(french.dec.getAttribute('aria-label'), 'Diminuer');
    assert.equal(french.inc.getAttribute('aria-label'), 'Augmenter');
    assert.equal(french.input.getAttribute('aria-label'), 'Quantite de Bleu');
}

function testLoweringMaxClampsTheShownValue() {
    const q = stepper({ min: 0, value: 2, max: 5 });
    q.el.setAttribute('max', '1');
    assert.equal(q.inc.disabled, true);
    assert.equal(q.input.value, 1);
}

function testHiddenFieldStartsClamped() {
    const q = stepper({ name: 'quantity', value: 0 });
    assert.equal(q.input.value, 1, 'value 0 with the default min shows 1');
    assert.equal(q.el.children[0].value, 1, 'and the hidden form field posts 1, not 0');
}

function testJsAssetStaysAscii() {
    const offender = SOURCE.split('').find((character) => character.charCodeAt(0) > 127);
    assert.equal(offender, undefined, 'spark-quantity.js must stay ASCII-only');
}


function testMobileTouchTargets() {
    const mobile = SOURCE.split('@media (max-width: 767px)')[1];
    assert.ok(mobile);
    assert.match(mobile, /button, input \{ min-width: 44px; min-height: 44px;/);
    const drawer = fs.readFileSync(path.join(path.dirname(SCRIPT), 'spark-cart-drawer.js'), 'utf8');
    assert.match(drawer, /@media \(max-width: 767px\)[^@]*\.spark-drawer-qty-btn \{ min-width: 44px; min-height: 44px;/);
}

const tests = [
    ['testMobileTouchTargets', testMobileTouchTargets],
    ['zero min and value are kept', testZeroMinAndValueAreKept],
    ['PDP defaults are unchanged', testPdpDefaultsAreUnchanged],
    ['disabled locks both buttons and the input', testDisabledLocksBothButtonsAndTheInput],
    ['labels are localizable', testLabelsAreLocalizable],
    ['lowering max clamps the shown value', testLoweringMaxClampsTheShownValue],
    ['hidden field starts clamped', testHiddenFieldStartsClamped],
    ['JavaScript asset stays ASCII', testJsAssetStaysAscii]
];

for (const test of tests) {
    test[1]();
    console.log('ok - ' + test[0]);
}
console.log(tests.length + ' spark-quantity tests passed');
