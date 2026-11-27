// ==========================================
// FRESH EGGS E-COMMERCE JAVASCRIPT
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
    initCitySelector();
    initCartSystem();
    initShopFiltersAndSort();
    initWishlistSystem();
    initCouponSystem();
    initCheckoutSystem();
    initContactForm();
});

// ------------------------------------------
// 1. CITY SELECTION & PERSISTENCE
// ------------------------------------------
function initCitySelector() {
    const savedCity = localStorage.getItem("selectedCity");
    const selectedCitySpan = document.getElementById("selectedCity");
    
    if (savedCity && selectedCitySpan) {
        selectedCitySpan.textContent = savedCity;
        document.querySelectorAll(".city-dropdown-list li").forEach(li => {
            if (li.textContent.trim() === savedCity) {
                li.classList.add("selected");
            } else {
                li.classList.remove("selected");
            }
        });
    }

    document.addEventListener("click", (e) => {
        const cityLi = e.target.closest(".city-dropdown-list li");
        if (cityLi) {
            const city = cityLi.textContent.trim();
            localStorage.setItem("selectedCity", city);
            if (selectedCitySpan) selectedCitySpan.textContent = city;
        }
    });
}

// ------------------------------------------
// 2. LOCALSTORAGE CART & LIVE TOTALING
// ------------------------------------------
function getCart() {
    try {
        return JSON.parse(localStorage.getItem("freshEggsCart")) || [];
    } catch (e) {
        return [];
    }
}

function saveCart(cart) {
    localStorage.setItem("freshEggsCart", JSON.stringify(cart));
    updateCartBadge();
}

function updateCartBadge() {
    const cart = getCart();
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    
    document.querySelectorAll(".cart-badge").forEach(badge => {
        badge.textContent = totalItems;
        badge.style.display = "flex";
    });
}

function initCartSystem() {
    updateCartBadge();

    // Add to Cart from Main or Shop Pages
    document.addEventListener("click", (e) => {
        const addBtn = e.target.closest(".add-to-cart-btn, .shop-add-btn");
        if (!addBtn) return;

        const card = addBtn.closest(".product-card, .shop-card");
        if (!card) return;

        const id = card.dataset.id || "golden-12";
        const name = card.dataset.name || card.querySelector(".product-title, .shop-card-title")?.textContent.trim() || "Farm Fresh Eggs";
        const priceText = card.dataset.price || card.querySelector(".product-price, .shop-card-price")?.textContent.replace(/[^0-9]/g, "") || "467";
        const price = parseInt(priceText, 10);
        const image = card.querySelector("img")?.src || "https://media.naheed.pk/catalog/product/cache/754dff3e738e3f57a8aa525bf976194b/1/2/1290246-rpl-1.jpg";

        let cart = getCart();
        const existing = cart.find(item => item.id === id);
        if (existing) {
            existing.quantity += 1;
        } else {
            cart.push({ id, name, price, quantity: 1, image });
        }

        saveCart(cart);

        const originalText = addBtn.innerHTML;
        addBtn.innerHTML = `<i class="fa-solid fa-check"></i> Added!`;
        addBtn.style.backgroundColor = "var(--green-primary)";
        setTimeout(() => {
            addBtn.innerHTML = originalText;
            addBtn.style.backgroundColor = "";
        }, 1200);

        if (document.getElementById("cartItemsContainer")) {
            renderCartPage();
        }
    });

    // Cart Page Interactivity
    const cartContainer = document.getElementById("cartItemsContainer");
    if (cartContainer) {
        renderCartPage();

        cartContainer.addEventListener("click", (e) => {
            const row = e.target.closest(".cart-item-row");
            if (!row) return;
            const id = row.dataset.id;
            let cart = getCart();

            if (e.target.closest(".plus-btn")) {
                const item = cart.find(i => i.id === id);
                if (item) item.quantity += 1;
                saveCart(cart);
                renderCartPage();
            } else if (e.target.closest(".minus-btn")) {
                const item = cart.find(i => i.id === id);
                if (item && item.quantity > 1) {
                    item.quantity -= 1;
                } else {
                    cart = cart.filter(i => i.id !== id);
                }
                saveCart(cart);
                renderCartPage();
            } else if (e.target.closest(".remove-item-btn")) {
                cart = cart.filter(i => i.id !== id);
                saveCart(cart);
                renderCartPage();
            }
        });

        const clearCartBtn = document.getElementById("clearCartBtn");
        if (clearCartBtn) {
            clearCartBtn.addEventListener("click", () => {
                saveCart([]);
                renderCartPage();
            });
        }
    }
}

