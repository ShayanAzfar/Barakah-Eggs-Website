// ==========================================
// FRESH EGGS E-COMMERCE JAVASCRIPT
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {
    initCitySelector();
    initCartSystem();
    await initDynamicStoreProducts();
    initShopFiltersAndSort();
    initWishlistSystem();
    initCouponSystem();
    initCheckoutSystem();
    initContactForm();
    initProductDetailPage();
    loadCustomerAccountOrders();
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

    document.addEventListener("click", (e) => {
        const addBtn = e.target.closest(".add-to-cart-btn, .shop-add-btn");
        if (!addBtn) return;
        if (addBtn.tagName === "A") return;

        const card = addBtn.closest(".product-card, .shop-card");
        if (!card) return;

        const id = card.dataset.id;
        const name = card.dataset.name || card.querySelector(".product-title, .shop-card-title")?.textContent.trim() || "Barakah Eggs";
        const priceText = card.dataset.price || card.querySelector(".product-price, .shop-card-price")?.textContent.replace(/[^0-9]/g, "") || "467";
        const price = parseInt(priceText, 10);
        const image = card.querySelector("img")?.src || "imgs/barakah eggs.png";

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
    const proceedBtn = document.querySelector(".order-summary-card .forest-pill-btn");

    if (cart.length === 0) {
        container.innerHTML = `<div style="padding: 40px; text-align: center; color: var(--text-muted); grid-column: span 4;">Your cart is empty. <a href="shop.html" style="color: var(--green-primary); font-weight: 600;">Go shopping</a></div>`;
        updateCartSummary(0, 0, 0);

        if (proceedBtn) {
            proceedBtn.style.opacity = "0.4";
            proceedBtn.style.pointerEvents = "none";
            proceedBtn.setAttribute("aria-disabled", "true");
            proceedBtn.onclick = (e) => e.preventDefault();
        }
        return;
    }

    if (proceedBtn) {
        proceedBtn.style.opacity = "1";
        proceedBtn.style.pointerEvents = "auto";
        proceedBtn.removeAttribute("aria-disabled");
        proceedBtn.onclick = null;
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

        const sortVal = sortSelect ? sortSelect.value : "popular";
        cards.sort((a, b) => {
            const priceA = parseInt(a.dataset.price || 0, 10);
            const priceB = parseInt(b.dataset.price || 0, 10);
            const nameA = a.dataset.name || "";
            const nameB = b.dataset.name || "";

            if (sortVal === "price-asc") return priceA - priceB;
            if (sortVal === "price-desc") return priceB - priceA;
            if (sortVal === "name-asc") return nameA.localeCompare(nameB);
            if (sortVal === "name-desc") return nameB.localeCompare(nameA);
            return 0;
        });

        cards.forEach(card => grid.appendChild(card));

        if (resultsCount) {
            resultsCount.textContent = `Showing 1-${visibleCount} of ${visibleCount} results`;
        }
    }
}

// ------------------------------------------
// 4. WISHLIST, CATALOG & PRODUCT PAGE SYSTEM
// ------------------------------------------
function getWishlist() {
    try {
        return JSON.parse(localStorage.getItem("freshEggsWishlist")) || [];
    } catch (e) {
        return [];
    }
}

function saveWishlist(wishlist) {
    localStorage.setItem("freshEggsWishlist", JSON.stringify(wishlist));
    updateWishlistBadge();
    if (document.getElementById("wishlistGrid")) {
        renderWishlistPage();
    }
}

function updateWishlistBadge() {
    const wishlist = getWishlist();
    document.querySelectorAll("#wishlistCount").forEach(badge => {
        badge.textContent = wishlist.length;
    });
}

function initWishlistSystem() {
    updateWishlistBadge();

    const wishlist = getWishlist();
    document.querySelectorAll(".shop-card, .product-card").forEach(card => {
        const id = card.dataset.id;
        const wishBtn = card.querySelector(".wishlist-btn");
        if (wishBtn && wishlist.includes(id)) {
            wishBtn.classList.add("active");
            const icon = wishBtn.querySelector("i");
            if (icon) icon.className = "fa-solid fa-heart";
        }
    });

    document.addEventListener("click", (e) => {
        const wishBtn = e.target.closest(".wishlist-btn");
        if (!wishBtn) return;

        e.preventDefault();
        e.stopPropagation();

        const card = wishBtn.closest(".shop-card, .product-card");
        if (!card) return;

        const id = card.dataset.id;
        if (!id) return;

        let currentWishlist = getWishlist();
        if (currentWishlist.includes(id)) {
            currentWishlist = currentWishlist.filter(item => item !== id);
            wishBtn.classList.remove("active");
            const icon = wishBtn.querySelector("i");
            if (icon) icon.className = "fa-regular fa-heart";
        } else {
            currentWishlist.push(id);
            wishBtn.classList.add("active");
            const icon = wishBtn.querySelector("i");
            if (icon) icon.className = "fa-solid fa-heart";
        }

        saveWishlist(currentWishlist);
    });

    if (document.getElementById("wishlistGrid")) {
        renderWishlistPage();

        const clearWishlistBtn = document.getElementById("clearWishlistBtn");
        if (clearWishlistBtn) {
            clearWishlistBtn.addEventListener("click", () => {
                saveWishlist([]);
                renderWishlistPage();
            });
        }
    }
}

function renderWishlistPage() {
    const grid = document.getElementById("wishlistGrid");
    const clearBtn = document.getElementById("clearWishlistBtn");
    if (!grid) return;

    const wishlist = getWishlist();

    if (wishlist.length === 0) {
        grid.innerHTML = `<div style="padding: 40px; text-align: center; color: var(--text-muted); grid-column: 1 / -1;">Your wishlist is empty. <a href="shop.html" style="color: var(--green-primary); font-weight: 600;">Go shopping</a></div>`;
        if (clearBtn) clearBtn.style.display = "none";
        return;
    }

    if (clearBtn) clearBtn.style.display = "block";

    let html = "";
    wishlist.forEach(id => {
        const product = PRODUCTS_CATALOG[id];
        if (!product) return;
        const basePrice = product.options[0].price;

        html += `
        <div class="shop-card" data-id="${product.id}" data-price="${basePrice}">
            <button type="button" class="wishlist-btn active" aria-label="Remove from wishlist">
                <i class="fa-solid fa-heart"></i>
            </button>
            <a href="product.html?id=${product.id}" class="shop-card-img" style="text-decoration: none; display: block;">
                <img src="${product.image}" alt="${product.name}">
            </a>
            <div class="shop-card-content">
                <span class="shop-card-category">${product.category}</span>
                <h3 class="shop-card-title"><a href="product.html?id=${product.id}" style="text-decoration: none; color: inherit;">${product.name}</a></h3>
                <div class="shop-card-price">From Rs. ${basePrice.toLocaleString()}</div>
                <div class="shop-card-actions">
                    <a href="product.html?id=${product.id}" class="shop-add-btn" style="text-align: center; text-decoration: none;">View Options</a>
                </div>
            </div>
        </div>`;
    });

    grid.innerHTML = html;
}

let PRODUCTS_CATALOG = {};

async function initDynamicStoreProducts() {
    try {
        const res = await fetch('/api/products');
        const products = await res.json();

        PRODUCTS_CATALOG = {};
        products.forEach(p => {
            PRODUCTS_CATALOG[p._id] = {
                id: p._id,
                name: p.name,
                description: p.description,
                image: p.image,
                category: p.category,
                price: p.price,
                options: (p.options && p.options.length > 0) ? p.options : [
                    { size: "1 x 12", fullLabel: "1 x 12 Pack", price: p.price, image: p.image }
                ]
            };
        });

        const grids = [
            document.getElementById("bestSellerGrid"),
            document.getElementById("shopProductsGrid")
        ].filter(Boolean);

        grids.forEach(grid => {
            if (products.length === 0) {
                grid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; padding: 40px;">No products available right now.</p>`;
                return;
            }
            grid.innerHTML = products.map(prod => `
                <div class="shop-card" data-id="${prod._id}" data-name="${prod.name}" data-category="${prod.category}" data-price="${prod.price}" data-pack="12">
                    <button type="button" class="wishlist-btn" aria-label="Add to wishlist"><i class="fa-regular fa-heart"></i></button>
                    <a href="product.html?id=${prod._id}" class="shop-card-img" style="text-decoration: none; display: block;">
                        <img src="${prod.image}" alt="${prod.name}">
                    </a>
                    <div class="shop-card-content">
                        <span class="shop-card-category">${prod.category}</span>
                        <h3 class="shop-card-title"><a href="product.html?id=${prod._id}" style="text-decoration: none; color: inherit;">${prod.name}</a></h3>
                        <div class="shop-card-price">From Rs. ${prod.price.toLocaleString()}</div>
                        <div class="shop-card-actions">
                            <a href="product.html?id=${prod._id}" class="shop-add-btn" style="text-align: center; text-decoration: none; display: block;">View Options</a>
                        </div>
                    </div>
                </div>
            `).join('');
        });

        const resultsCount = document.getElementById("resultsCount");
        if (resultsCount) {
            resultsCount.textContent = `Showing 1-${products.length} of ${products.length} results`;
        }
    } catch (err) {
        console.error("Failed to fetch dynamic products:", err);
    }
}

function initProductDetailPage() {
    const container = document.getElementById("productDetailContainer");
    if (!container) return;

    const allIds = Object.keys(PRODUCTS_CATALOG);
    if (allIds.length === 0) return;

    const urlParams = new URLSearchParams(window.location.search);
    const productId = urlParams.get("id") || allIds[0];
    const product = PRODUCTS_CATALOG[productId] || PRODUCTS_CATALOG[allIds[0]];

    let selectedIndex = 0;
    let quantity = 1;

    const wishlist = getWishlist();
    const isWishlisted = wishlist.includes(product.id);

    const sizeCardsHtml = product.options.map((opt, idx) => `
        <div class="pd-size-card ${idx === 0 ? "selected" : ""}" data-index="${idx}">
            <span class="pd-size-check"><i class="fa-solid fa-check"></i></span>
            <img src="${opt.image}" alt="${opt.size}">
            <span class="pd-size-label">${opt.size}</span>
            <span class="pd-size-price" style="font-size: 11px; color: var(--green-primary); font-weight: 600; margin-top: 2px;">Rs. ${opt.price.toLocaleString()}</span>
        </div>
    `).join("");

    container.innerHTML = `
        <div class="pd-image-box">
            <button type="button" class="pd-wishlist-btn ${isWishlisted ? "active" : ""}" id="pdWishlistBtn" aria-label="Add to Wishlist">
                <i class="${isWishlisted ? "fa-solid" : "fa-regular"} fa-heart"></i>
            </button>
            <img id="pdMainImage" src="${product.options[0].image}" alt="${product.name}">
        </div>

        <div class="pd-info-col">
            <nav class="pd-breadcrumb">
                <a href="main.html">Home</a> <span>/</span>
                <a href="shop.html">Eggs</a> <span>/</span>
                <span style="text-transform: capitalize;">${product.category}</span>
            </nav>

            <div class="pd-title-row">
                <h1 id="pdProductTitle">${product.name} (${product.options[0].size})</h1>
                <span class="pd-stock-badge"><i class="fa-solid fa-circle-check"></i> In Stock</span>
            </div>

            <div class="pd-price" id="pdUnitPrice">Rs. ${product.options[0].price.toLocaleString()}</div>

            <div class="pd-size-cards" id="pdSizeCards">
                ${sizeCardsHtml}
            </div>

            <div class="pd-description-box">
                <div class="pd-desc-header" id="pdDescToggle">
                    <span>Product Description</span>
                    <i class="fa-solid fa-chevron-up" id="pdDescArrow"></i>
                </div>
                <div class="pd-desc-body" id="pdDescBody">
                    <p style="margin-bottom: 6px;"><strong>Name:</strong> <span id="pdDescName">${product.name} (${product.options[0].size})</span></p>
                    <p>${product.description}</p>
                </div>
            </div>

            <div class="pd-purchase-bar">
                <div class="pd-qty-group">
                    <div class="qty-pill-control">
                        <button type="button" class="qty-btn" id="pdMinusBtn" aria-label="Decrease quantity">&minus;</button>
                        <span class="qty-value" id="pdQtyValue">1</span>
                        <button type="button" class="qty-btn" id="pdPlusBtn" aria-label="Increase quantity">+</button>
                    </div>
                    <div class="pd-live-total">
                        Total: <strong id="pdTotalPrice">Rs. ${product.options[0].price.toLocaleString()}</strong>
                    </div>
                </div>

                <button type="button" id="addToCartDynamicBtn" class="pd-add-cart-btn">
                    <i class="fa-solid fa-cart-shopping"></i> Add to Cart
                </button>
            </div>
        </div>
    `;

    function updateDisplay() {
        const opt = product.options[selectedIndex];
        const total = opt.price * quantity;

        document.getElementById("pdProductTitle").textContent = `${product.name} (${opt.size})`;
        document.getElementById("pdDescName").textContent = `${product.name} (${opt.size})`;
        document.getElementById("pdUnitPrice").textContent = `Rs. ${opt.price.toLocaleString()}`;
        document.getElementById("pdMainImage").src = opt.image;
        document.getElementById("pdQtyValue").textContent = quantity;
        document.getElementById("pdTotalPrice").textContent = `Rs. ${total.toLocaleString()}`;
    }

    const sizeCards = container.querySelectorAll(".pd-size-card");
    sizeCards.forEach(card => {
        card.addEventListener("click", () => {
            sizeCards.forEach(c => c.classList.remove("selected"));
            card.classList.add("selected");
            selectedIndex = parseInt(card.dataset.index, 10);
            updateDisplay();
        });
    });

    document.getElementById("pdMinusBtn").addEventListener("click", () => {
        if (quantity > 1) {
            quantity -= 1;
            updateDisplay();
        }
    });

    document.getElementById("pdPlusBtn").addEventListener("click", () => {
        quantity += 1;
        updateDisplay();
    });

    const descToggle = document.getElementById("pdDescToggle");
    const descBody = document.getElementById("pdDescBody");
    const descArrow = document.getElementById("pdDescArrow");
    descToggle.addEventListener("click", () => {
        descBody.classList.toggle("hidden");
        descArrow.classList.toggle("fa-chevron-up");
        descArrow.classList.toggle("fa-chevron-down");
    });

    const pdWishBtn = document.getElementById("pdWishlistBtn");
    pdWishBtn.addEventListener("click", () => {
        let currentWishlist = getWishlist();
        if (currentWishlist.includes(product.id)) {
            currentWishlist = currentWishlist.filter(id => id !== product.id);
            pdWishBtn.classList.remove("active");
            pdWishBtn.querySelector("i").className = "fa-regular fa-heart";
        } else {
            currentWishlist.push(product.id);
            pdWishBtn.classList.add("active");
            pdWishBtn.querySelector("i").className = "fa-solid fa-heart";
        }
        saveWishlist(currentWishlist);
    });

    const addBtn = document.getElementById("addToCartDynamicBtn");
    addBtn.addEventListener("click", () => {
        const selectedOption = product.options[selectedIndex];
        const cartItemId = `${product.id}-${selectedOption.size.toLowerCase().replace(/[^a-z0-9]/g, "-")}`;

        let cart = getCart();
        const existing = cart.find(i => i.id === cartItemId);
        if (existing) {
            existing.quantity += quantity;
        } else {
            cart.push({
                id: cartItemId,
                name: `${product.name} | ${selectedOption.fullLabel}`,
                price: selectedOption.price,
                quantity: quantity,
                image: selectedOption.image
            });
        }

        saveCart(cart);

        addBtn.innerHTML = `<i class="fa-solid fa-check"></i> Added (${quantity}) to Cart!`;
        addBtn.style.backgroundColor = "var(--green-dark)";
        setTimeout(() => {
            addBtn.innerHTML = `<i class="fa-solid fa-cart-shopping"></i> Add to Cart`;
            addBtn.style.backgroundColor = "";
        }, 1500);
    });
}

// ------------------------------------------
// 5. COUPON VALIDATION SYSTEM
// ------------------------------------------
function initCouponSystem() {
    const validCoupons = {
        // Add your future coupons here later, e.g., "SAVE10": 0.10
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

    // Check logged user state
    const loggedUser = JSON.parse(localStorage.getItem("loggedUser"));
    const confirmBtn = document.getElementById("confirmOrderBtn");
    const authNotice = document.getElementById("checkoutAuthNotice");
    const authPromptText = document.getElementById("authPromptText");
    const authActionBtn = document.getElementById("authActionBtn");
    const prevAddrSelect = document.getElementById("previousAddressSelect");

    if (loggedUser) {
        if (authNotice) authNotice.textContent = `Signed in as ${loggedUser.email}. Your address will be saved automatically.`;
        if (document.getElementById("custName")) document.getElementById("custName").value = loggedUser.name || "";
        if (document.getElementById("custEmail")) document.getElementById("custEmail").value = loggedUser.email || "";
        if (authPromptText) authPromptText.textContent = `Your saved delivery addresses for ${loggedUser.email}:`;
        if (authActionBtn) authActionBtn.style.display = "none";

        const storageKey = `savedAddresses_${loggedUser.email.toLowerCase()}`;
        let savedAddrs = [];
        try {
            savedAddrs = JSON.parse(localStorage.getItem(storageKey)) || [];
        } catch {
            savedAddrs = [];
        }

        if (savedAddrs.length > 0 && prevAddrSelect) {
            prevAddrSelect.style.display = "inline-block";
            prevAddrSelect.innerHTML = '<option value="">-- Choose previous address --</option>';
            savedAddrs.forEach((addr, idx) => {
                const opt = document.createElement("option");
                opt.value = idx;
                opt.textContent = `[${addr.label}] ${addr.full} (${addr.city})`;
                prevAddrSelect.appendChild(opt);
            });

            prevAddrSelect.addEventListener("change", () => {
                const idx = prevAddrSelect.value;
                if (idx !== "") {
                    const chosen = savedAddrs[idx];
                    document.getElementById("custAddress").value = chosen.full || "";
                    if (chosen.area) document.getElementById("custArea").value = chosen.area;
                    if (chosen.label) document.getElementById("addressLabel").value = chosen.label;
                    if (chosen.city) document.getElementById("custCity").value = chosen.city;
                }
            });
        }
    } else {
        if (confirmBtn) {
            confirmBtn.addEventListener("click", (e) => {
                if (!JSON.parse(localStorage.getItem("loggedUser"))) {
                    e.preventDefault();
                    alert("Please sign in or sign up to your account before confirming your order.");
                    if (typeof openAuthModal === "function") {
                        openAuthModal('login');
                    } else {
                        const userIconBtn = document.querySelector("#userIconBtn, .fa-user");
                        if (userIconBtn) userIconBtn.click();
                    }
                }
            });
        }

        if (authActionBtn) {
            authActionBtn.addEventListener("click", (e) => {
                e.preventDefault();
                if (typeof openAuthModal === "function") {
                    openAuthModal('login');
                }
            });
        }
    }

    const useLocationBtn = document.getElementById("useLocationBtn");
    const locationStatus = document.getElementById("locationPinStatus");
    const custLocationInput = document.getElementById("custLocation");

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

                        if (custLocationInput) {
                            custLocationInput.value = `${lat}, ${lng}`;
                        }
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

    const validCoupons = {
        // Add your future coupons here later
    };

    const checkoutCouponInput = document.getElementById("checkoutCoupon");
    const applyCheckoutCouponBtn = document.getElementById("applyCheckoutCouponBtn");
    const checkoutClearCoupon = document.getElementById("checkoutClearCoupon");

    const savedDiscount = parseFloat(localStorage.getItem("appliedDiscount") || 0);
    if (savedDiscount > 0 && checkoutCouponInput) {
        for (const [code, val] of Object.entries(validCoupons)) {
            if (val === savedDiscount) {
                checkoutCouponInput.value = code;
                break;
            }
        }
    }

    if (applyCheckoutCouponBtn && checkoutCouponInput) {
        applyCheckoutCouponBtn.addEventListener("click", () => {
            const code = checkoutCouponInput.value.trim().toUpperCase();
            if (validCoupons[code] !== undefined) {
                localStorage.setItem("appliedDiscount", validCoupons[code]);
                alert(`Coupon "${code}" applied successfully!`);
                initCheckoutSystem();
            } else {
                alert("Invalid coupon code. Please try again.");
                localStorage.removeItem("appliedDiscount");
                checkoutCouponInput.value = "";
                initCheckoutSystem();
            }
        });
    }

    if (checkoutClearCoupon && checkoutCouponInput) {
        checkoutClearCoupon.addEventListener("click", () => {
            localStorage.removeItem("appliedDiscount");
            checkoutCouponInput.value = "";
            alert("Coupon removed.");
            initCheckoutSystem();
        });
    }

    const checkoutForm = document.getElementById("checkoutForm");
    if (checkoutForm) {
        checkoutForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const typedCoupon = checkoutCouponInput ? checkoutCouponInput.value.trim().toUpperCase() : "";
            if (typedCoupon !== "") {
                if (validCoupons[typedCoupon] !== undefined) {
                    localStorage.setItem("appliedDiscount", validCoupons[typedCoupon]);
                } else {
                    alert(`Invalid coupon code "${typedCoupon}". It has been automatically cleared.`);
                    localStorage.removeItem("appliedDiscount");
                    checkoutCouponInput.value = "";
                    initCheckoutSystem();
                    return;
                }
            } else {
                localStorage.removeItem("appliedDiscount");
            }

            const currentUser = JSON.parse(localStorage.getItem("loggedUser"));
            if (!currentUser) {
                alert("Please sign in or sign up to confirm your order.");
                if (typeof openAuthModal === "function") openAuthModal('login');
                return;
            }

            const formData = new FormData(checkoutForm);
            const customerData = Object.fromEntries(formData.entries());
            const discount = parseFloat(localStorage.getItem("appliedDiscount") || 0);

            const currentSubtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
            const shippingFee = currentSubtotal > 1000 ? 0 : 150;
            const taxAmount = 0;
            const discountAmount = Math.round(currentSubtotal * discount);
            const currentFinalTotal = currentSubtotal + shippingFee + taxAmount - discountAmount;

            const orderPayload = {
                name: customerData.name || currentUser.name,
                email: customerData.email || currentUser.email,
                phone: customerData.phone || "",
                city: customerData.city || "Karachi",
                area: customerData.area || "",
                address: customerData.address || "",
                addressLabel: customerData.addressLabel || "Home",
                paymentMethod: customerData.paymentMethod || "cod",
                coupon: typedCoupon || null,
                items: cart,
                subtotal: currentSubtotal,
                shipping: shippingFee,
                tax: taxAmount,
                discount: discountAmount,
                totalAmount: currentFinalTotal,
                date: new Date().toISOString(),
                status: "Pending"
            };

            const storageKey = `savedAddresses_${currentUser.email.toLowerCase()}`;
            let savedAddrs = [];
            try {
                savedAddrs = JSON.parse(localStorage.getItem(storageKey)) || [];
            } catch {
                savedAddrs = [];
            }

            const newAddressObj = {
                label: customerData.addressLabel || "Home",
                full: customerData.address,
                area: customerData.area,
                city: customerData.city || "Karachi"
            };

            const isDuplicate = savedAddrs.some(a => a.full.toLowerCase() === newAddressObj.full.toLowerCase() && a.label === newAddressObj.label);
            if (!isDuplicate) {
                savedAddrs.unshift(newAddressObj);
                localStorage.setItem(storageKey, JSON.stringify(savedAddrs));
            }

            try {
                const response = await fetch('/api/orders', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(orderPayload)
                });
                const result = await response.json();
                if (result.success) {
                    // Fetch orders or use the returned order id if the backend provides it.
                    // If the backend returns result.orderId or result.id, use that, otherwise fetch the latest order.
                    let realOrderId = result.orderId || result.id;

                    if (!realOrderId) {
                        const ordersRes = await fetch('/api/orders');
                        const allOrders = await ordersRes.json();
                        if (allOrders.length > 0) {
                            realOrderId = allOrders[0]._id; // Latest order
                        }
                    }

                    const generatedId = realOrderId || "FRESH" + Math.floor(100000 + Math.random() * 900000);

                    // Display Order Success Popup Modal
                    showOrderSuccessPopup(generatedId, "Pending");

                    localStorage.removeItem("freshEggsCart");
                    localStorage.removeItem("appliedDiscount");
                } else {
                    alert("Error placing order.");
                }
            } catch (err) {
                console.error(err);
                alert("Server connection error.");
            }
        });
    }
}

