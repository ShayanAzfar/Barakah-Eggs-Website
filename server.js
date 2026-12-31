require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const DELIVERY_RATES = require('./delivery-rates');

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(cors({
    origin: true,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization']
}));
require('./seo')(app, () => connectDB().then(() => Product));
app.use(express.static(path.join(__dirname, 'public')));
app.set('trust proxy', 1);

// Strip angle brackets from input (blocks stored XSS in admin/driver pages)
function clean(value) {
    if (typeof value === 'string') return value.replace(/[<>]/g, '');
    if (value && typeof value === 'object') {
        for (const key of Object.keys(value)) {
            if (!/password/i.test(key)) value[key] = clean(value[key]);
        }
    }
    return value;
}
app.use('/api', (req, _res, next) => { if (req.body) clean(req.body); next(); });

// Basic in-memory rate limit (per server instance)
const hits = new Map();
const rateLimit = (max, ms = 15 * 60 * 1000) => (req, res, next) => {
    const key = req.ip + req.baseUrl;
    const now = Date.now();
    let h = hits.get(key);
    if (!h || now > h.reset) { h = { n: 0, reset: now + ms }; hits.set(key, h); }
    if (++h.n > max) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
    next();
};
app.use(['/api/login', '/api/register'], rateLimit(20));
app.use(['/api/contact', '/api/newsletter', '/api/orders/track'], rateLimit(40));

const MONGO_URI = process.env.MONGO_URI;
// Never fall back to a secret that is visible in the source code
const JWT_SECRET = process.env.JWT_SECRET
    || require('crypto').createHash('sha256').update(`jwt:${MONGO_URI || Math.random()}`).digest('hex');
if (!process.env.JWT_SECRET) {
    console.warn('[WARN] JWT_SECRET is not set in environment variables. Set JWT_SECRET in .env and Vercel before production release.');
}

const VALID_ROLES = ['customer', 'driver', 'admin'];
const ADMIN_EMAILS = ['admin@barakah.com.pk', 'saba.ali.azfar@gmail.com'];

// ==========================================
// 1. DATABASE SCHEMAS & MODELS
// ==========================================
const ContactSchema = new mongoose.Schema({
    firstName: String,
    lastName: String,
    email: String,
    phone: String,
    subject: String,
    message: String,
    date: { type: Date, default: Date.now }
});
const Contact = mongoose.model('Contact', ContactSchema);

const NewsletterSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    date: { type: Date, default: Date.now }
});
const Newsletter = mongoose.model('Newsletter', NewsletterSchema);

const OrderSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: String,
    phone: String,
    email: String,
    city: { type: String, default: 'Karachi' },
    area: String,
    address: String,
    addressLabel: { type: String, default: 'Home' },
    deliveryInstructions: { type: String, default: '' },
    orderNotes: { type: String, default: '' },
    paymentMethod: { type: String, default: 'cod' },
    coupon: { type: String, default: null },
    location: String,
    items: { type: Array, default: [] },
    subtotal: { type: Number, default: 0 },
    shipping: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
    status: { type: String, default: 'Pending' },
    // Shared transporter & COD fields (synced across Web + Mobile App)
    assignedDriverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assignedDriverName: { type: String, default: '' },
    codCollected: { type: Boolean, default: false },
    codAmount: { type: Number, default: 0 },
    codCollectedAt: { type: Date, default: null },
    codCollectedBy: { type: String, default: '' },
    statusHistory: {
        type: [{
            status: String,
            note: String,
            updatedBy: String,
            timestamp: { type: Date, default: Date.now }
        }],
        default: []
    },
    date: { type: Date, default: Date.now }
});
const Order = mongoose.model('Order', OrderSchema);

const ProductSchema = new mongoose.Schema({
    name: { type: String, required: true },
    price: { type: Number, required: true },
    category: { type: String, required: true },
    image: { type: String, default: 'imgs/barakah eggs.png' },
    description: { type: String, required: true },
    options: { type: Array, default: [] },
    date: { type: Date, default: Date.now }
});
const Product = mongoose.model('Product', ProductSchema);

const UserSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    phone: { type: String, default: '' },
    role: { type: String, enum: VALID_ROLES, default: 'customer' },
    driverRequested: { type: Boolean, default: false },
    isAdmin: { type: Boolean, default: false },
    savedAddresses: { type: Array, default: [] },
    cart: { type: Array, default: [] },
    wishlist: { type: Array, default: [] },
    date: { type: Date, default: Date.now }
});
const User = mongoose.model('User', UserSchema);

// ==========================================
// 2. AUTH & ROLE HELPERS
// ==========================================
function getEffectiveRole(user) {
    if (!user) return 'customer';
    if (user.isAdmin === true || user.role === 'admin') return 'admin';
    if (VALID_ROLES.includes(user.role)) return user.role;
    return 'customer';
}

function sanitizeUser(user) {
    const role = getEffectiveRole(user);
    return {
        id: String(user._id),
        _id: String(user._id),
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        role,
        isAdmin: role === 'admin',
        driverRequested: Boolean(user.driverRequested),
        savedAddresses: Array.isArray(user.savedAddresses) ? user.savedAddresses : [],
        date: user.date
    };
}

function signToken(user) {
    const role = getEffectiveRole(user);
    return jwt.sign(
        { id: String(user._id), email: user.email, role, isAdmin: role === 'admin' },
        JWT_SECRET,
        { expiresIn: '30d' }
    );
}

function isBcryptHash(value) {
    return typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value);
}

async function verifyPasswordAndMigrate(user, plainPassword) {
    if (isBcryptHash(user.password)) {
        return bcrypt.compare(plainPassword, user.password);
    }
    // Transparent upgrade for legacy plaintext accounts so nobody gets locked out
    if (user.password === plainPassword) {
        user.password = await bcrypt.hash(plainPassword, 10);
        await user.save();
        return true;
    }
    return false;
}

async function attachAuth(req, _res, next) {
    req.user = null;
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) return next();
    const token = authHeader.slice(7).trim();
    if (!token) return next();

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded && decoded.id) {
            const dbUser = await User.findById(decoded.id).select('-password');
            if (dbUser) {
                req.user = sanitizeUser(dbUser);
            }
        }
    } catch {
        req.user = null;
    }
    next();
}

function requireAuth(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ success: false, error: 'Authentication required. Please sign in.' });
    }
    next();
}

function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ success: false, error: 'Authentication required. Please sign in.' });
        }
        if (req.user.isAdmin || req.user.role === 'admin') {
            return next();
        }
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ success: false, error: 'Insufficient permissions for this action.' });
        }
        next();
    };
}

function formatOrderCode(orderId) {
    return '#' + String(orderId || '').slice(-6).toUpperCase();
}

function serializeOrder(order) {
    const obj = typeof order.toObject === 'function' ? order.toObject() : { ...order };
    return {
        ...obj,
        orderCode: formatOrderCode(obj._id)
    };
}

// Transporters see customer details only for orders assigned to them
function forViewer(order, user) {
    const o = serializeOrder(order);
    if (user.role === 'driver' && String(o.assignedDriverId || '') !== user.id) {
        ['userId', 'name', 'phone', 'email', 'address', 'location', 'deliveryInstructions', 'orderNotes', 'statusHistory']
            .forEach(key => delete o[key]);
    }
    return o;
}