function renderCartPage() {
    const container = document.getElementById("cartItemsContainer");
    if (!container) return;

    const cart = getCart();
    const discount = parseFloat(localStorage.getItem("appliedDiscount") || 0);

    if (cart.length === 0) {
        container.innerHTML = `<div style="padding: 40px; text-align: center; color: var(--text-muted); grid-column: span 4;">Your cart is empty. <a href="shop.html" style="color: var(--green-primary); font-weight: 600;">Go shopping</a></div>`;
        updateCartSummary(0, 0, 0);
        return;
    }

    let html = "";
    let subtotal = 0;
    let totalItemsCount = 0;

    cart.forEach(item => {
        const itemSubtotal = item.price * item.quantity;
        subtotal += itemSubtotal;
        totalItemsCount += item.quantity;

        html += `
        <div class="cart-item-row" data-id="${item.id}" data-price="${item.price}">
            <div class="cart-item-product">
                <button type="button" class="remove-item-btn" aria-label="Remove item">
                    <i class="fa-solid fa-xmark"></i>
                </button>
                <div class="cart-item-thumb">
                    <img src="${item.image}" alt="${item.name}">
                </div>
                <div class="cart-item-meta">
                    <h3>${item.name}</h3>
                    <span>Pack</span>
                </div>
            </div>

            <div class="cart-item-price">Rs ${item.price.toLocaleString()}</div>

            <div class="cart-item-qty">
                <div class="qty-pill-control">
                    <button type="button" class="qty-btn minus-btn" aria-label="Decrease quantity">&minus;</button>
                    <span class="qty-value">${item.quantity}</span>
                    <button type="button" class="qty-btn plus-btn" aria-label="Increase quantity">+</button>
                </div>
            </div>

            <div class="cart-item-subtotal">Rs ${itemSubtotal.toLocaleString()}</div>
        </div>`;
    });

    container.innerHTML = html;
    const discountAmount = Math.round(subtotal * discount);
    const finalTotal = subtotal - discountAmount;
    updateCartSummary(totalItemsCount, subtotal, finalTotal, discountAmount);
}

function updateCartSummary(count, subtotal, total, discountAmount = 0) {
    const countEl = document.getElementById("summaryItemCount");
    const subtotalEl = document.getElementById("summarySubtotal");
    const totalEl = document.getElementById("summaryTotal");

    if (countEl) countEl.textContent = count;
    if (subtotalEl) subtotalEl.textContent = `Rs ${subtotal.toLocaleString()}`;
    if (totalEl) totalEl.textContent = `Rs ${total.toLocaleString()}`;
}

