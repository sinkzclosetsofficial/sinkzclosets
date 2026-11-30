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
        const imageThumbnails = document.getElementById("productImageThumbnails");
        const productName = document.getElementById("productName");
        const productCategory = document.getElementById("productCategory");
        const productPrice = document.getElementById("productPrice");
        const productDescription = document.getElementById("productDescription");
        const variantFields = document.getElementById("productVariantFields");
        const sizeField = document.getElementById("productSizeField");
        const sizeSelect = document.getElementById("productSize");
        const colourField = document.getElementById("productColourField");
        const colourSelect = document.getElementById("productColour");
        const productQuantity = document.getElementById("productQuantity");
        const addButton = document.getElementById("addProductToCart");
        const productNotFound = document.getElementById("productNotFound");
        const productDetails = document.getElementById("productDetails");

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

        const galleryImages = [];
        const sourceImages = Array.isArray(product.images) ? product.images : [];
        [product.image].concat(sourceImages).forEach(function (url) {
            if (typeof url === "string" && url.trim() && !galleryImages.includes(url.trim())) {
                galleryImages.push(url.trim());
            }
        });
        let selectedImageUrl = galleryImages[0] || "";
        let selectedImageIndex = 0;
        let selectedImageLabel = null;

        if (imageThumbnails && imageThumbnails.parentElement) {
            selectedImageLabel = document.createElement("p");
            selectedImageLabel.className = "selected-image-label";
            selectedImageLabel.setAttribute("aria-live", "polite");
            imageThumbnails.parentElement.insertBefore(selectedImageLabel, imageThumbnails);
        }

        function showProductImage(url, index) {
            if (!productImage) return;
            selectedImageUrl = url || "";
            selectedImageIndex = Number.isInteger(index) ? index : 0;
            productImage.replaceChildren();
            if (!url) {
                productImage.textContent = "Product image coming soon";
                if (selectedImageLabel) selectedImageLabel.textContent = "No product photo selected";
                return;
            }
            const image = document.createElement("img");
            image.src = url;
            image.alt = (product.name || "Product") + " — selected image " + (selectedImageIndex + 1);
            image.loading = selectedImageIndex === 0 ? "eager" : "lazy";
            image.onerror = function () {
                image.remove();
                productImage.textContent = "Product image unavailable";
            };
            productImage.appendChild(image);
            if (imageThumbnails) {
                imageThumbnails.querySelectorAll("button").forEach(function (button) {
                    const active = button.dataset.imageUrl === selectedImageUrl;
                    button.classList.toggle("active", active);
                    button.setAttribute("aria-pressed", String(active));
                });
            }
            if (selectedImageLabel) {
                selectedImageLabel.textContent = "Selected photo " +
                    (selectedImageIndex + 1) + " of " + galleryImages.length;
            }
        }

        if (imageThumbnails) {
            imageThumbnails.replaceChildren();
            galleryImages.forEach(function (url, index) {
                const button = document.createElement("button");
                button.type = "button";
                button.className = "product-image-thumbnail";
                button.dataset.imageUrl = url;
                button.setAttribute("aria-label", "Select product photo " + (index + 1));
                button.setAttribute("aria-pressed", "false");
                const thumbnail = document.createElement("img");
                thumbnail.src = url;
                thumbnail.alt = "";
                thumbnail.loading = "lazy";
                button.appendChild(thumbnail);
                button.addEventListener("click", function () {
                    showProductImage(url, index);
                });
                imageThumbnails.appendChild(button);
            });
            imageThumbnails.hidden = galleryImages.length < 2;
        }

        showProductImage(galleryImages[0] || "", 0);

        document.title = (product.name || "Product") + " | Sinkzclosets";

        // -------------------------------------------------
        // 5. RENDER ADMIN-DEFINED SIZE AND COLOUR OPTIONS
        // -------------------------------------------------

        function parseOptions(value) {
            return String(value || "").split(/[\n,]+/)
                .map(function (option) { return option.trim(); })
                .filter(Boolean);
        }

        function fillOptions(select, options, placeholder) {
            if (!select) return;
            select.replaceChildren();
            const first = document.createElement("option");
            first.value = "";
            first.textContent = placeholder;
            select.appendChild(first);
            options.forEach(function (option) {
                const choice = document.createElement("option");
                choice.value = option;
                choice.textContent = option;
                select.appendChild(choice);
            });
        }

        const sizes = parseOptions(product.sizes);
        const colours = parseOptions(product.colours);

        if (sizes.length || colours.length) {
            if (variantFields) variantFields.hidden = false;
            if (sizes.length) {
                if (sizeField) sizeField.hidden = false;
                fillOptions(sizeSelect, sizes, "Select a size");
            }
            if (colours.length) {
                if (colourField) colourField.hidden = false;
                fillOptions(colourSelect, colours, "Select a colour");
            }
        }

        // -------------------------------------------------
        // 6. ADD SELECTED QUANTITY TO CART
        // -------------------------------------------------
        // Use the central store so stock, currency, quantity,
        // repricing and cart validation remain consistent.

        let selectionFeedback = document.getElementById("selectionFeedback");
        if (!selectionFeedback && addButton && addButton.parentElement) {
            selectionFeedback = document.createElement("div");
            selectionFeedback.id = "selectionFeedback";
            selectionFeedback.className = "content-card";
            selectionFeedback.setAttribute("role", "status");
            selectionFeedback.setAttribute("aria-live", "polite");
            selectionFeedback.hidden = true;
            addButton.parentElement.appendChild(selectionFeedback);
        }

        if (addButton) {
            addButton.addEventListener("click", function () {
                const quantity = Number(productQuantity ? productQuantity.value : 1);

                if (!Number.isInteger(quantity) || quantity < 1) {
                    alert("Please enter a valid quantity.");
                    if (productQuantity) productQuantity.value = 1;
                    return;
                }

                const selectedOptions = {
                    size: sizeSelect && sizeField && !sizeField.hidden ? sizeSelect.value : "",
                    colour: colourSelect && colourField && !colourField.hidden ? colourSelect.value : "",
                    image: selectedImageUrl
                };

                if (sizes.length && !selectedOptions.size) {
                    alert("Please choose a size before adding this product.");
                    sizeSelect.focus();
                    return;
                }
                if (colours.length && !selectedOptions.colour) {
                    alert("Please choose a colour before adding this product.");
                    colourSelect.focus();
                    return;
                }

                const added = window.SinkzStore.addToCart(product.id, quantity, selectedOptions);

                if (added) {
                    if (selectionFeedback) {
                        selectionFeedback.hidden = false;
                        selectionFeedback.replaceChildren();

                        const confirmation = document.createElement("p");
                        confirmation.textContent =
                            quantity + " × " + product.name +
                            " added to your selection.";
                        selectionFeedback.appendChild(confirmation);

                        const actions = document.createElement("div");
                        actions.className = "product-actions";

                        const continueButton = document.createElement("a");
                        continueButton.className = "small-btn";
                        continueButton.href = "shop.html";
                        continueButton.textContent = "Continue shopping";

                        const selectionLink = document.createElement("a");
                        selectionLink.className = "btn";
                        selectionLink.href = "cart.html";
                        selectionLink.textContent = "View my selection";

                        actions.appendChild(continueButton);
                        actions.appendChild(selectionLink);
                        selectionFeedback.appendChild(actions);
                    }

                    addButton.textContent = "Added to Selection ✓";
                }
            });
        }

        console.info("SINKZCLOSETS: Product details loaded:", product.id);
    });

})();
