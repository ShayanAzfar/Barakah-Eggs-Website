// Checkout: city-based areas, custom area, required pin, delivery fee (same file in website and app)
(async function () {
    const $ = id => document.getElementById(id);
    const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
    const form = $('checkoutForm'), citySel = $('custCity'), pin = $('custLocation');
    if (!form || !citySel || !pin) return;
    const api = window.BarakahAPI;

    // Pin is mandatory; capture phase runs before the page's own submit handler
    document.addEventListener('submit', e => {
        if (e.target !== form || pin.value) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        alert('Please pin your delivery location before confirming the order.');
        $('useLocationBtn').scrollIntoView({ block: 'center' });
    }, true);

    const status = $('locationPinStatus') || $('locationStatus');
    if (status && !pin.value) status.textContent = 'Required: tap the button to pin the delivery location.';

    let rates;
    try {
        rates = await (await fetch((api ? api.getApiBase() : '') + '/api/delivery')).json();
    } catch {
        return;
    }

    const area = Object.assign(document.createElement('select'), { id: 'custArea', name: 'area', required: true });
    const oldArea = $('custArea');
    area.className = oldArea.className || 'sort-select';
    oldArea.replaceWith(area);
    const other = Object.assign(document.createElement('input'), { type: 'text', placeholder: 'Type your area', maxLength: 80, hidden: true });
    other.className = 'input-field no-icon';
    other.style.marginTop = '8px';
    (area.closest('.input-wrapper') || area).after(other);
    let custom;

    function fillAreas(selected) {
        area.replaceChildren(new Option('Select area', ''));
        Object.keys(rates[citySel.value].areas).forEach(a => area.add(new Option(a, a)));
        custom = new Option('+ Add my area', '');
        custom.dataset.custom = '1';
        area.add(custom);
        other.hidden = other.required = false;
        other.value = '';
        if (!selected) return;
        if (selected in rates[citySel.value].areas) { area.value = selected; return; }
        custom.selected = true;
        custom.value = other.value = selected;
        other.hidden = false;
    }
    area.addEventListener('change', () => {
        const isCustom = Boolean(area.selectedOptions[0].dataset.custom);
        other.hidden = !isCustom;
        other.required = isCustom;
        if (isCustom) other.focus();
    });
    other.addEventListener('input', () => { custom.value = other.value.trim(); });

    // City stays in step with the top navbar selector
    function setCity(city, selectedArea) {
        if (!rates[city]) return;
        citySel.value = city;
        localStorage.setItem('selectedCity', city);
        if ($('selectedCity')) $('selectedCity').textContent = city;
        document.querySelectorAll('.city-dropdown-list li').forEach(li => li.classList.toggle('selected', li.textContent.trim() === city));
        fillAreas(selectedArea);
    }
    citySel.addEventListener('change', () => setCity(citySel.value));
    document.addEventListener('click', e => {
        const li = e.target.closest('.city-dropdown-list li');
        if (li) setCity(li.textContent.trim());
    });
    const hint = citySel.parentElement.querySelector('.field-hint');
    if (hint) hint.textContent = 'Delivery fee depends on your city and area.';
    const saved = localStorage.getItem('selectedCity');
    setCity(rates[saved] ? saved : 'Karachi');

    $('previousAddressSelect')?.addEventListener('change', e => {
        const user = read(api ? 'barakah_auth_user' : 'loggedUser', null);
        const chosen = read(`savedAddresses_${user?.email?.toLowerCase()}`, [])[e.target.value];
        if (chosen) setTimeout(() => setCity(chosen.city || 'Karachi', chosen.area));
    });

    function render() {
        const subtotal = read('freshEggsCart', []).reduce((s, i) => s + (Number(i.price) || 0) * (Number(i.quantity) || 0), 0);
        const city = rates[citySel.value];
        const fee = !subtotal || subtotal > city.freeAbove ? 0 : (city.areas[area.value] ?? city.fee);
        const discount = Math.round(subtotal * (Number(localStorage.getItem('appliedDiscount')) || 0));
        const shipEl = $('checkoutDelivery') || $('sumShipping');
        const totalEl = $('checkoutTotal') || $('sumTotal');
        if (shipEl) shipEl.textContent = fee ? `Rs ${fee.toLocaleString()}` : 'FREE';
        if (totalEl) totalEl.textContent = `Rs ${(subtotal + fee - discount).toLocaleString()}`;
    }
    render();
    setInterval(render, 500);
})();
