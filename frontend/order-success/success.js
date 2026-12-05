(function () {
  "use strict";
  var G = window.OrderGo;
  var root = document.getElementById("okRoot");
  var id = new URLSearchParams(location.search).get("id") || G.lastOrderId();
  var order = G.getOrder(id);

  function fmtDate(d) {
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) + ", " +
      d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase();
  }
  function fmtTime(d) { return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase(); }

  if (!order) {
    root.innerHTML = '<div class="og-card og-empty"><div class="emoji">🧾</div><h2>No order to show</h2>' +
      "<p>Place an order first and your confirmation will appear here.</p>" +
      '<a class="og-btn" href="../browse/searchfood.html">Browse Menu</a></div>';
    return;
  }
  var placed = new Date(order.placedAt), eta = new Date(order.etaAt);
  var mins = Math.round((eta - placed) / 60000);
  root.innerHTML =
    '<div class="ok-badge" aria-hidden="true"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>' +
    "<h1>Your Order Has Been Successfully Placed!</h1>" +
    "<p>Thank you for your order. Your food is being prepared and will be delivered to you soon.</p>" +
    '<section class="og-card ok-card" aria-labelledby="okt"><h2 id="okt">Order confirmation</h2><dl class="ok-grid">' +
    '<div><dt>Order ID</dt><dd class="accent">#' + G.esc(order.id) + "</dd></div>" +
    "<div><dt>Order date</dt><dd>" + fmtDate(placed) + "</dd></div>" +
    "<div><dt>Estimated delivery</dt><dd>" + mins + " mins · by " + fmtTime(eta) + "</dd></div>" +
    "<div><dt>Total amount</dt><dd>" + G.money(order.totals.total) + "</dd></div>" +
    "<div><dt>Payment method</dt><dd>" + G.esc(order.payment.label) + "</dd></div>" +
    "<div><dt>Delivering to</dt><dd>" + G.esc(order.customer.city) + ", " + G.esc(order.customer.state) + "</dd></div></dl></section>" +
    '<div class="ok-actions"><a class="og-btn og-btn--ghost" href="../home/ordergo.html">Go to dashboard</a>' +
    '<a class="og-btn" href="../order/order.html?id=' + encodeURIComponent(order.id) + '">View order <span aria-hidden="true">→</span></a></div>';
})();