// ------------------------------------------
// 3. SHOP PAGE FILTERING & SORTING ENGINE
// ------------------------------------------
function initShopFiltersAndSort() {
    const grid = document.getElementById("shopProductsGrid");
    if (!grid) return;

    const categoryBtns = document.querySelectorAll(".category-btn");
    const priceRange = document.getElementById("priceRange");
    const maxPriceLabel = document.getElementById("maxPriceLabel");
    const packCheckboxes = document.querySelectorAll("input[name='packSize']");
    const sortSelect = document.getElementById("sortSelect");
    const clearFiltersBtn = document.getElementById("clearFiltersBtn");
    const resultsCount = document.getElementById("resultsCount");
    const categoryTitle = document.getElementById("currentCategoryTitle");

    let currentCategory = "all";

    categoryBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            categoryBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            currentCategory = btn.dataset.category;
            if (categoryTitle) categoryTitle.textContent = btn.textContent;
            filterAndSortProducts();
        });
    });

    if (priceRange) {
        priceRange.addEventListener("input", () => {
            if (maxPriceLabel) maxPriceLabel.textContent = priceRange.value;
            filterAndSortProducts();
        });
    }

    packCheckboxes.forEach(cb => cb.addEventListener("change", filterAndSortProducts));
    if (sortSelect) sortSelect.addEventListener("change", filterAndSortProducts);

    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener("click", () => {
            currentCategory = "all";
            categoryBtns.forEach(b => b.classList.remove("active"));
            if (categoryBtns[0]) categoryBtns[0].classList.add("active");
            if (categoryTitle) categoryTitle.textContent = "All Categories";
            if (priceRange) {
                priceRange.value = priceRange.max;
                if (maxPriceLabel) maxPriceLabel.textContent = priceRange.max;
            }
            packCheckboxes.forEach(cb => cb.checked = false);
            if (sortSelect) sortSelect.value = "popular";
            filterAndSortProducts();
        });
    }

    function filterAndSortProducts() {
        const cards = Array.from(grid.querySelectorAll(".shop-card"));
        const maxPrice = priceRange ? parseInt(priceRange.value, 10) : 99999;
        
        const selectedPacks = Array.from(packCheckboxes)
            .filter(cb => cb.checked)
            .map(cb => cb.value);

        let visibleCount = 0;

        cards.forEach(card => {
            const cat = card.dataset.category || "eggs";
            const price = parseInt(card.dataset.price || "0", 10);
            const pack = card.dataset.pack || "12";

            let matchesCategory = (currentCategory === "all" || cat === currentCategory);
            let matchesPrice = (price <= maxPrice);
            let matchesPack = (selectedPacks.length === 0 || selectedPacks.includes(pack));

            if (matchesCategory && matchesPrice && matchesPack) {
                card.style.display = "";
                visibleCount++;
            } else {
                card.style.display = "none";
            }
        });

        // Sorting
        const sortVal = sortSelect ? sortSelect.value : "popular";
        cards.sort((a, b) => {
            const priceA = parseInt(a.dataset.price || 0, 10);
            const priceB = parseInt(b.dataset.price || 0, 10);
            const ratingA = parseFloat(a.dataset.rating || 0);
            const ratingB = parseFloat(b.dataset.rating || 0);
            const nameA = a.dataset.name || "";
            const nameB = b.dataset.name || "";

            if (sortVal === "price-asc") return priceA - priceB;
            if (sortVal === "price-desc") return priceB - priceA;
            if (sortVal === "rating") return ratingB - ratingA;
            if (sortVal === "name-asc") return nameA.localeCompare(nameB);
            if (sortVal === "name-desc") return nameB.localeCompare(nameA);
            return 0; // Default popular
        });

        cards.forEach(card => grid.appendChild(card));

        if (resultsCount) {
            resultsCount.textContent = `Showing 1-${visibleCount} of ${visibleCount} results`;
        }
    }
}

// ------------------------------------------
// 4. PRODUCT CATALOG & WISHLIST SYSTEM
// ------------------------------------------
const PRODUCTS_CATALOG = {
    "omega3-30": {
        id: "omega3-30",
        name: "Farm Fresh Omega3 | 30 Eggs Tray",
        price: 1250,
        image: "https://media.naheed.pk/catalog/product/cache/754dff3e738e3f57a8aa525bf976194b/1/2/1290246-rpl-1.jpg"
    },
    "omega3-12": {
        id: "omega3-12",
        name: "Farm Fresh Omega3 | 12 Eggs Pack",
        price: 511,
        image: "https://media.naheed.pk/catalog/product/cache/754dff3e738e3f57a8aa525bf976194b/1/2/1290246-rpl-1.jpg"
    },
    "golden-30": {
        id: "golden-30",
        name: "Farm Fresh Golden | 30 Eggs Tray",
        price: 1130,
        image: "https://media.naheed.pk/catalog/product/cache/754dff3e738e3f57a8aa525bf976194b/1/2/1290246-rpl-1.jpg"
    },
    "golden-12": {
        id: "golden-12",
        name: "Farm Fresh Golden | 12 Eggs Pack",
        price: 467,
        image: "https://media.naheed.pk/catalog/product/cache/754dff3e738e3f57a8aa525bf976194b/1/2/1290246-rpl-1.jpg"
    },
    "classic-30": {
        id: "classic-30",
        name: "Farm Fresh Classic | 30 Eggs Tray",
        price: 853,
        image: "https://media.naheed.pk/catalog/product/cache/754dff3e738e3f57a8aa525bf976194b/1/2/1290246-rpl-1.jpg"
    },
    "classic-12": {
        id: "classic-12",
        name: "Farm Fresh Classic | 12 Eggs Pack",
        price: 353,
        image: "https://media.naheed.pk/catalog/product/cache/754dff3e738e3f57a8aa525bf976194b/1/2/1290246-rpl-1.jpg"
    }
};

