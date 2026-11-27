document.addEventListener("DOMContentLoaded", () => {
    initLayout();
});

// Fallback if DOM is already loaded when script runs
if (document.readyState === "complete" || document.readyState === "interactive") {
    initLayout();
}

function initLayout() {
    // Prevent duplicate injection if already loaded
    if (document.querySelector(".header")) return;

    // 1. Reusable Header HTML
    const headerHTML = `
    <header class="header">
        <!-- Top Green Bar -->
        <div class="nav1">
            <div class="promotion-container">
                <span>100% Vegetarian Food</span>
                <span class="barrier">|</span>
                <span>No Antibiotics</span>
                <span class="barrier">|</span>
                <span>Fresh From Farm</span>
                <span class="barrier">|</span>
                <span>Hygienic &amp; Safe</span>
            </div>

            <div class="deliverying">
                <span>Delivering In</span>
                <div class="location-dropdown-container">
                    <button class="location-pill" id="cityBtn">
                        <i class="fa-solid fa-location-dot"></i>
                        <span id="selectedCity">Karachi</span>
                        <i class="fa-solid fa-angle-down"></i>
                    </button>
                    <ul class="city-dropdown-list hidden" id="cityList">
                        <li>Faisalabad</li>
                        <li>Islamabad/Rawalpindi</li>
                        <li class="selected">Karachi</li>
                        <li>Lahore</li>
                        <li>Sialkot</li>
                    </ul>
                </div>
                <a href="track-order.html" class="track-order">
                    <i class="fa-solid fa-cube"></i> Track Order
                </a>
            </div>
        </div>

        <!-- Main White Navbar -->
        <nav class="nav2">
            <button class="hamburger-btn" id="hamburgerBtn" aria-label="Toggle Menu">
                <i class="fa-solid fa-bars"></i>
            </button>

            <a href="main.html" class="logo">
                <img src="https://images.squarespace-cdn.com/content/v1/6ae0017c94091f5f1c0a1871/c5ea5dd5-f4a8-4a49-8bf6-801257812812/sunrise+logo.png" alt="Fresh Eggs Logo">
            </a>

            <div class="links">
                <a href="main.html" class="link">Home</a>
                <a href="about.html" class="link">About</a>
                <a href="benefits.html" class="link">Benefits</a>
                <a href="certifications.html" class="link">Certifications</a>
                <a href="shop.html" class="link">Shop</a>
                <a href="contact.html" class="link">Contact</a>
            </div>

            <div class="nav-actions">
                <a href="shop.html" class="icon-btn search-box" aria-label="Search"><i class="fa-solid fa-magnifying-glass"></i></a>
                <a href="wishlist.html" class="cart-wrapper" aria-label="Wishlist" style="text-decoration: none;">
                    <button type="button" class="icon-btn" aria-label="Wishlist"><i class="fa-regular fa-heart"></i></button>
                    <span class="cart-badge" id="wishlistCount" style="background-color: #e74c3c;">0</span>
                </a>
                <button class="icon-btn" aria-label="Account"><i class="fa-regular fa-user"></i></button>
                <a href="cart.html">
                    <div class="cart-wrapper" id="cartToggleBtn">
                        <button class="icon-btn" aria-label="Cart"><i class="fa-solid fa-cart-shopping"></i></button>
                        <span class="cart-badge" id="cartCount">0</span>
                    </div>
                </a>
                <a href="shop.html" class="order-now-btn">Order Now</a>
            </div>
        </nav>
    </header>
    `;

    // 2. Reusable Footer & WhatsApp HTML
    const footerHTML = `
    <footer class="footer">
        <div class="footer-container">
            <div class="footer-col brand-col">
                <div class="footer-logos">
                    <img src="https://images.squarespace-cdn.com/content/v1/6ae0017c94091f5f1c0a1871/c5ea5dd5-f4a8-4a49-8bf6-801257812812/sunrise+logo.png" alt="Fresh Eggs Logo">
                </div>
                <p class="footer-desc">
                    We are committed to providing farm fresh, nutritious and high-quality eggs to your family every day.
                </p>
                <div class="social-links">
                    <a href="#" aria-label="Facebook"><i class="fa-brands fa-facebook-f"></i></a>
                    <a href="#" aria-label="Instagram"><i class="fa-brands fa-instagram"></i></a>
                    <a href="#" aria-label="YouTube"><i class="fa-brands fa-youtube"></i></a>
                    <a href="#" aria-label="LinkedIn"><i class="fa-brands fa-linkedin-in"></i></a>
                </div>
            </div>

            <div class="footer-col">
                <h3>Quick Links</h3>
                <ul>
                    <li><a href="main.html">Home</a></li>
                    <li><a href="about.html">About Us</a></li>
                    <li><a href="shop.html">Shop</a></li>
                    <li><a href="benefits.html">Benefits</a></li>
                    <li><a href="contact.html">Contact Us</a></li>
                </ul>
            </div>

            <div class="footer-col">
                <h3>Customer Service</h3>
                <ul>
                    <li><a href="track-order.html">Track Order</a></li>
                    <li><a href="return-policy.html">Return &amp; Refund Policy</a></li>
                    <li><a href="terms.html">Terms &amp; Conditions</a></li>
                    <li><a href="privacy.html">Privacy Policy</a></li>
                    <li><a href="faqs.html">FAQs</a></li>
                </ul>
            </div>

            <div class="footer-col newsletter-col">
                <h3>Newsletter</h3>
                <p>Subscribe to get updates on new products and exclusive offers.</p>
                <form class="newsletter-form">
                    <input type="email" placeholder="Enter your email" required>
                    <button type="submit">Subscribe</button>
                </form>
            </div>
        </div>

        <div class="footer-bottom">
            <p>&copy; 2026 | Fresh Eggs. All Rights Reserved.</p>
        </div>
    </footer>

    <a href="https://wa.me/923001234567?text=Hello%20Fresh%20Eggs!" class="whatsapp-float" target="_blank" aria-label="Chat on WhatsApp">
        <i class="fa-brands fa-whatsapp"></i>
    </a>
    `;

    // 3. Inject Header & Footer into placeholders
    const headerPlaceholder = document.getElementById("header-placeholder");
    const footerPlaceholder = document.getElementById("footer-placeholder");

    if (headerPlaceholder) headerPlaceholder.outerHTML = headerHTML;
    if (footerPlaceholder) footerPlaceholder.outerHTML = footerHTML;

    // 4. Highlight active page link in navbar
    const currentPage = window.location.pathname.split("/").pop() || "main.html";
    document.querySelectorAll(".links .link").forEach(link => {
        if (link.getAttribute("href") === currentPage) {
            link.classList.add("active");
        }
    });

    // 5. City Selector Dropdown Logic
    const cityBtn = document.getElementById("cityBtn");
    const cityList = document.getElementById("cityList");
    const selectedCity = document.getElementById("selectedCity");

    if (cityBtn && cityList) {
        cityBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            cityList.classList.toggle("hidden");
        });

        cityList.querySelectorAll("li").forEach(item => {
            item.addEventListener("click", () => {
                cityList.querySelectorAll("li").forEach(li => li.classList.remove("selected"));
                item.classList.add("selected");
                if (selectedCity) selectedCity.textContent = item.textContent;
                cityList.classList.add("hidden");
            });
        });

        document.addEventListener("click", () => cityList.classList.add("hidden"));
    }

    // 6. Mobile Hamburger Menu Toggle Logic
    const hamburgerBtn = document.getElementById("hamburgerBtn");
    const navLinks = document.querySelector(".links");

    if (hamburgerBtn && navLinks) {
        hamburgerBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            navLinks.classList.toggle("active");
            const icon = hamburgerBtn.querySelector("i");
            if (icon) {
                icon.classList.toggle("fa-bars");
                icon.classList.toggle("fa-xmark");
            }
        });

        // Close menu when clicking outside
        document.addEventListener("click", (e) => {
            if (!navLinks.contains(e.target) && !hamburgerBtn.contains(e.target)) {
                navLinks.classList.remove("active");
                const icon = hamburgerBtn.querySelector("i");
                if (icon) icon.className = "fa-solid fa-bars";
            }
        });
    }
}