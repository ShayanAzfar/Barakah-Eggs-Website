require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

const MONGO_URI = process.env.MONGO_URI;

// 1. DATABASE SCHEMAS & MODELS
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
    name: String,
    phone: String,
    email: String,
    city: { type: String, default: 'Karachi' },
    area: String,
    address: String,
    addressLabel: { type: String, default: 'Home' },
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
    date: { type: Date, default: Date.now }
});
const Order = mongoose.model('Order', OrderSchema);

const ProductSchema = new mongoose.Schema({
    name: { type: String, required: true },
    price: { type: Number, required: true },
    category: { type: String, required: true },
    image: { type: String, default: '/imgs/barakah eggs.png' },
    description: { type: String, required: true },
    options: { type: Array, default: [] },
    date: { type: Date, default: Date.now }
});
const Product = mongoose.model('Product', ProductSchema);

const UserSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    isAdmin: { type: Boolean, default: false },
    date: { type: Date, default: Date.now }
});
const User = mongoose.model('User', UserSchema);

async function seedInitialProducts() {
    const count = await Product.countDocuments();
    if (count === 0) {
        await Product.insertMany([
            {
                name: "Barakah Eggs 55/56 grams",
                price: 360,
                category: "55/56 grams Eggs",
                image: "/imgs/barakah eggs.png",
                description: "Standard Barakah eggs sorted by size (55/56 grams, 21kg petti). Laid by healthy hens fed on 100% vegetarian feed with no antibiotics or hormones.",
                options: [
                    { size: "1 x 12", fullLabel: "1 x 12 Pack", price: 360, image: "/imgs/barakah 1 x 12 eggs.png" },
                    { size: "1 x 30", fullLabel: "1 x 30 Eggs Tray", price: 880, image: "/imgs/barakah 1 x 30 eggs.png" },
                    { size: "12 x 30", fullLabel: "12 x 30 Eggs Tray (Wholesale Petti)", price: 8800, image: "/imgs/barakah 12 x 30 eggs.png" }
                ]
            },
            {
                name: "Barakah Eggs 58/59 grams",
                price: 360,
                category: "58/59 grams Eggs",
                image: "/imgs/barakah eggs.png",
                description: "Medium-large Barakah eggs sorted by size (58/59 grams, 22kg petti) packed with natural nutrition and premium quality taste.",
                options: [
                    { size: "1 x 12", fullLabel: "1 x 12 Pack", price: 360, image: "/imgs/barakah 1 x 12 eggs.png" },
                    { size: "1 x 30", fullLabel: "1 x 30 Eggs Tray", price: 900, image: "/imgs/barakah 1 x 30 eggs.png" },
                    { size: "12 x 30", fullLabel: "12 x 30 Eggs Tray (Wholesale Petti)", price: 9000, image: "/imgs/barakah 12 x 30 eggs.png" }
                ]
            },
            {
                name: "Barakah Eggs 61/62 grams",
                price: 370,
                category: "61/62 grams Eggs",
                image: "/imgs/barakah eggs.png",
                description: "Large premium Barakah eggs sorted by size (61/62 grams, 23kg petti) perfect for daily family nutrition and baking needs.",
                options: [
                    { size: "1 x 12", fullLabel: "1 x 12 Pack", price: 370, image: "/imgs/barakah 1 x 12 eggs.png" },
                    { size: "1 x 30", fullLabel: "1 x 30 Eggs Tray", price: 920, image: "/imgs/barakah 1 x 30 eggs.png" },
                    { size: "12 x 30", fullLabel: "12 x 30 Eggs Tray (Wholesale Petti)", price: 9200, image: "/imgs/barakah 12 x 30 eggs.png" }
                ]
            }
        ]);
        console.log('Seeded initial products into MongoDB!');
    }
}

// Reuse the database connection across requests on Vercel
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