// ==========================================
// 3. DATABASE SEED & CONNECTION
// ==========================================
async function seedInitialProducts() {
    const count = await Product.countDocuments();
    if (count === 0) {
        await Product.insertMany([
            {
                name: "Barakah Eggs 55/56 grams",
                price: 360,
                category: "55/56 grams Eggs",
                image: "imgs/barakah eggs.png",
                description: "Standard Barakah eggs sorted by size (55/56 grams, 21kg petti). Laid by healthy hens fed on 100% vegetarian feed with no antibiotics or hormones.",
                options: [
                    { size: "1 x 12", fullLabel: "1 x 12 Pack", price: 360, image: "imgs/barakah 1 x 12 eggs.png" },
                    { size: "1 x 30", fullLabel: "1 x 30 Eggs Tray", price: 880, image: "imgs/barakah 1 x 30 eggs.png" },
                    { size: "12 x 30", fullLabel: "12 x 30 Eggs Tray (Wholesale Petti)", price: 8800, image: "imgs/barakah 12 x 30 eggs.png" }
                ]
            },
            {
                name: "Barakah Eggs 58/59 grams",
                price: 360,
                category: "58/59 grams Eggs",
                image: "imgs/barakah eggs.png",
                description: "Medium-large Barakah eggs sorted by size (58/59 grams, 22kg petti) packed with natural nutrition and premium quality taste.",
                options: [
                    { size: "1 x 12", fullLabel: "1 x 12 Pack", price: 360, image: "imgs/barakah 1 x 12 eggs.png" },
                    { size: "1 x 30", fullLabel: "1 x 30 Eggs Tray", price: 900, image: "imgs/barakah 1 x 30 eggs.png" },
                    { size: "12 x 30", fullLabel: "12 x 30 Eggs Tray (Wholesale Petti)", price: 9000, image: "imgs/barakah 12 x 30 eggs.png" }
                ]
            },
            {
                name: "Barakah Eggs 61/62 grams",
                price: 370,
                category: "61/62 grams Eggs",
                image: "imgs/barakah eggs.png",
                description: "Large premium Barakah eggs sorted by size (61/62 grams, 23kg petti) perfect for daily family nutrition and baking needs.",
                options: [
                    { size: "1 x 12", fullLabel: "1 x 12 Pack", price: 370, image: "imgs/barakah 1 x 12 eggs.png" },
                    { size: "1 x 30", fullLabel: "1 x 30 Eggs Tray", price: 920, image: "imgs/barakah 1 x 30 eggs.png" },
                    { size: "12 x 30", fullLabel: "12 x 30 Eggs Tray (Wholesale Petti)", price: 9200, image: "imgs/barakah 12 x 30 eggs.png" }
                ]
            }
        ]);
        console.log('Seeded initial products into MongoDB!');
    }
}

let cached = global.mongoose;
if (!cached) {
    cached = global.mongoose = { conn: null, promise: null, seeded: false };
}

async function connectDB() {
    if (!MONGO_URI) {
        throw new Error('Missing MONGO_URI in environment variables.');
    }

    if (!cached.conn) {
        if (!cached.promise) {
            cached.promise = mongoose.connect(MONGO_URI, {
                bufferCommands: false,
                maxPoolSize: 10
            });
        }
        try {
            cached.conn = await cached.promise;
        } catch (err) {
            cached.promise = null;
            throw err;
        }
    }

    if (!cached.seeded) {
        await seedInitialProducts();
        cached.seeded = true;
    }

    return cached.conn;
}

app.use('/api', async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (err) {
        console.error('MongoDB connection error:', err);
        res.status(500).json({ success: false, error: 'Database connection failed.' });
    }
});

app.use('/api', attachAuth);

// Health check
app.get('/api/health', (_req, res) => {
    res.json({ success: true, status: 'ok', service: 'barakah-eggs-api', timestamp: new Date().toISOString() });
});

