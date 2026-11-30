/* SINKZCLOSETS live order administration */
(function () {
  "use strict";
  document.addEventListener("DOMContentLoaded", function () {
    if (!window.supabase || !window.supabase.createClient) return;
    const db = window.supabase.createClient(
      "https://mpzkiatdejirrjidkdqi.supabase.co",
      "sb_publishable_9Lpund59NwZAcpZyiCdxPg_D8fohkXR"
    );
    const $ = id => document.getElementById(id);
    const safe = value => String(value == null ? "" : value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
    const money = (value, currency) => {
      try { return new Intl.NumberFormat("en-ZM",{style:"currency",currency:currency || "ZMW"}).format(Number(value || 0)); }
      catch (_) { return (currency || "ZMW") + " " + Number(value || 0).toFixed(2); }
    };
    let orders = [];
    let activeOrder = null;
    async function authorised() {
      const result = await db.auth.getUser();
      if (result.error || !result.data.user) return false;
      const check = await db.from("admin_users").select("user_id").eq("user_id",result.data.user.id).eq("is_active",true).maybeSingle();
      return !!check.data && !check.error;
    }
    async function load() {
      const host = $("adminOrdersList");
      if (!host || !await authorised()) return;
      host.textContent = "Loading orders…";
      const result = await db.from("orders").select("*").order("created_at",{ascending:false}).limit(500);
      if (result.error) { host.textContent = "Could not load orders: " + result.error.message; return; }
      orders = result.data || [];
      render();
      const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
      set("statOrders", orders.length.toLocaleString());
      set("statPendingOrders", orders.filter(order => order.order_status === "pending").length.toLocaleString());
      const paid = orders.filter(order => order.payment_status === "paid");
      const currencies = [...new Set(paid.map(order => order.currency))];
      const paidTotal = paid.reduce((sum, order) => sum + Number(order.total || 0), 0);
      set("statSales", currencies.length > 1 ? "Multiple currencies" : money(paidTotal, currencies[0] || "ZMW"));
      const activity = document.getElementById("overviewRecentActivity");
      if (activity) activity.innerHTML = orders.length ? orders.slice(0,5).map(order => "<p><strong>" + safe(order.order_number) + "</strong> · " + safe(order.customer_name) + " · " + money(order.total,order.currency) + " · " + safe(order.order_status) + "</p>").join("") : "<p class=\"empty-message\">No customer orders have been submitted yet.</p>";
    }
    function render() {
      const host = $("adminOrdersList");
      if (!host) return;
      const term = String($("orderSearch").value || "").toLowerCase().trim();
      const status = $("orderStatusFilter").value;
      const payment = $("orderPaymentFilter").value;
      const list = orders.filter(order => {
        const products = Array.isArray(order.items) ? order.items : [];
        const haystack = [order.order_number,order.customer_name,order.customer_phone,...products.map(p=>p.product_name)].join(" ").toLowerCase();
        return (!term || haystack.includes(term)) && (!status || order.order_status === status) && (!payment || order.payment_status === payment);
      });
      if (!list.length) { host.textContent = "No orders match these filters."; return; }
      host.innerHTML = list.map(order => {
        const items = (order.items || []).map(item => {
          const image = /^https?:\/\//i.test(String(item.image_url || "")) ? item.image_url : "";
          const photo = image ? '<a href="' + safe(image) + '" target="_blank" rel="noopener noreferrer"><img src="' + safe(image) + '" alt="' + safe(item.product_name) + '" style="width:78px;height:78px;object-fit:cover;border-radius:8px"></a>' : '<span>No photo</span>';
          return '<div style="display:flex;gap:12px;align-items:center;margin:12px 0">' + photo + '<div><strong>' + safe(item.product_name) + '</strong><div>Colour: ' + safe(item.colour || "Not selected") + ' · Size: ' + safe(item.size || "Not selected") + ' · Quantity: ' + safe(item.quantity) + '</div><small>' + money(item.unit_price,order.currency) + ' each · ' + money(item.line_total,order.currency) + '</small></div></div>';
        }).join("");
        return '<article class="admin-panel" style="margin:14px 0"><div class="section-heading"><div><h3>' + safe(order.order_number) + '</h3><span>' + safe(new Date(order.created_at).toLocaleString()) + '</span></div><button type="button" class="secondary-button" data-order-id="' + safe(order.id) + '">Manage order</button></div><p><strong>' + safe(order.customer_name) + '</strong> · ' + safe(order.customer_phone) + (order.customer_email ? ' · ' + safe(order.customer_email) : '') + '</p><p>Delivery: ' + safe(order.delivery_address) + '</p><p>Order: <strong>' + safe(order.order_status) + '</strong> · Payment: <strong>' + safe(order.payment_status) + '</strong> · ' + safe(order.payment_method) + '</p>' + items + '<p><strong>Subtotal: ' + money(order.subtotal,order.currency) + ' · Discount: ' + money(order.discount_amount,order.currency) + ' · Total: ' + money(order.total,order.currency) + '</strong></p>' + (order.payment_reference ? '<p>Payment reference: ' + safe(order.payment_reference) + '</p>' : '') + (order.customer_notes ? '<p>Customer notes: ' + safe(order.customer_notes) + '</p>' : '') + (order.admin_notes ? '<p>Admin notes: ' + safe(order.admin_notes) + '</p>' : '') + '</article>';
      }).join("");
    }
    $("adminOrdersList").addEventListener("click",function(event) {
      const button = event.target.closest("[data-order-id]");
      if (!button) return;
      activeOrder = orders.find(order => String(order.id) === String(button.dataset.orderId));
      if (!activeOrder) return;
      $("manageOrderNumber").value = activeOrder.order_number;
      $("manageOrderStatus").value = activeOrder.order_status;
      $("orderAdminNotes").value = activeOrder.admin_notes || "";
      $("adminOrderForm").scrollIntoView({behavior:"smooth",block:"center"});
    });
    $("adminOrderForm").addEventListener("submit",async function(event) {
      event.preventDefault();
      if (!activeOrder || !await authorised()) return;
      const button = this.querySelector('button[type="submit"]');
      button.disabled = true;
      const result = await db.from("orders").update({
        order_status:$("manageOrderStatus").value,
        admin_notes:$("orderAdminNotes").value.trim() || null,
        updated_at:new Date().toISOString()
      }).eq("id",activeOrder.id);
      button.disabled = false;
      $("orderMessage").textContent = result.error ? result.error.message : "Order updated successfully.";
      if (!result.error) { activeOrder = null; await load(); }
    });
    ["searchOrdersButton"].forEach(id => $(id).addEventListener("click",render));
    ["orderSearch"].forEach(id => $(id).addEventListener("input",render));
    ["orderStatusFilter","orderPaymentFilter"].forEach(id => $(id).addEventListener("change",render));
    document.querySelectorAll("[data-section]").forEach(button => {
      if (button.dataset.section === "ordersSection") button.addEventListener("click",load);
    });
    document.querySelectorAll("[data-go-section]").forEach(button => {
      if (button.dataset.goSection === "ordersSection") button.addEventListener("click",load);
    });
    db.auth.onAuthStateChange(function(event) {
      if (event === "SIGNED_IN" || event === "INITIAL_SESSION") load();
    });
  });
})();