// ------------------------------------------
// 7. CONTACT FORM HANDLER
// ------------------------------------------
function initContactForm() {
    const contactForm = document.getElementById("contactMsgForm");
    if (contactForm) {
        contactForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const formData = new FormData(contactForm);
            const data = Object.fromEntries(formData.entries());

            try {
                const response = await fetch('/api/contact', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                const result = await response.json();
                if (result.success) {
                    alert("Thank you! Your message has been sent successfully.");
                    contactForm.reset();
                } else {
                    alert("Error sending message.");
                }
            } catch (err) {
                console.error(err);
                alert("Server connection error.");
            }
        });
    }
}

// ------------------------------------------
// 8. CUSTOMER ACCOUNT ORDERS
// ------------------------------------------
async function loadCustomerAccountOrders() {
    const historyContainer = document.getElementById("customerOrderHistory");
    if (!historyContainer) return;

    const loggedUser = JSON.parse(localStorage.getItem("loggedUser"));
    if (!loggedUser) return;

    try {
        const res = await fetch("/api/orders");
        const allOrders = await res.json();
        const userOrders = allOrders.filter(o => (o.email || "").toLowerCase() === loggedUser.email.toLowerCase());

        if (userOrders.length === 0) {
            historyContainer.innerHTML = `<p style="color: var(--text-muted); padding: 20px;">No order history found.</p>`;
            return;
        }

        historyContainer.innerHTML = userOrders.map(o => `
            <div class="account-order-card" style="background: var(--white); border: 1px solid var(--border-light); border-radius: 12px; padding: 16px; margin-bottom: 14px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <strong>Order #${o._id.slice(-6).toUpperCase()}</strong>
                    <span style="font-size: 11.5px; background: var(--green-tint); color: var(--green-primary); padding: 3px 8px; border-radius: 6px; font-weight: 600;">${o.status || "Pending"}</span>
                </div>
                <div style="font-size: 13px; color: var(--text-muted); margin-bottom: 6px;">${new Date(o.date).toLocaleDateString()}</div>
                <div style="font-size: 13.5px; color: var(--text-main);">
                    ${(o.items || []).map(i => `${i.name} (&times;${i.quantity})`).join("<br>")}
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 10px; border-top: 1px solid var(--border-light); padding-top: 8px;">
                    <span style="font-size: 13px; color: var(--text-muted);">Total:</span>
                    <strong style="color: var(--green-primary);">Rs. ${Number(o.totalAmount || 0).toLocaleString()}</strong>
                </div>
            </div>
        `).join("");
    } catch (err) {
        console.error(err);
    }
}