// 2. PRODUCT ENDPOINTS
app.get('/api/products', async (req, res) => {
    try {
        const products = await Product.find().sort({ date: 1 });
        res.json(products);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/products', async (req, res) => {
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

app.put('/api/products/:id', async (req, res) => {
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
                fullLabel: opt.fullLabel || opt.size,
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

app.delete('/api/products/:id', async (req, res) => {
    try {
        const deleted = await Product.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ success: false, error: 'Product not found' });
        res.json({ success: true, message: 'Product deleted!' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// 3. FORMS, ORDERS & AUTH ENDPOINTS
app.post('/api/contact', async (req, res) => {
    try {
        const newContact = new Contact(req.body);
        await newContact.save();
        res.json({ success: true, message: 'Message saved to database!' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/contact', async (req, res) => {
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
    } catch (err) {
        res.status(400).json({ success: false, error: 'Email already subscribed or invalid.' });
    }
});

app.get('/api/newsletter', async (req, res) => {
try {
const subscribers = await Newsletter.find().sort({ date: -1 });
res.json(subscribers);
} catch (err) {
res.status(500).json({ error: err.message });
}
});
app.post('/api/orders', async (req, res) => {
try {
const items = Array.isArray(req.body.items) ? req.body.items : [];
const subtotal = Number.isFinite(Number(req.body.subtotal))
? Number(req.body.subtotal)
: items.reduce((sum, i) => sum + (Number(i.price) || 0) * (Number(i.quantity) || 0), 0);
const shipping = Number.isFinite(Number(req.body.shipping))
? Number(req.body.shipping)
: (subtotal > 1000 ? 0 : 150);
const tax = Number.isFinite(Number(req.body.tax)) ? Number(req.body.tax) : 0;
const discount = Number.isFinite(Number(req.body.discount)) ? Number(req.body.discount) : 0;
const totalAmount = Number.isFinite(Number(req.body.totalAmount))
? Number(req.body.totalAmount)
: subtotal + shipping + tax - discount;
const newOrder = new Order({
...req.body,
email: (req.body.email || '').trim().toLowerCase(),
items,
subtotal,
shipping,
tax,
discount,
totalAmount,
status: req.body.status || 'Pending'
});
const savedOrder = await newOrder.save();
res.json({ success: true, message: 'Order placed successfully!', orderId: savedOrder._id });
} catch (err) {
res.status(500).json({ success: false, error: err.message });
}
});
app.get('/api/orders', async (req, res) => {
try {
const orders = await Order.find().sort({ date: -1 });
res.json(orders);
} catch (err) {
res.status(500).json({ error: err.message });
}
});
app.put('/api/orders/:id/status', async (req, res) => {
try {
const { status } = req.body;
const order = await Order.findById(req.params.id);
if (!order) return res.status(404).json({ success: false, error: 'Order not found' });
order.status = status;
await order.save();
res.json({ success: true, order });
} catch (err) {
res.status(500).json({ success: false, error: err.message });
}
});
app.delete('/api/orders/:id', async (req, res) => {
try {
const deleted = await Order.findByIdAndDelete(req.params.id);
if (!deleted) return res.status(404).json({ success: false, error: 'Order not found' });
res.json({ success: true, message: 'Order deleted successfully!' });
} catch (err) {
res.status(500).json({ success: false, error: err.message });
}
});
app.post('/api/register', async (req, res) => {
try {
const name = (req.body.name || '').trim();
const email = (req.body.email || '').trim().toLowerCase();
const password = req.body.password;
if (!name || !email || !password) {
return res.status(400).json({ success: false, error: 'Name, email, and password are required.' });
}
const existingUser = await User.findOne({ email });
if (existingUser) {
return res.status(400).json({ success: false, error: 'Email is already registered.' });
}
const isAdmin = email === 'admin@barakah.com.pk' || email === 'saba.ali.azfar@gmail.com';
const newUser = new User({ name, email, password, isAdmin });
await newUser.save();
res.json({
success: true,
user: { id: newUser._id, name: newUser.name, email: newUser.email, isAdmin: newUser.isAdmin }
});
} catch (err) {
res.status(500).json({ success: false, error: err.message });
}
});
app.post('/api/login', async (req, res) => {
try {
const email = (req.body.email || '').trim().toLowerCase();
const password = req.body.password;
const user = await User.findOne({ email, password });
if (!user) {
return res.status(400).json({ success: false, error: 'Invalid email or password.' });
}
res.json({
success: true,
user: { id: user._id, name: user.name, email: user.email, isAdmin: user.isAdmin }
});
} catch (err) {
res.status(500).json({ success: false, error: err.message });
}
});
// 4. ADMIN USER MANAGEMENT ENDPOINTS
app.get('/api/admin/users', async (req, res) => {
try {
const users = await User.find().sort({ date: -1 });
res.json(users);
} catch (err) {
res.status(500).json({ error: err.message });
}
});
app.put('/api/admin/users/:id/password', async (req, res) => {
try {
const { newPassword } = req.body;
if (!newPassword || newPassword.trim() === '') {
return res.status(400).json({ success: false, error: 'Password cannot be empty.' });
}
const user = await User.findById(req.params.id);
if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
user.password = newPassword.trim();
await user.save();
res.json({ success: true, message: 'Password updated successfully!' });
} catch (err) {
res.status(500).json({ success: false, error: err.message });
}
});
app.put('/api/admin/users/:id/admin', async (req, res) => {
try {
const { isAdmin } = req.body;
const user = await User.findById(req.params.id);
if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
user.isAdmin = Boolean(isAdmin);
await user.save();
res.json({ success: true, message: 'Admin status updated successfully!' });
} catch (err) {
res.status(500).json({ success: false, error: err.message });
}
});
app.delete('/api/admin/users/:id', async (req, res) => {
try {
const user = await User.findByIdAndDelete(req.params.id);
if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
res.json({ success: true, message: 'User deleted successfully.' });
} catch (err) {
res.status(500).json({ success: false, error: err.message });
}
});
// 5. START LOCALLY OR EXPORT FOR VERCEL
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