function getWishlist() {
    try {
        return JSON.parse(localStorage.getItem("freshEggsWishlist")) || [];
    } catch (e) {
        return [];
    }
}

function saveWishlist(wishlist) {
    localStorage.setItem("freshEggsWishlist", JSON.stringify(wishlist));
    updateWishlistUI();
}

function updateWishlistUI() {
    const wishlist = getWishlist();

    // 1. Update Navbar Wishlist Badge
    const wishBadge = document.getElementById("wishlistCount");
    if (wishBadge) {
        wishBadge.textContent = wishlist.length;
        wishBadge.style.display = "flex";
    }

    // 2. Update Heart Icons on Shop / Main Cards
    document.querySelectorAll(".shop-card, .product-card").forEach(card => {
        const id = card.dataset.id;
        const btn = card.querySelector(".wishlist-btn");
        if (!btn) return;

        if (wishlist.includes(id)) {
            btn.classList.add("active");
            btn.innerHTML = `<i class="fa-solid fa-heart" style="color: #e74c3c;"></i>`;
        } else {
            btn.classList.remove("active");
            btn.innerHTML = `<i class="fa-regular fa-heart"></i>`;
        }
    });

    // 3. Re-render Wishlist Page if we are currently on wishlist.html
    if (document.getElementById("wishlistGrid")) {
        renderWishlistPage();
    }
}

function initWishlistSystem() {
    updateWishlistUI();

    document.addEventListener("click", (e) => {
        const wishBtn = e.target.closest(".wishlist-btn");
        if (!wishBtn) return;

        const card = wishBtn.closest(".shop-card, .product-card");
        if (!card) return;

        const id = card.dataset.id;
        if (!id) return;

        let wishlist = getWishlist();
        if (wishlist.includes(id)) {
            wishlist = wishlist.filter(item => item !== id);
        } else {
            wishlist.push(id);
        }

        saveWishlist(wishlist);
    });

    const clearWishBtn = document.getElementById("clearWishlistBtn");
    if (clearWishBtn) {
        clearWishBtn.addEventListener("click", () => {
            saveWishlist([]);
        });
    }
}

