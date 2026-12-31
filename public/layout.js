// Inject favicon across all pages immediately
(function injectFavicon() {
    if (document.querySelector('link[rel*="icon"]')) return;
    const icons = [
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
        { rel: "icon", type: "image/png", sizes: "192x192", href: "/favicon-192.png" },
        { rel: "apple-touch-icon", href: "/favicon-192.png" }
    ];
    icons.forEach(attrs => {
        const link = document.createElement("link");
        Object.entries(attrs).forEach(([k, v]) => link.setAttribute(k, v));
        document.head.appendChild(link);
    });
})();

document.addEventListener("DOMContentLoaded", () => {
    initLayout();
});

// Makes stored customer text safe to place inside HTML (admin and transporter pages)
function escapeDeep(v) {
    if (typeof v === "string") return v.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
    if (v && typeof v === "object") Object.keys(v).forEach(k => { v[k] = escapeDeep(v[k]); });
    return v;
}

// Share cart, wishlist and addresses with the mobile app
document.head.appendChild(Object.assign(document.createElement("script"), { src: "sync.js" }));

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
        <div class="promo-ticker-bar">
            <div class="promo-ticker-track">
                <span>Special Offer: Get free delivery on orders above Rs. 1000!</span>
                <span>New Update: Fresh farm organic eggs now stocked daily.</span>
                <span>Flash Sale: Use code EGG10 for 10% off your next purchase!</span>
                <span>Special Offer: Get free delivery on orders above Rs. 1000!</span>
                <span>New Update: Fresh farm organic eggs now stocked daily.</span>
                <span>Flash Sale: Use code EGG10 for 10% off your next purchase!</span>
            </div>
        </div>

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
                <img src="imgs/Barakah Logo/Barakah-text-logo-transparent.png" alt="Fresh Eggs Logo">
            </a>

            <div class="links">
                <a href="main.html" class="link">Home</a>
                <a href="about.html" class="link">About</a>
                <a href="benefits.html" class="link">Benefits</a>
                <a href="shop.html" class="link">Shop</a>
                <a href="contact.html" class="link">Contact</a>
            </div>

            <div class="nav-actions">
                <a href="shop.html" class="icon-btn search-box" aria-label="Search"><i class="fa-solid fa-magnifying-glass"></i></a>
                <a href="wishlist.html" class="cart-wrapper" aria-label="Wishlist" style="text-decoration: none;">
                    <button type="button" class="icon-btn" aria-label="Wishlist"><i class="fa-regular fa-heart"></i></button>
                    <span class="cart-badge" id="wishlistCount" style="background-color: #e74c3c;">0</span>
                </a>
                <div class="account-menu-container" style="position: relative; display: inline-block;">
                    <button class="icon-btn" id="accountMenuBtn" aria-label="Account"><i class="fa-regular fa-user"></i></button>
                    <div class="account-dropdown-menu" id="accountDropdown"></div>
                </div>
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
            <!-- Col 1: Logo & Description -->
            <div class="footer-col brand-col">
                <div class="footer-logos">
                    <img src="imgs/Barakah Logo/2-main-transparent.png" alt="Fresh Eggs Logo">
                </div>
                <p class="footer-desc">
                    We are committed to providing Barakah, nutritious and high-quality eggs to your family every day.
                </p>
                <div class="social-links">
                    <a href="https://www.facebook.com/barakaheggs" aria-label="Facebook"><i class="fa-brands fa-facebook-f"></i></a>
                    <a href="https://www.instagram.com/barakaheggs" aria-label="Instagram"><i class="fa-brands fa-instagram"></i></a>
                    <a href="https://www.youtube.com/barakaheggs" aria-label="YouTube"><i class="fa-brands fa-youtube"></i></a>
                    <a href="https://www.linkedin.com/company/barakaheggs" aria-label="LinkedIn"><i class="fa-brands fa-linkedin-in"></i></a>
                </div>
            </div>

            <!-- Col 2: Get in Touch -->
            <div class="footer-col">
                <h3>Get in Touch</h3>
                <ul style="list-style: none; font-size: 13.5px; line-height: 1.7; color: var(--text-muted);">
                    <li style="margin-bottom: 10px;"><strong style="color: var(--text-dark);">Branch Address:</strong> FB Area, Near Mukka Chowk.</li>
                    <li style="margin-bottom: 10px;"><strong style="color: var(--text-dark);">WhatsApp:</strong> +92 339 2588206</li>
                    <li style="margin-bottom: 10px;"><strong style="color: var(--text-dark);">Email:</strong> info@barakah.com.pk</li>
                    <li><strong style="color: var(--text-dark);">Customer Support:</strong> 7 Days a Week, 10:00am - 09:00pm</li>
                </ul>
            </div>

            <!-- Col 3: Customer Service -->
            <div class="footer-col">
                <h3>Customer Service</h3>
                <ul>
                    <li><a href="track-order.html">Track Order</a></li>
                    <li><a href="driver.html">Transporter Portal</a></li>
                    <li><a href="return-refund.html">Return &amp; Refund Policy</a></li>
                    <li><a href="terms-conditions.html">Terms &amp; Conditions</a></li>
                    <li><a href="privacy-policy.html">Privacy Policy</a></li>
                    <li><a href="faqs.html">FAQs</a></li>
                </ul>
            </div>

            <!-- Col 4: Newsletter -->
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
            <p>&copy; 2026 | Barakah Eggs. All Rights Reserved.</p>
        </div>
    </footer>

    <a href="https://wa.me/923392588206?text=Hello%20Barakah%20Eggs!" class="whatsapp-float" target="_blank" aria-label="Chat on WhatsApp">
        <i class="fa-brands fa-whatsapp"></i>
    </a>
    `;

    // 3. Inject Header & Footer into placeholders
    const headerPlaceholder = document.getElementById("header-placeholder");
    const footerPlaceholder = document.getElementById("footer-placeholder");

    if (headerPlaceholder) headerPlaceholder.outerHTML = headerHTML;
    if (footerPlaceholder) footerPlaceholder.outerHTML = footerHTML;

    // Newsletter Form Submission Logic (Attached after injection)
    const newsletterForm = document.querySelector(".newsletter-form");
    if (newsletterForm) {
        newsletterForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const emailInput = newsletterForm.querySelector("input[type='email']");
            const email = emailInput.value;

            try {
                const response = await fetch('/api/newsletter', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email })
                });
                const result = await response.json();
                if (result.success) {
                    alert("Thank you for subscribing!");
                    emailInput.value = "";
                } else {
                    alert(result.error || "Subscription failed.");
                }
            } catch (err) {
                console.error(err);
                alert("Server connection error.");
            }
        });
    }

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

    // 7. Account Menu & Authentication Modal System
    const accountBtn = document.getElementById("accountMenuBtn");
    const accountDropdown = document.getElementById("accountDropdown");

    if (accountBtn && accountDropdown) {
        function renderAccountDropdown() {
            const user = JSON.parse(localStorage.getItem("loggedUser") || "null");
            if (user) {
                const role = user.isAdmin || user.role === "admin" ? "admin" : (user.role || "customer");
                const isAdmin = role === "admin";
                const isDriver = role === "driver" || isAdmin;
                accountDropdown.innerHTML = `
                    <div style="padding: 12px 16px; border-bottom: 1px solid var(--border-light); margin-bottom: 6px;">
                        <strong style="display: block; color: var(--text-dark); font-size: 14px;">${user.name}</strong>
                        <small style="color: var(--text-muted); font-size: 12px;">${user.email}</small>
                        <div style="margin-top: 4px;"><span style="font-size: 10px; font-weight: 700; text-transform: uppercase; background: var(--green-tint); color: var(--green-dark); padding: 2px 7px; border-radius: 999px;">${role === "driver" ? "Transporter" : role}</span></div>
                    </div>
                    <a href="my-account.html" style="display: flex; align-items: center; gap: 10px; padding: 10px 16px; color: var(--text-main); text-decoration: none; font-size: 13.5px;"><i class="fa-regular fa-user"></i> My Account</a>
                    ${isDriver ? '<a href="driver.html" style="display: flex; align-items: center; gap: 10px; padding: 10px 16px; color: var(--blue-primary); text-decoration: none; font-size: 13.5px; font-weight: 600;"><i class="fa-solid fa-truck"></i> Transporter Dashboard</a>' : ''}
                    ${isAdmin ? '<a href="admin.html" style="display: flex; align-items: center; gap: 10px; padding: 10px 16px; color: var(--green-primary); text-decoration: none; font-size: 13.5px; font-weight: 600;"><i class="fa-solid fa-gauge"></i> Admin Dashboard</a>' : ''}
                    <button type="button" id="logoutBtn" style="display: flex; align-items: center; gap: 10px; padding: 10px 16px; width: 100%; background: none; border: none; color: #dc2626; text-align: left; font-size: 13.5px; cursor: pointer;"><i class="fa-solid fa-right-from-bracket"></i> Logout</button>
                `;
                document.getElementById("logoutBtn").addEventListener("click", () => {
                    localStorage.removeItem("loggedUser");
                    localStorage.removeItem("barakah_auth_token");
                    window.location.href = "main.html";
                });
            } else {
                accountDropdown.innerHTML = `
                    <a href="login.html" style="display: flex; align-items: center; gap: 10px; padding: 11px 16px; color: var(--text-dark); text-decoration: none; font-size: 13.5px; font-weight: 600;"><i class="fa-solid fa-right-to-bracket"></i> Sign In</a>
                    <a href="signup.html" style="display: flex; align-items: center; gap: 10px; padding: 10px 16px; color: var(--green-primary); text-decoration: none; font-size: 13.5px; font-weight: 600; border-top: 1px solid var(--border-light);"><i class="fa-solid fa-user-plus"></i> Create Account</a>
                    <a href="login.html?role=driver" style="display: flex; align-items: center; gap: 10px; padding: 10px 16px; color: var(--blue-primary); text-decoration: none; font-size: 12.5px; font-weight: 600; border-top: 1px solid var(--border-light);"><i class="fa-solid fa-truck"></i> Transporter Login</a>
                `;
            }
        }

        renderAccountDropdown();

        accountBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            accountDropdown.classList.toggle("active");
        });

        document.addEventListener("click", () => {
            accountDropdown.classList.remove("active");
        });
    }
}

function openAuthModal() {
    if (document.getElementById("authModalOverlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "authModalOverlay";
    overlay.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 99999;";

    overlay.innerHTML = `
        <div style="background: white; width: 90%; max-width: 400px; border-radius: 16px; padding: 30px; box-shadow: 0 10px 30px rgba(0,0,0,0.15); position: relative;">
            <button type="button" id="closeAuthModal" style="position: absolute; top: 15px; right: 15px; background: none; border: none; font-size: 18px; cursor: pointer; color: var(--text-muted);"><i class="fa-solid fa-xmark"></i></button>
            <div style="text-align: center; margin-bottom: 22px;">
                <h3 id="authModalTitle" style="color: var(--text-dark); font-size: 1.4rem;">Sign In</h3>
            </div>
            <form id="authForm">
                <div id="nameFieldGroup" style="display: none; margin-bottom: 14px;">
                    <label style="font-size: 13px; font-weight: 600; color: var(--text-dark); display: block; margin-bottom: 6px;">Full Name</label>
                    <input type="text" id="authName" placeholder="Enter your full name" style="width: 100%; padding: 11px 14px; border: 1px solid var(--border-input); border-radius: 8px; font-size: 14px; outline: none;">
                </div>
                <div style="margin-bottom: 14px;">
                    <label style="font-size: 13px; font-weight: 600; color: var(--text-dark); display: block; margin-bottom: 6px;">Email Address</label>
                    <input type="email" id="authEmail" placeholder="Enter your email" required style="width: 100%; padding: 11px 14px; border: 1px solid var(--border-input); border-radius: 8px; font-size: 14px; outline: none;">
                </div>
                <div style="margin-bottom: 22px;">
                    <label style="font-size: 13px; font-weight: 600; color: var(--text-dark); display: block; margin-bottom: 6px;">Password</label>
                    <div style="position: relative;">
                        <input type="password" id="authPassword" placeholder="Enter your password" required style="width: 100%; padding: 11px 40px 11px 14px; border: 1px solid var(--border-input); border-radius: 8px; font-size: 14px; outline: none;">
                        <button type="button" id="togglePasswordBtn" aria-label="Toggle Password Visibility" style="position: absolute; right: 12px; top: 50%; transform: translateY(-50%); background: none; border: none; color: var(--text-muted); cursor: pointer; font-size: 15px;">
                            <i class="fa-regular fa-eye"></i>
                        </button>
                    </div>
                </div>
                <button type="submit" id="authSubmitBtn" style="width: 100%; background: var(--green-primary); color: white; border: none; border-radius: 8px; padding: 12px; font-size: 14px; font-weight: 600; cursor: pointer;">Sign In</button>
            </form>
            <p style="text-align: center; margin-top: 18px; font-size: 13.5px; color: var(--text-muted);">
                <span id="authTogglePrompt">Don't have an account?</span> <a href="#" id="authToggleLink" style="color: var(--green-primary); font-weight: 600; text-decoration: none;">Register</a>
            </p>
        </div>
    `;

    document.body.appendChild(overlay);

    // Eye Icon Toggle Logic
    const passwordInput = document.getElementById("authPassword");
    const togglePwdBtn = document.getElementById("togglePasswordBtn");
    togglePwdBtn.addEventListener("click", () => {
        const isHidden = passwordInput.type === "password";
        passwordInput.type = isHidden ? "text" : "password";
        togglePwdBtn.innerHTML = isHidden
            ? '<i class="fa-regular fa-eye-slash"></i>'
            : '<i class="fa-regular fa-eye"></i>';
    });

    // Mode Switch Logic (Sign In <-> Register)
    let isRegister = false;
    const title = document.getElementById("authModalTitle");
    const nameGroup = document.getElementById("nameFieldGroup");
    const submitBtn = document.getElementById("authSubmitBtn");
    const togglePrompt = document.getElementById("authTogglePrompt");
    const toggleLink = document.getElementById("authToggleLink");

    toggleLink.addEventListener("click", (e) => {
        e.preventDefault();
        isRegister = !isRegister;
        title.textContent = isRegister ? "Create Account" : "Sign In";
        nameGroup.style.display = isRegister ? "block" : "none";
        submitBtn.textContent = isRegister ? "Register" : "Sign In";
        togglePrompt.textContent = isRegister ? "Already have an account?" : "Don't have an account?";
        toggleLink.textContent = isRegister ? "Sign In" : "Register";
    });

    document.getElementById("closeAuthModal").addEventListener("click", () => overlay.remove());
    overlay.addEventListener("click", (e) => {
        if (e.target === overlay) overlay.remove();
    });

    // Form Submission Logic
    document.getElementById("authForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = document.getElementById("authEmail").value.trim();
        const password = document.getElementById("authPassword").value.trim();
        const name = document.getElementById("authName")?.value.trim() || "";

        const endpoint = isRegister ? "/api/register" : "/api/login";
        const payload = isRegister ? { name, email, password } : { email, password };

        try {
            const res = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const result = await res.json();
            if (result.success) {
                localStorage.setItem("loggedUser", JSON.stringify(result.user));
                if (result.token) localStorage.setItem("barakah_auth_token", result.token);
                alert(isRegister ? "Registration successful!" : "Signed in successfully!");
                window.location.reload();
            } else {
                alert(result.error || "Authentication failed.");
            }
        } catch (err) {
            console.error(err);
            alert("Server connection error.");
        }
    });
}