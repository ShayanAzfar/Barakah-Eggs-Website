require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static('.'));

const MONGO_URI = process.env.MONGO_URI;

mongoose.connect(MONGO_URI)
    .then(async () => {
        console.log('Connected to MongoDB Atlas successfully!');
        await seedInitialProducts();
    })
    .catch((err) => console.error('MongoDB connection error:', err));


// 2. DEFINE DATABASE SCHEMAS & MODELS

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
    area: String,
    address: String,
    location: String, // Added GPS Location field
    items: Array,
    totalAmount: Number,
    status: { type: String, default: 'Pending' },
    date: { type: Date, default: Date.now }
});
const Order = mongoose.model('Order', OrderSchema);

// Product Schema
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

// Seed your 3 original products if the database is empty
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


// 3. PRODUCT MANAGEMENT ENDPOINTS (CRUD)

// Get all products
app.get('/api/products', async (req, res) => {
    try {
        const products = await Product.find().sort({ date: 1 });
        res.json(products);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Add a new product
// Add a new product
app.post('/api/products', async (req, res) => {
    try {
        const { name, price, category, image, description, options } = req.body;
        
        // Use custom options if provided; otherwise default to a single standard option
        const productOptions = (options && options.length > 0)
            ? options.map(opt => ({
                size: opt.size,
                fullLabel: opt.fullLabel || opt.size,
                price: Number(opt.price),
                image: opt.image || image
            }))
            : [{ size: "Standard", fullLabel: "Standard Pack", price: Number(price), image }];

        const newProduct = new Product({
            name,
            price: Number(productOptions[0].price), // Base price matches first option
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

// Edit / Rename an existing product
app.put('/api/products/:id', async (req, res) => {
    try {
        const { name, price, category, image, description, options } = req.body;
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, error: 'Product not found' });

        product.name = name;
        product.category = category;
        product.image = image;
        product.description = description;

        if (options && options.length > 0) {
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

// Delete a product
app.delete('/api/products/:id', async (req, res) => {
    try {
        await Product.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Product deleted!' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});


// 4. FORM SUBMISSION & ADMIN VIEW ENDPOINTS

app.post('/api/contact', async (req, res) => {
    try {
        const newContact = new Contact(req.body);
        await newContact.save();
        res.json({ success: true, message: 'Message saved to database!' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.post('/api/newsletter', async (req, res) => {
    try {
        const newSubscriber = new Newsletter({ email: req.body.email });
        await newSubscriber.save();
        res.json({ success: true, message: 'Subscribed successfully!' });
    } catch (err) {
        res.status(400).json({ success: false, error: 'Email already subscribed or invalid.' });
    }
});

app.post('/api/orders', async (req, res) => {
    try {
        const newOrder = new Order(req.body);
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

app.get('/api/contact', async (req, res) => {
    try {
        const messages = await Contact.find().sort({ date: -1 });
        res.json(messages);
    } catch (err) {
        res.status(500).json({ error: err.message });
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


// 5. START SERVER
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

// Get all registered users
app.get('/api/admin/users', async (req, res) => {
    try {
        const users = await User.find().select('-password').sort({ date: -1 });
        // Also include password for admin viewing as requested
        const usersWithPassword = await User.find().sort({ date: -1 });
        res.json(usersWithPassword);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Admin update user password
app.put('/api/admin/users/:id/password', async (req, res) => {
    try {
        const { newPassword } = req.body;
        if (!newPassword || newPassword.trim() === "") {
            return res.status(400).json({ success: false, error: "Password cannot be empty." });
        }
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, error: "User not found." });

        user.password = newPassword.trim();
        await user.save();
        res.json({ success: true, message: "Password updated successfully!" });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Add User Schema and Model
const UserSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true }, // In production, hash this with bcrypt!
    isAdmin: { type: Boolean, default: false },
    date: { type: Date, default: Date.now }
});
const User = mongoose.model('User', UserSchema);

// Register Endpoint
app.post('/api/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        
        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ success: false, error: 'Email is already registered.' });
        }

        // Set admin status if email matches designated admin or first account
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

// Login Endpoint
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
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
// Update Order Status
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

// Delete Order
app.delete('/api/orders/:id', async (req, res) => {
    try {
        await Order.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Order deleted successfully!' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Toggle Admin Status
app.put('/api/admin/users/:id/admin', async (req, res) => {
    try {
        const { isAdmin } = req.body;
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, error: "User not found." });

        user.isAdmin = isAdmin;
        await user.save();
        res.json({ success: true, message: "Admin status updated successfully!" });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Delete User Account
app.delete('/api/admin/users/:id', async (req, res) => {
    try {
        const user = await User.findByIdAndDelete(req.params.id);
        if (!user) return res.status(404).json({ success: false, error: "User not found." });
        res.json({ success: true, message: "User deleted successfully." });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});