// Keeps cart, wishlist and saved addresses identical on website and app (same file in both)
(function () {
    const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
    const isApp = Boolean(window.BarakahAPI);
    const token = localStorage.getItem('barakah_auth_token');
    const user = read(isApp ? 'barakah_auth_user' : 'loggedUser', null);
    if (!user || !user.email) return;

    const signOut = () => ['barakah_auth_token', 'barakah_auth_user', 'loggedUser'].forEach(k => localStorage.removeItem(k));
    if (!token) { if (!isApp) signOut(); return; } // stale website session

    const email = user.email.toLowerCase();
    const keys = { cart: 'freshEggsCart', wishlist: 'freshEggsWishlist', addresses: `savedAddresses_${email}` };
    const url = (isApp ? window.BarakahAPI.getApiBase() : '') + '/api/users/me/sync';
    const norm = s => ({
        cart: s.cart || [],
        wishlist: s.wishlist || [],
        addresses: (s.addresses || []).slice(0, 5).map(a => ({
            label: a.label || 'Home', city: a.city || 'Karachi', area: a.area || '', full: a.full || ''
        }))
    });
    const local = () => norm({ cart: read(keys.cart, []), wishlist: read(keys.wishlist, []), addresses: read(keys.addresses, []) });
    const union = (server, mine, id) => [...new Map([...server, ...mine].map(x => [id(x), x])).values()];

    async function call(method, body) {
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: body && JSON.stringify(body)
        });
        if (res.status === 401) signOut();
        if (!res.ok) throw new Error(`Sync failed (${res.status})`);
        return norm(await res.json());
    }

    let busy = false;
    async function sync(pull) {
        if (busy || localStorage.getItem('barakah_auth_token') !== token) return;
        busy = true;
        try {
            const base = read('barakah_sync', null);
            const before = JSON.stringify(local());
            const mine = JSON.parse(before);
            const known = base && base.email === email;
            const changed = known && base.state !== before;
            if (known && !changed && !pull) return;

            const server = await call('GET');
            let next = changed ? mine : server;
            if (!base) { // first sign-in on this device: keep guest items too
                next = {
                    cart: union(server.cart, mine.cart, i => i.id),
                    wishlist: union(server.wishlist, mine.wishlist, i => i),
                    addresses: union(server.addresses, mine.addresses, a => `${a.label}|${a.full}`.toLowerCase())
                };
            }
            if (JSON.stringify(next) !== JSON.stringify(server)) next = await call('PUT', next);
            if (JSON.stringify(local()) !== before) return; // edited meanwhile, retry next tick

            Object.keys(keys).forEach(k => localStorage.setItem(keys[k], JSON.stringify(next[k])));
            localStorage.setItem('barakah_sync', JSON.stringify({ email, state: JSON.stringify(next) }));
            if (pull && JSON.stringify(next) !== before) location.reload();
        } catch (err) {
            console.warn(err.message);
        } finally {
            busy = false;
        }
    }

    sync(true);
    setInterval(() => sync(false), 3000);
})();