function renderWishlistPage() {
    const grid = document.getElementById("wishlistGrid");
    const clearBtn = document.getElementById("clearWishlistBtn");
    if (!grid) return;

    const wishlist = getWishlist();

    if (wishlist.length === 0) {
        if (clearBtn) clearBtn.style.display = "none";
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; background: var(--white); border-radius: 16px; padding: 60px 20px; text-align: center; border: 1px solid var(--border-light);">
                <i class="fa-regular fa-heart" style="font-size: 42px; color: var(--text-subtle); margin-bottom: 14px;"></i>
                <h3 style="font-size: 1.2rem; color: var(--text-dark); margin-bottom: 6px;">Your wishlist is empty</h3>
                <p style="font-size: 14px; color: var(--text-muted); margin-bottom: 20px;">Save your favorite farm fresh egg packs here for quick ordering later.</p>
                <a href="shop.html" class="forest-pill-btn">Browse Shop</a>
            </div>
        `;
        return;
    }

    if (clearBtn) clearBtn.style.display = "inline-block";

    let html = "";
    wishlist.forEach(id => {
        const product = PRODUCTS_CATALOG[id];
        if (!product) return;

        html += `
            <div class="shop-card" data-id="${product.id}" data-name="${product.name}" data-price="${product.price}">
                <div class="shop-card-img">
                    <button type="button" class="wishlist-btn active" aria-label="Remove from Wishlist" title="Remove from Wishlist">
                        <i class="fa-solid fa-heart" style="color: #e74c3c;"></i>
                    </button>
                    <img src="${product.image}" alt="${product.name}">
                </div>
                <div class="shop-card-body">
                    <h3 class="shop-card-title">${product.name}</h3>
                    <span class="shop-card-price">Rs. ${product.price.toLocaleString()}</span>
                    <button type="button" class="shop-add-btn">Add to Cart</button>
                </div>
            </div>
        `;
    });

    grid.innerHTML = html;
}

// ------------------------------------------
// 5. COUPON VALIDATION SYSTEM (Extensible)
// ------------------------------------------
function initCouponSystem() {
    // Valid coupons database (You can easily add more in the future)
    const validCoupons = {
        "FRESH10": 0.10, // 10% discount
        "EGG50": 0.05    // 5% discount
    };

    const applyBtn = document.getElementById("applyCouponBtn");
    const couponInput = document.getElementById("cartCouponInput");
    const clearCouponBtn = document.getElementById("clearCouponBtn");

    if (applyBtn && couponInput) {
        applyBtn.addEventListener("click", () => {
            const code = couponInput.value.trim().toUpperCase();
            if (validCoupons[code] !== undefined) {
                localStorage.setItem("appliedDiscount", validCoupons[code]);
                alert(`Coupon "${code}" applied successfully!`);
                renderCartPage();
            } else {
                alert("Invalid coupon code. Please try again.");
            }
        });
    }

    if (clearCouponBtn && couponInput) {
        clearCouponBtn.addEventListener("click", () => {
            localStorage.removeItem("appliedDiscount");
            couponInput.value = "";
            alert("Coupon removed.");
            renderCartPage();
        });
    }
}

// ------------------------------------------
// 6. CHECKOUT SYSTEM & LIVE SUMMARY
// ------------------------------------------
function initCheckoutSystem() {
    const miniItemsContainer = document.getElementById("checkoutMiniItems");
    if (!miniItemsContainer) return;

    const cart = getCart();
    let html = "";
    let subtotal = 0;
    let totalCount = 0;

    cart.forEach(item => {
        const itemSubtotal = item.price * item.quantity;
        subtotal += itemSubtotal;
        totalCount += item.quantity;

        html += `
        <div class="mini-item-row">
            <div class="mini-item-info">
                <h4>${item.name}</h4>
                <span>Rs ${item.price.toLocaleString()} &times; ${item.quantity}</span>
            </div>
            <strong class="mini-item-price">Rs ${itemSubtotal.toLocaleString()}</strong>
        </div>`;
    });

    miniItemsContainer.innerHTML = html;

    const discount = parseFloat(localStorage.getItem("appliedDiscount") || 0);
    const discountAmount = Math.round(subtotal * discount);
    const finalTotal = subtotal - discountAmount;

    const countEl = document.getElementById("checkoutItemsCount");
    const subtotalEl = document.getElementById("checkoutSubtotal");
    const totalEl = document.getElementById("checkoutTotal");

    if (countEl) countEl.textContent = totalCount;
    if (subtotalEl) subtotalEl.textContent = `Rs ${subtotal.toLocaleString()}`;
    if (totalEl) totalEl.textContent = `Rs ${finalTotal.toLocaleString()}`;

    // Geolocation Pin Button
    const useLocationBtn = document.getElementById("useLocationBtn");
    const locationStatus = document.getElementById("locationPinStatus");
    if (useLocationBtn && locationStatus) {
        useLocationBtn.addEventListener("click", () => {
            if (navigator.geolocation) {
                locationStatus.textContent = "Detecting GPS location...";
                navigator.geolocation.getCurrentPosition(
                    (position) => {
                        const lat = position.coords.latitude.toFixed(4);
                        const lng = position.coords.longitude.toFixed(4);
                        locationStatus.textContent = `Pinned successfully! (${lat}, ${lng})`;
                        useLocationBtn.innerHTML = `<i class="fa-solid fa-check"></i> Pinned`;
                        useLocationBtn.style.color = "var(--green-primary)";
                    },
                    () => {
                        locationStatus.textContent = "Permission denied or unavailable.";
                    }
                );
            } else {
                locationStatus.textContent = "Geolocation not supported.";
            }
        });
    }

    // Checkout Form Submission
    const checkoutForm = document.getElementById("checkoutForm");
    if (checkoutForm) {
        checkoutForm.addEventListener("submit", (e) => {
            e.preventDefault();
            alert("Order placed successfully! Thank you for shopping with Fresh Eggs.");
            localStorage.removeItem("freshEggsCart");
            localStorage.removeItem("appliedDiscount");
            window.location.href = "main.html";
        });
    }
}

// ------------------------------------------
// 7. CONTACT FORM HANDLER
// ------------------------------------------
function initContactForm() {
    const contactForm = document.getElementById("contactMsgForm");
    if (contactForm) {
        contactForm.addEventListener("submit", (e) => {
            e.preventDefault();
            alert("Thank you! Your message has been sent successfully.");
            contactForm.reset();
        });
    }
}