function showOrderSuccessPopup(orderId, status) {
    const existingModal = document.getElementById("orderSuccessModalOverlay");
    if (existingModal) existingModal.remove();

    const shortId = orderId.slice(-6).toUpperCase();

    const overlay = document.createElement("div");
    overlay.id = "orderSuccessModalOverlay";
    overlay.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); z-index: 99999; display: flex; align-items: center; justify-content: center;";

    overlay.innerHTML = `
        <div style="background: white; width: 90%; max-width: 440px; padding: 35px 30px; border-radius: 20px; text-align: center; box-shadow: 0 15px 35px rgba(0,0,0,0.2);">
            <div style="width: 60px; height: 60px; background: var(--green-tint); color: var(--green-primary); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 26px; margin: 0 auto 16px auto;">
                <i class="fa-solid fa-check"></i>
            </div>
            <h2 style="font-size: 1.4rem; color: var(--text-dark); margin-bottom: 8px;">Congratulations!</h2>
            <p style="font-size: 13.5px; color: var(--text-muted); margin-bottom: 20px;">Your order has been placed successfully and is confirmed.</p>

            <div style="background: var(--bg-body); padding: 16px; border-radius: 12px; margin-bottom: 24px; text-align: left; border: 1px solid var(--border-light);">
                <div style="display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 13.5px;">
                    <span style="color: var(--text-muted);">Order ID:</span>
                    <strong style="color: var(--text-dark);">#${shortId}</strong>
                </div>
                <div style="display: flex; justify-content: space-between; font-size: 13.5px;">
                    <span style="color: var(--text-muted);">Status:</span>
                    <strong style="color: var(--green-primary);">${status}</strong>
                </div>
            </div>

            <div style="display: flex; gap: 10px;">
                <a href="track-order.html?id=${shortId}" class="forest-pill-btn" style="flex: 1; text-decoration: none; padding: 12px; text-align: center;">Track Order</a>
                <a href="main.html" class="outline-pill-btn" style="flex: 1; text-decoration: none; padding: 12px; text-align: center; border-color: var(--border-input); color: var(--text-main);">Back to Home</a>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
}