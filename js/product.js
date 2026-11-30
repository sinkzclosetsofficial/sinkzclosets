/* =====================================================
   SINKZCLOSETS — PRODUCT DETAILS
   Loads the live catalogue before resolving the product.
===================================================== */

(function () {
    "use strict";

    document.addEventListener("DOMContentLoaded", async function () {

        // -------------------------------------------------
        // 1. GET PAGE ELEMENTS
        // -------------------------------------------------

        const productImage = document.getElementById("productImage");
        const productName = document.getElementById("productName");
        const productCategory = document.getElementById("productCategory");
        const productPrice = document.getElementById("productPrice");
        const productDescription = document.getElementById("productDescription");
        const productQuantity = document.getElementById("productQuantity");
        const addButton = document.getElementById("addProductToCart");
        const productNotFound = document.getElementById("productNotFound");
        const productDetails = document.getElementById("productDetails");
        const imageThumbnails = document.getElementById("productImageThumbnails");
        const sizePicker = document.getElementById("productSizeOptions");
        const sizeSection = document.getElementById("productSizeSection");

        // -------------------------------------------------
        // 2. GET PRODUCT ID FROM URL
        // -------------------------------------------------

        const parameters = new URLSearchParams(window.location.search);
        const productId = parameters.get("id");

        function showNotFound() {
            if (productDetails) productDetails.hidden = true;
            if (productNotFound) productNotFound.hidden = false;
        }

        if (!productId || !window.SinkzStore) {
            showNotFound();
            return;
        }

        // -------------------------------------------------
        // 3. WAIT FOR THE LIVE CATALOGUE
        // -------------------------------------------------
        // The central store starts its Supabase request during
        // DOMContentLoaded. Awaiting this call prevents a race
        // where the product page checks an empty cache too early.

        try {
            if (typeof window.SinkzStore.refreshProductsFromSupabase === "function") {
                await window.SinkzStore.refreshProductsFromSupabase();
            }
        } catch (error) {
            console.warn(
                "SINKZCLOSETS: Could not refresh the live catalogue; checking cached products.",
                error
            );
        }

        const product = window.SinkzStore.getProduct(productId);

        if (!product) {
            showNotFound();
            return;
        }

        // -------------------------------------------------
        // 4. DISPLAY PRODUCT INFORMATION
        // -------------------------------------------------

        if (productDetails) productDetails.hidden = false;
        if (productNotFound) productNotFound.hidden = true;

        if (productName) productName.textContent = product.name || "";
        if (productCategory) productCategory.textContent = product.category || "";
        if (productPrice) {
            productPrice.textContent = window.SinkzStore.formatPrice(product.price);
        }
        if (productDescription) productDescription.textContent = product.description || "";

        const variants = window.SinkzStore.getProductVariants(product);
        const sizes = window.SinkzStore.getProductSizes(product);
        const galleryImages = window.SinkzStore.getProductImages(product);
        const firstImageVariant = variants.find(function (variant) { return Boolean(variant.image); });
        let selectedColour = firstImageVariant ? firstImageVariant.colour : "";
        let selectedSize = "";
        let productImageURL = product.image || galleryImages[0] || "";
        const colourPicker = document.getElementById("productColourOptions");
        const colourSection = document.getElementById("productColourSection");

        function showProductImage(url, colour) {
            if (!productImage) return;
            productImage.replaceChildren();
            if (!url) { productImage.textContent = "Product image coming soon"; return; }
            const image = document.createElement("img");
            image.src = url; image.alt = product.name + (colour ? " — " + colour : "");
            image.loading = "eager";
            image.onerror = function () { image.remove(); productImage.textContent = "Product image unavailable"; };
            productImage.appendChild(image); productImageURL = url;
            if (imageThumbnails) imageThumbnails.querySelectorAll("button").forEach(function (button) {
                button.classList.toggle("active", button.dataset.imageUrl === url);
            });
        }
        if (imageThumbnails) {
            imageThumbnails.replaceChildren();
            galleryImages.forEach(function (url, index) {
                const button = document.createElement("button");
                button.type = "button"; button.className = "product-image-thumbnail"; button.dataset.imageUrl = url;
                button.setAttribute("aria-label", "View product image " + (index + 1));
                const thumb = document.createElement("img"); thumb.src = url; thumb.alt = product.name + " image " + (index + 1); thumb.loading = "lazy";
                button.appendChild(thumb); button.addEventListener("click", function () { showProductImage(url, selectedColour); });
                imageThumbnails.appendChild(button);
            });
        }
        showProductImage(productImageURL, "");
        if (variants.length && colourPicker && colourSection) {
            colourSection.hidden = false; colourPicker.replaceChildren();
            variants.forEach(function (variant) {
                const label = document.createElement("label"); label.className = "product-colour-option";
                const radio = document.createElement("input"); radio.type = "radio"; radio.name = "productColour"; radio.value = variant.colour;
                radio.checked = variant.colour === selectedColour; radio.disabled = !variant.image;
                const preview = document.createElement("img"); preview.src = variant.image || productImageURL; preview.alt = ""; preview.loading = "lazy";
                const text = document.createElement("span"); text.textContent = variant.colour + (variant.image ? "" : " (image unavailable)");
                label.appendChild(radio); label.appendChild(preview); label.appendChild(text); colourPicker.appendChild(label);
                radio.addEventListener("change", function () { if (radio.checked) { selectedColour = variant.colour; if (variant.image) showProductImage(variant.image, selectedColour); } });
            });
        } else if (colourSection) colourSection.hidden = true;
        if (sizes.length && sizePicker && sizeSection) {
            sizeSection.hidden = false; sizePicker.replaceChildren();
            sizes.forEach(function (size) {
                const label = document.createElement("label"); label.className = "product-size-option";
                const radio = document.createElement("input"); radio.type = "radio"; radio.name = "productSize"; radio.value = size;
                const text = document.createElement("span"); text.textContent = size;
                label.appendChild(radio); label.appendChild(text); sizePicker.appendChild(label);
                radio.addEventListener("change", function () { if (radio.checked) selectedSize = size; });
            });
        } else if (sizeSection) sizeSection.hidden = true;

        document.title = (product.name || "Product") + " | Sinkzclosets";

        // -------------------------------------------------
        // 5. ADD SELECTED QUANTITY TO CART
        // -------------------------------------------------
        // Use the central store so stock, currency, quantity,
        // repricing and cart validation remain consistent.

        if (addButton) {
            addButton.addEventListener("click", function () {
                const quantity = Number(productQuantity ? productQuantity.value : 1);

                if (!Number.isInteger(quantity) || quantity < 1) {
                    alert("Please enter a valid quantity.");
                    if (productQuantity) productQuantity.value = 1;
                    return;
                }

                if (variants.length && !selectedColour) {
                    alert("Please select a colour before adding this product to your cart.");
                    return;
                }

                if (sizes.length && !selectedSize) {
                    alert("Please select a size before adding this product to your cart.");
                    return;
                }
                const added = window.SinkzStore.addToCart(product.id, quantity, selectedColour, selectedSize);

                if (added) {
                    alert(
                        quantity + " × " + product.name +
                        (selectedColour ? " (" + selectedColour + ")" : "") +
                        (selectedSize ? " — Size " + selectedSize : "") +
                        " added to your cart."
                    );
                }
            });
        }

        console.info("SINKZCLOSETS: Product details loaded:", product.id);
    });

})();