// ==========================================
// 4. PRODUCT ENDPOINTS
// ==========================================
app.get('/api/products', async (_req, res) => {
    try {
        const products = await Product.find().sort({ date: 1 });
        res.json(products);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/products', requireRole('admin'), async (req, res) => {
    try {
        const { name, price, category, image, description, options } = req.body;
        const productOptions = (Array.isArray(options) && options.length > 0)
            ? options.map(opt => ({
                size: opt.size,
                fullLabel: opt.fullLabel || opt.size,
                price: Number(opt.price),
                image: opt.image || image
            }))
            : [{ size: "Standard", fullLabel: "Standard Pack", price: Number(price), image }];

        const newProduct = new Product({
            name,
            price: Number(productOptions[0].price),
            category,
            image,
            description,
            options: productOptions
        });

        await newProduct.save();
        res.json({ success: true, product: newProduct });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.put('/api/products/:id', requireRole('admin'), async (req, res) => {
    try {
        const { name, price, category, image, description, options } = req.body;
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, error: 'Product not found' });

        product.name = name;
        product.category = category;
        product.image = image;
        product.description = description;

        if (Array.isArray(options) && options.length > 0) {
            product.options = options.map(opt => ({
                size: opt.size,
                // the admin form sends only the size, so keep the existing longer label
                fullLabel: product.options.find(o => o.size === opt.size)?.fullLabel || opt.fullLabel || opt.size,
                price: Number(opt.price),
                image: opt.image || image
            }));
            product.price = Number(product.options[0].price);
        } else {
            product.price = Number(price);
            product.options = [{ size: "Standard", fullLabel: "Standard Pack", price: Number(price), image }];
        }

        await product.save();
        res.json({ success: true, product });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.delete('/api/products/:id', requireRole('admin'), async (req, res) => {
    try {
        const deleted = await Product.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ success: false, error: 'Product not found' });
        res.json({ success: true, message: 'Product deleted!' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ==========================================
// 5. CONTACT & NEWSLETTER
// ==========================================
app.post('/api/contact', async (req, res) => {
    try {
        const newContact = new Contact(req.body);
        await newContact.save();
        res.json({ success: true, message: 'Message saved to database!' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/contact', requireRole('admin'), async (_req, res) => {
    try {
        const messages = await Contact.find().sort({ date: -1 });
        res.json(messages);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/newsletter', async (req, res) => {
    try {
        const email = (req.body.email || '').trim().toLowerCase();
        if (!email) return res.status(400).json({ success: false, error: 'Email is required.' });
        const newSubscriber = new Newsletter({ email });
        await newSubscriber.save();
        res.json({ success: true, message: 'Subscribed successfully!' });
    } catch {
        res.status(400).json({ success: false, error: 'Email already subscribed or invalid.' });
    }
});

app.get('/api/newsletter', requireRole('admin'), async (_req, res) => {
    try {
        const subscribers = await Newsletter.find().sort({ date: -1 });
        res.json(subscribers);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 6. AUTHENTICATION & USER PROFILE / ADDRESSES
// ==========================================
app.post('/api/register', async (req, res) => {
    try {
        const name = (req.body.name || '').trim();
        const email = (req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');
        const phone = (req.body.phone || '').trim();

        // Public signup never grants transporter access; an admin approves it
        const requestedRole = String(req.body.role || 'customer').trim().toLowerCase();
        const isAdminEmail = ADMIN_EMAILS.includes(email);
        if (isAdminEmail && process.env.ALLOW_ADMIN_SIGNUP !== 'true') {
            return res.status(403).json({ success: false, error: 'This email is reserved.' });
        }
        const role = isAdminEmail ? 'admin' : 'customer';

        if (email && !/^[^\s@"'`]+@[^\s@"'`]+\.[^\s@"'`]+$/.test(email)) {
            return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
        }
        if (!name || !email || !password) {
            return res.status(400).json({ success: false, error: 'Name, email, and password are required.' });
        }
        if (password.length < 6) {
            return res.status(400).json({ success: false, error: 'Password must be at least 6 characters.' });
        }

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ success: false, error: 'Email is already registered.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new User({
            name,
            email,
            phone,
            password: hashedPassword,
            role,
            driverRequested: requestedRole === 'driver',
            isAdmin: role === 'admin'
        });
        await newUser.save();

        const safeUser = sanitizeUser(newUser);
        const token = signToken(newUser);
        res.json({ success: true, token, user: safeUser });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const email = (req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');
        if (!email || !password) {
            return res.status(400).json({ success: false, error: 'Email and password are required.' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ success: false, error: 'Invalid email or password.' });
        }

        const valid = await verifyPasswordAndMigrate(user, password);
        if (!valid) {
            return res.status(400).json({ success: false, error: 'Invalid email or password.' });
        }

        // Ensure designated admin emails stay synchronized with role='admin'
        if (ADMIN_EMAILS.includes(email) && (!user.isAdmin || user.role !== 'admin')) {
            user.isAdmin = true;
            user.role = 'admin';
            await user.save();
        }

        const safeUser = sanitizeUser(user);
        const token = signToken(user);
        res.json({ success: true, token, user: safeUser });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/users/me', requireAuth, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('-password');
        if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
        res.json({ success: true, user: sanitizeUser(user) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Cart, wishlist and addresses shared by website and app
const syncData = user => ({ cart: user.cart, wishlist: user.wishlist, addresses: user.savedAddresses });

app.get('/api/users/me/sync', requireAuth, async (req, res) => {
    try {
        res.json(syncData(await User.findById(req.user.id)));
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.put('/api/users/me/sync', requireAuth, async (req, res) => {
    try {
        const list = (value, max) => (Array.isArray(value) ? value.slice(0, max) : []);
        const user = await User.findById(req.user.id);
        user.cart = list(req.body.cart, 50).filter(i => i && i.id);
        user.wishlist = list(req.body.wishlist, 100).map(String);
        user.savedAddresses = list(req.body.addresses, 5).filter(a => a && a.full).map(a => ({
            label: String(a.label || 'Home').slice(0, 40),
            city: String(a.city || 'Karachi').slice(0, 60),
            area: String(a.area || '').slice(0, 80),
            full: String(a.full).slice(0, 300)
        }));
        await user.save();
        res.json(syncData(user));
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.put('/api/users/me/addresses', requireAuth, async (req, res) => {
    try {
        const incoming = Array.isArray(req.body.addresses) ? req.body.addresses : [];
        const cleaned = incoming.slice(0, 5).map(a => ({
            label: String(a.label || 'Home').trim().slice(0, 40),
            city: String(a.city || 'Karachi').trim().slice(0, 60),
            area: String(a.area || '').trim().slice(0, 80),
            full: String(a.full || '').trim().slice(0, 300)
        })).filter(a => a.full);

        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
        user.savedAddresses = cleaned;
        await user.save();

        res.json({ success: true, savedAddresses: user.savedAddresses, user: sanitizeUser(user) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ==========================================
// 7. ORDER ENDPOINTS (SHARED WEB + MOBILE)
// ==========================================
app.get('/api/delivery', (_req, res) => res.json(DELIVERY_RATES));

// Prices always come from the database, never from the browser or app
async function priceItems(raw) {
    if (raw.length > 50) return null;
    const slugOf = s => String(s || 'standard').toLowerCase().replace(/[^a-z0-9]/g, '-');
    const out = [];
    for (const item of raw) {
        const [id, ...rest] = String(item.id || '').split('-');
        const product = mongoose.isValidObjectId(id) ? await Product.findById(id) : null;
        const slug = rest.join('-');
        const options = product?.options || [];
        const opt = slug ? options.find(o => slugOf(o.size) === slug) : options[0];
        const quantity = Math.floor(Number(item.quantity));
        if (!product || (slug && !opt) || !(quantity >= 1 && quantity <= 1000)) return null;
        out.push({
            id: item.id,
            name: `${product.name} | ${opt?.fullLabel || opt?.size || 'Standard'}`,
            price: Number(opt?.price ?? product.price),
            quantity,
            image: opt?.image || product.image
        });
    }
    return out;
}

app.post('/api/orders', async (req, res) => {
    try {
        const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
        if (rawItems.length === 0) {
            return res.status(400).json({ success: false, error: 'Order must contain at least one item.' });
        }
        const text = key => String(req.body[key] || '').trim();
        const rate = DELIVERY_RATES[text('city')];
        if (!rate || !text('area') || !text('address')) {
            return res.status(400).json({ success: false, error: 'City, area and written address are required.' });
        }
        if (!/^-?\d{1,2}\.\d+,\s*-?\d{1,3}\.\d+$/.test(text('location'))) {
            return res.status(400).json({ success: false, error: 'Please pin your delivery location.' });
        }
        const items = await priceItems(rawItems);
        if (!items) {
            return res.status(400).json({ success: false, error: 'An item in your cart is no longer available. Please clear your cart and add it again.' });
        }

        const coupon = String(req.body.coupon || '').trim().toUpperCase() === 'EGG10' ? 'EGG10' : null;
        const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
        const shipping = subtotal > rate.freeAbove ? 0 : (rate.areas[text('area')] ?? rate.fee);
        const tax = 0;
        const discount = coupon ? Math.round(subtotal * 0.10) : 0;
        const totalAmount = subtotal + shipping - discount;

        const email = (req.body.email || (req.user && req.user.email) || '').trim().toLowerCase();
        const initialStatus = 'Pending';

        const newOrder = new Order({
            userId: req.user ? req.user.id : null,
            name: (req.body.name || (req.user && req.user.name) || '').trim(),
            phone: (req.body.phone || '').trim(),
            email,
            city: (req.body.city || 'Karachi').trim(),
            area: (req.body.area || '').trim(),
            address: (req.body.address || '').trim(),
            addressLabel: (req.body.addressLabel || 'Home').trim(),
            deliveryInstructions: (req.body.deliveryInstructions || '').trim(),
            orderNotes: (req.body.orderNotes || '').trim(),
            paymentMethod: (req.body.paymentMethod || 'cod').trim().toLowerCase(),
            coupon,
            location: (req.body.location || '').trim(),
            items,
            subtotal,
            shipping,
            tax,
            discount,
            totalAmount,
            status: initialStatus,
            statusHistory: [{
                status: initialStatus,
                note: 'Order placed',
                updatedBy: email || 'customer',
                timestamp: new Date()
            }]
        });

        const savedOrder = await newOrder.save();

        // Sync address into the user's MongoDB profile if authenticated
        if (req.user && newOrder.address) {
            try {
                const dbUser = await User.findById(req.user.id);
                if (dbUser) {
                    const existingAddrs = Array.isArray(dbUser.savedAddresses) ? dbUser.savedAddresses : [];
                    const dup = existingAddrs.some(
                        a => (a.full || '').toLowerCase() === newOrder.address.toLowerCase()
                            && (a.label || '') === newOrder.addressLabel
                    );
                    if (!dup && existingAddrs.length < 5) {
                        dbUser.savedAddresses = [
                            { label: newOrder.addressLabel, city: newOrder.city, area: newOrder.area, full: newOrder.address },
                            ...existingAddrs
                        ].slice(0, 5);
                        await dbUser.save();
                    }
                }
            } catch {
                // Non-fatal
            }
        }

        res.json({
            success: true,
            message: 'Order placed successfully!',
            orderId: String(savedOrder._id),
            orderCode: formatOrderCode(savedOrder._id),
            order: serializeOrder(savedOrder)
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Public single-order tracking endpoint (identical code on Website & App)
app.get('/api/orders/track/:code', async (req, res) => {
    try {
        const cleanSearch = String(req.params.code || '').replace(/^#/, '').trim().toUpperCase();
        if (!/^([0-9A-F]{6}|[0-9A-F]{24})$/.test(cleanSearch)) {
            return res.status(400).json({ success: false, error: 'Please enter your 6-character Order ID.' });
        }

        let matched = null;
        if (/^[0-9A-F]{24}$/.test(cleanSearch)) {
            matched = await Order.findById(cleanSearch);
        } else {
            [matched] = await Order.aggregate([
                { $match: { $expr: { $eq: [{ $substrCP: [{ $toString: '$_id' }, 18, 6] }, cleanSearch.toLowerCase()] } } },
                { $sort: { date: -1 } },
                { $limit: 1 }
            ]);
        }

        if (!matched) {
            return res.status(404).json({ success: false, error: `No order found matching "${req.params.code}".` });
        }

        // Public tracking: progress, items and totals only (no personal details)
        const full = serializeOrder(matched);
        const keys = ['_id', 'orderCode', 'status', 'date', 'city', 'items', 'shipping', 'discount', 'totalAmount', 'codCollected', 'codAmount'];
        res.json({ success: true, order: Object.fromEntries(keys.map(k => [k, full[k]])) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// A transporter may not touch another transporter's order
async function ownOrderOnly(req, res, next) {
    const order = mongoose.isValidObjectId(req.params.id) ? await Order.findById(req.params.id) : null;
    if (req.path.endsWith('/cod') && order?.codCollected) {
        return res.status(400).json({ success: false, error: 'Cash was already collected for this order.' });
    }
    if (req.user.isAdmin) return next();
    if (order?.status === 'Cancelled') {
        return res.status(400).json({ success: false, error: 'This order was cancelled.' });
    }
    if (order?.assignedDriverId && String(order.assignedDriverId) !== req.user.id) {
        return res.status(403).json({ success: false, error: 'This order is assigned to another transporter.' });
    }
    next();
}

// Admins cannot demote or delete their own account (avoids lock-out)
app.use('/api/admin/users/:id', (req, res, next) => {
    if (req.user && req.params.id === req.user.id && (req.method === 'DELETE' || /\/(role|admin)$/.test(req.path))) {
        return res.status(400).json({ success: false, error: 'You cannot change or delete your own admin account.' });
    }
    next();
});

// Role-scoped order listing: admin = all, driver = assigned + unassigned, customer = own orders
app.get('/api/orders', requireAuth, async (req, res) => {
    try {
        let query = {};
        if (req.user.isAdmin || req.user.role === 'admin') {
            query = {};
        } else if (req.user.role === 'driver') {
            query = {
                $or: [
                    { assignedDriverId: req.user.id },
                    { assignedDriverId: null }
                ]
            };
        } else {
            query = { email: req.user.email.toLowerCase() };
        }

        const orders = await Order.find(query).sort({ date: -1 });
        res.json(orders.map(o => forViewer(o, req.user)));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/orders/:id/status', requireRole('driver', 'admin'), ownOrderOnly, async (req, res) => {
    try {
        const { status, note } = req.body;
        const allowed = ['Pending', 'Confirmed', 'Picked Up', 'Out for Delivery', 'In Transit', 'Delivered', 'Fulfilled', 'Cancelled'];
        if (!allowed.includes(status) || (status === 'Cancelled' && !req.user.isAdmin)) {
            return res.status(400).json({ success: false, error: 'That status is not allowed.' });
        }

        const order = await Order.findById(req.params.id);
        if (!order) return res.status(404).json({ success: false, error: 'Order not found' });

        order.status = String(status).trim();
        if (req.user.role === 'driver' && !order.assignedDriverId) {
            order.assignedDriverId = req.user.id;
            order.assignedDriverName = req.user.name || req.user.email;
        }
        order.statusHistory.push({
            status: order.status,
            note: note || `Updated by ${req.user.role}`,
            updatedBy: req.user.name || req.user.email,
            timestamp: new Date()
        });

        await order.save();
        res.json({ success: true, order: serializeOrder(order) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.delete('/api/orders/:id', requireRole('admin'), async (req, res) => {
    try {
        const deleted = await Order.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ success: false, error: 'Order not found' });
        res.json({ success: true, message: 'Order deleted successfully!' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ==========================================
// 8. TRANSPORTER / DRIVER ENDPOINTS
// ==========================================
app.get('/api/driver/orders', requireRole('driver', 'admin'), async (req, res) => {
    try {
        const query = (req.user.isAdmin || req.user.role === 'admin')
            ? {}
            : {
                $or: [
                    { assignedDriverId: req.user.id },
                    { assignedDriverId: null }
                ]
            };
        if (!req.user.isAdmin) query.status = { $ne: 'Cancelled' };
        const orders = await Order.find(query).sort({ date: -1 });
        res.json(orders.map(o => forViewer(o, req.user)));
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.put('/api/driver/orders/:id/claim', requireRole('driver', 'admin'), ownOrderOnly, async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);
        if (!order) return res.status(404).json({ success: false, error: 'Order not found.' });
        order.assignedDriverId = req.user.id;
        order.assignedDriverName = req.user.name || req.user.email;
        order.statusHistory.push({
            status: order.status,
            note: `Assigned to ${order.assignedDriverName}`,
            updatedBy: req.user.name || req.user.email,
            timestamp: new Date()
        });
        await order.save();
        res.json({ success: true, order: serializeOrder(order) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.put('/api/driver/orders/:id/cod', requireRole('driver', 'admin'), ownOrderOnly, async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);
        if (!order) return res.status(404).json({ success: false, error: 'Order not found.' });

        const codAmount = Number.isFinite(Number(req.body.codAmount))
            ? Number(req.body.codAmount)
            : Number(order.totalAmount || 0);

        order.codCollected = true;
        order.codAmount = codAmount;
        order.codCollectedAt = new Date();
        order.codCollectedBy = req.user.name || req.user.email;
        order.status = 'Delivered';
        if (!order.assignedDriverId) {
            order.assignedDriverId = req.user.id;
            order.assignedDriverName = req.user.name || req.user.email;
        }
        order.statusHistory.push({
            status: 'Delivered',
            note: `COD collected: Rs. ${codAmount.toLocaleString()}`,
            updatedBy: order.codCollectedBy,
            timestamp: new Date()
        });

        await order.save();
        res.json({ success: true, order: serializeOrder(order) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ==========================================
// 9. ADMIN MANAGEMENT ENDPOINTS
// ==========================================
app.get('/api/admin/users', requireRole('admin'), async (_req, res) => {
    try {
        const users = await User.find().select('-password').sort({ date: -1 });
        res.json(users.map(sanitizeUser));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/admin/drivers', requireRole('admin'), async (_req, res) => {
    try {
        const drivers = await User.find({
            $or: [{ role: 'driver' }, { role: 'admin' }, { isAdmin: true }]
        }).select('-password').sort({ name: 1 });
        res.json(drivers.map(sanitizeUser));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/admin/orders/:id/assign', requireRole('admin'), async (req, res) => {
    try {
        const { driverId } = req.body;
        const order = await Order.findById(req.params.id);
        if (!order) return res.status(404).json({ success: false, error: 'Order not found.' });

        if (!driverId) {
            order.assignedDriverId = null;
            order.assignedDriverName = '';
        } else {
            const driver = await User.findById(driverId).select('-password');
            if (!driver) return res.status(404).json({ success: false, error: 'Transporter not found.' });
            order.assignedDriverId = driver._id;
            order.assignedDriverName = driver.name || driver.email;
        }

        order.statusHistory.push({
            status: order.status,
            note: order.assignedDriverName
                ? `Assigned to transporter: ${order.assignedDriverName}`
                : 'Unassigned transporter',
            updatedBy: req.user.name || req.user.email,
            timestamp: new Date()
        });

        await order.save();
        res.json({ success: true, order: serializeOrder(order) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.put('/api/admin/users/:id/password', requireRole('admin'), async (req, res) => {
    try {
        const newPassword = String(req.body.newPassword || '').trim();
        if (newPassword.length < 6) {
            return res.status(400).json({ success: false, error: 'Password must be at least 6 characters.' });
        }
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
        user.password = await bcrypt.hash(newPassword, 10);
        await user.save();
        res.json({ success: true, message: 'Password updated successfully!' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.put('/api/admin/users/:id/admin', requireRole('admin'), async (req, res) => {
    try {
        const { isAdmin } = req.body;
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
        user.isAdmin = Boolean(isAdmin);
        if (user.isAdmin) {
            user.role = 'admin';
        } else if (user.role === 'admin') {
            user.role = 'customer';
        }
        await user.save();
        res.json({ success: true, message: 'Admin status updated successfully!', user: sanitizeUser(user) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.put('/api/admin/users/:id/role', requireRole('admin'), async (req, res) => {
    try {
        const nextRole = String(req.body.role || '').trim().toLowerCase();
        if (!VALID_ROLES.includes(nextRole)) {
            return res.status(400).json({ success: false, error: 'Invalid role. Use customer, driver, or admin.' });
        }
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
        user.role = nextRole;
        user.isAdmin = nextRole === 'admin';
        await user.save();
        res.json({ success: true, message: `Role updated to ${nextRole}.`, user: sanitizeUser(user) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.delete('/api/admin/users/:id', requireRole('admin'), async (req, res) => {
    try {
        const user = await User.findByIdAndDelete(req.params.id);
        if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
        res.json({ success: true, message: 'User deleted successfully.' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ==========================================
// 10. START LOCALLY OR EXPORT FOR VERCEL
// ==========================================
const PORT = process.env.PORT || 3000;
if (require.main === module) {
    connectDB()
        .then(() => {
            app.listen(PORT, () => {
                console.log(`Server running on port ${PORT}`);
            });
        })
        .catch((err) => console.error('MongoDB connection error:', err));
}

module.exports = app;
