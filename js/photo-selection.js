/* Multi-photo product selection: each checked photo has its own options and quantity. */
(function () {
  "use strict";
  document.addEventListener("DOMContentLoaded", async function () {
    const store = window.SinkzStore;
    if (!store) return;
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) return;
    try { await store.refreshProductsFromSupabase(); } catch (_) {}
    const product = store.getProduct(id);
    if (!product) return;
    const host = document.getElementById("productImageThumbnails");
    if (!host || !host.parentElement) return;
    let photos = Array.isArray(product.images) ? product.images : [];
    if (product.image && !photos.includes(product.image)) photos.unshift(product.image);
    photos = [...new Set(photos.filter(url => typeof url === "string" && /^https?:\/\//i.test(url)))];
    if (photos.length < 2) return;

    const parse = value => String(value || "").replaceAll(String.fromCharCode(13), "").split(",").flatMap(part => part.split(String.fromCharCode(10))).map(v => v.trim()).filter(Boolean).flatMap(value => {
      const match = value.match(new RegExp("^([A-Za-z]*)([0-9]+)-([A-Za-z]*)([0-9]+)$"));
      if (!match || (match[3] && match[1].toLowerCase() !== match[3].toLowerCase())) return [value];
      const start = Number(match[2]), end = Number(match[4]);
      if (end < start || end - start > 30) return [value];
      return Array.from({length:end-start+1},(_,index)=>match[1]+(start+index));
    });
    const sizes = parse(product.sizes);
    const colours = parse(product.colours);
    const panel = document.createElement("section");
    panel.className = "content-card";
    panel.style.marginTop = "18px";
    panel.innerHTML = "<h3>Select several product photos</h3><p>Tick each photo you want. Set its colour, size and quantity separately.</p>";
    const rows = document.createElement("div");
    rows.style.display = "grid";
    rows.style.gap = "12px";
    const entries = [];

    photos.forEach((url, index) => {
      const row = document.createElement("div");
      row.style.cssText = "display:grid;grid-template-columns:24px 76px minmax(0,1fr);gap:10px;align-items:center;padding:10px;border:1px solid var(--border-color,#ddd);border-radius:10px";
      const check = document.createElement("input");
      check.type = "checkbox";
      check.setAttribute("aria-label", "Include photo " + (index + 1));
      const image = document.createElement("img");
      image.src = url;
      image.alt = "Product photo " + (index + 1);
      image.loading = "lazy";
      image.style.cssText = "width:76px;height:76px;object-fit:cover;border-radius:8px";
      const controls = document.createElement("div");
      controls.style.cssText = "display:grid;gap:6px;min-width:0";
      const title = document.createElement("strong");
      title.textContent = "Photo " + (index + 1);
      controls.appendChild(title);
      const size = document.createElement("select");
      const colour = document.createElement("select");
      const quantity = document.createElement("input");
      [[size,sizes,"Select size"],[colour,colours,"Select colour"]].forEach(([select,options,placeholder]) => {
        const first = document.createElement("option");
        first.value = "";
        first.textContent = options.length ? placeholder : "Not applicable";
        select.appendChild(first);
        options.forEach(value => {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = value;
          select.appendChild(option);
        });
        select.hidden = !options.length;
      });
      quantity.type = "number";
      quantity.min = "1";
      quantity.step = "1";
      quantity.value = "1";
      quantity.setAttribute("aria-label", "Quantity for photo " + (index + 1));
      const optionRow = document.createElement("div");
      optionRow.style.cssText = "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px";
      [size,colour,quantity].forEach(el => {
        el.style.cssText = "width:100%;min-width:0;padding:8px;border:1px solid var(--border-color,#ccc);border-radius:6px";
        optionRow.appendChild(el);
      });
      controls.appendChild(optionRow);
      row.append(check,image,controls);
      rows.appendChild(row);
      entries.push({check,size,colour,quantity,image:url});
    });

    const add = document.createElement("button");
    add.type = "button";
    add.className = "btn";
    add.textContent = "Add selected photos to my selection";
    add.style.marginTop = "12px";
    const feedback = document.createElement("p");
    feedback.setAttribute("role","status");
    feedback.setAttribute("aria-live","polite");
    panel.append(rows,add,feedback);
    host.parentElement.insertBefore(panel,host.nextSibling);

    add.addEventListener("click",function () {
      const selected = entries.filter(entry => entry.check.checked);
      if (!selected.length) { feedback.textContent = "Select at least one photo first."; return; }
      const totalQuantity = selected.reduce((sum,entry) => sum + Number(entry.quantity.value || 0),0);
      if (selected.some(entry => !Number.isInteger(Number(entry.quantity.value)) || Number(entry.quantity.value) < 1)) {
        feedback.textContent = "Enter a valid quantity for every selected photo."; return;
      }
      if (store.isStockConfirmed(product) && totalQuantity > store.getStockQuantity(product)) {
        feedback.textContent = "The selected quantities exceed the available stock for this product."; return;
      }
      for (const entry of selected) {
        if (sizes.length && !entry.size.value) { feedback.textContent = "Choose a size for every selected photo."; entry.size.focus(); return; }
        if (colours.length && !entry.colour.value) { feedback.textContent = "Choose a colour for every selected photo."; entry.colour.focus(); return; }
      }
      let added = 0;
      for (const entry of selected) {
        const ok = store.addToCart(product.id,Number(entry.quantity.value),{
          image:entry.image,size:entry.size.value,colour:entry.colour.value
        });
        if (!ok) break;
        added++;
      }
      feedback.textContent = added === selected.length
        ? added + " photo selection(s) added. Each keeps its own colour, size and quantity."
        : added + " of " + selected.length + " selections were added. Review stock and your selection.";
    });
  });
})();
