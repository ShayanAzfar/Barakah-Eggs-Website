// All SEO lives here. Change your domain with the SITE_URL environment variable only.
const fs = require('fs');
const path = require('path');

const SITE = (process.env.SITE_URL || 'https://barakah-eggs-website.vercel.app').replace(/\/+$/, '');

// Public pages: [title, description, sitemap priority]. Any other page is set to noindex.
const PAGES = {
    '/': ['Barakah Eggs | Farm Fresh Eggs', 'Order Barakah Eggs online: farm fresh eggs in 12 packs, 30 egg trays and wholesale petti for homes and bakeries. Cash on delivery.', '1.0'],
    '/shop.html': ['Buy Eggs Online: Trays & Wholesale Petti | Barakah Eggs', 'Shop Barakah Eggs by size: 12 pack, 30 egg tray and wholesale petti, with delivery and cash on delivery.', '0.9'],
    '/product.html': ['Barakah Eggs Product | Farm Fresh Eggs', 'Farm fresh Barakah eggs in several sizes and pack options.', '0.8'],
    '/about.html': ['About Barakah Eggs', 'Learn about Barakah Eggs, our farms and how we look after quality and hygiene.', '0.6'],
    '/benefits.html': ['Benefits of Eggs | Barakah Eggs', 'Why fresh eggs are a nutritious part of daily meals.', '0.5'],
    '/certifications.html': ['Quality & Certifications | Barakah Eggs', 'Quality and food safety information from Barakah Eggs.', '0.5'],
    '/contact.html': ['Contact Barakah Eggs | Retail & Wholesale Orders', 'Contact Barakah Eggs for home delivery, bakery supply and wholesale egg orders.', '0.7'],
    '/faqs.html': ['FAQs | Barakah Eggs', 'Answers about ordering, delivery and payment at Barakah Eggs.', '0.5'],
    '/privacy-policy.html': ['Privacy Policy | Barakah Eggs', 'How Barakah Eggs handles your information.', '0.2'],
    '/return-refund.html': ['Returns & Refunds | Barakah Eggs', 'Barakah Eggs return and refund policy.', '0.2'],
    '/terms-conditions.html': ['Terms & Conditions | Barakah Eggs', 'Terms for ordering from Barakah Eggs.', '0.2']
};

const esc = s => String(s || '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const abs = u => (/^https?:/.test(u || '') ? u : `${SITE}/${encodeURI(String(u || 'imgs/barakah eggs.png').replace(/^\//, ''))}`);
const ld = data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
const productLd = p => ({
    '@context': 'https://schema.org', '@type': 'Product',
    name: p.name, description: p.description, image: abs(p.image), brand: { '@type': 'Brand', name: 'Barakah Eggs' },
    offers: (p.options.length ? p.options : [{ price: p.price }]).map(o => ({
        '@type': 'Offer', price: o.price, priceCurrency: 'PKR', availability: 'https://schema.org/InStock',
        url: `${SITE}/product.html?id=${p._id}`
    }))
});

module.exports = (app, getProducts) => {
    app.use((req, res, next) => {
        // Keep preview deployments out of Google
        if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') res.set('X-Robots-Tag', 'noindex');
        // Once SITE_URL is a custom domain, old vercel.app pages move there (API stays, the app uses it)
        if (process.env.VERCEL_ENV === 'production' && !SITE.endsWith('.vercel.app') && req.method === 'GET'
            && req.hostname.endsWith('.vercel.app') && !req.path.startsWith('/api')) {
            return res.redirect(301, SITE + req.originalUrl);
        }
        next();
    });

    app.get('/robots.txt', (_req, res) => res.type('text/plain').send(
        `User-agent: *\nAllow: /\nAllow: /api/products\nAllow: /api/delivery\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`));

    app.get('/sitemap.xml', async (_req, res) => {
        const urls = Object.entries(PAGES).filter(([p]) => p !== '/product.html').map(([p, v]) => [p, v[2]]);
        try {
            const Product = await getProducts();
            (await Product.find()).forEach(p => urls.push([`/product.html?id=${p._id}`, '0.8', p.date]));
        } catch (err) { console.warn('Sitemap products skipped:', err.message); }
        res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${
            urls.map(([p, priority, date]) => `<url><loc>${esc(SITE + p)}</loc>${date ? `<lastmod>${date.toISOString().slice(0, 10)}</lastmod>` : ''}<priority>${priority}</priority></url>`).join('')
        }</urlset>`);
    });

    app.get(['/index.html', '/main.html'], (_req, res) => res.redirect(301, '/'));

    app.get(/^\/([\w-]+\.html)?$/, async (req, res, next) => {
        const route = req.path;
        let html;
        try {
            html = fs.readFileSync(path.join(__dirname, 'public', route === '/' ? 'main.html' : route.slice(1)), 'utf8');
        } catch { return next(); }

        let [title, description] = PAGES[route] || [];
        let url = SITE + route, image = abs('imgs/barakah eggs.png'), extra = '';
        try {
            if (route === '/') {
                extra = ld({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Barakah Eggs',
                    alternateName: ['Barakah', 'Barakah Farm Fresh Eggs'], url: `${SITE}/` })
                    + ld({ '@context': 'https://schema.org', '@type': 'Store', name: 'Barakah Eggs', url: `${SITE}/`, image,
                    address: { '@type': 'PostalAddress', addressLocality: 'Karachi', addressCountry: 'PK' } });
            } else if (route === '/shop.html') {
                extra = (await (await getProducts()).find()).map(p => ld(productLd(p))).join('');
            } else if (route === '/product.html' && /^[a-f0-9]{24}$/i.test(req.query.id)) {
                const p = await (await getProducts()).findById(req.query.id);
                if (p) {
                    title = `${p.name} Price & Delivery | Barakah Eggs`;
                    description = p.description.slice(0, 155);
                    url = `${SITE}${route}?id=${p._id}`;
                    image = abs(p.image);
                    extra = ld(productLd(p));
                    html = html.replace('<!-- Dynamically populated via script.js -->', () => `<h1>${esc(p.name)}</h1><p>${esc(p.description)}</p>`);
                }
            }
        } catch (err) { console.warn('SEO data skipped:', err.message); }

        let tags = `<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" type="image/png" href="/favicon-192.png" sizes="192x192"><link rel="apple-touch-icon" href="/favicon-192.png">`;
        if (title) {
            const verify = process.env.GOOGLE_SITE_VERIFICATION;
            html = html.replace(/<meta\s+(property|name)="(og|twitter):[^>]*>|<script type="application\/ld\+json">[\s\S]*?<\/script>/gi, '');
            html = html.replace(/<title>[\s\S]*?<\/title>|<meta\s+name="description"[^>]*>|<link\s+rel="(canonical|icon|shortcut icon)"[^>]*>/gi, '');
            tags += `<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(url)}">`
                + `<meta property="og:type" content="website"><meta property="og:site_name" content="Barakah Eggs"><meta property="og:title" content="${esc(title)}">`
                + `<meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(image)}">`
                + `<meta name="twitter:card" content="summary_large_image">`
                + (verify ? `<meta name="google-site-verification" content="${esc(verify)}">` : '') + extra;
        } else {
            tags += '<meta name="robots" content="noindex">';
        }
        res.send(html.replace('</head>', () => `${tags}</head>`));
    });
};
