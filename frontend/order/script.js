/* Order tracking – progress is simulated from the time the order was placed. */
(function () {
  "use strict";
  var G = window.OrderGo;
  var root = document.getElementById("trRoot");
  var params = new URLSearchParams(location.search);
  var id = (params.get("id") || G.lastOrderId() || "").replace(/^#/, "");

  /* minutes after "placed" at which each update happens – change these to speed up / slow down the demo */
  var EVENTS = [
    { at: 0,  stage: 0, icon: "check",   title: "Your order has been successfully placed.", text: "We've received your order and payment details." },
    { at: 1,  stage: 0, icon: "store",   title: "Restaurant has received your order.", text: "The kitchen has accepted your order." },
    { at: 3,  stage: 1, icon: "chef",    title: "Your food is being prepared.", text: "Our chefs are cooking your meal fresh." },
    { at: 18, stage: 2, icon: "bag",     title: "Your order has been picked up by the delivery partner.", text: "Our delivery partner has picked up your order and is on the way." },
    { at: 20, stage: 2, icon: "bike",    title: "Your order is out for delivery.", text: "Your rider is heading to your address." },
    { at: 35, stage: 3, icon: "home",    title: "Your order has been delivered.", text: "Enjoy your meal! Thank you for ordering with Ordergo." }
  ];
  var STAGES = [
    { name: "Order Placed",     icon: "check", note: "We have your order" },
    { name: "Food Preparing",   icon: "chef",  note: "Cooking in progress" },
    { name: "Out for Delivery", icon: "bike",  note: "On the way to you" },
    { name: "Delivered",        icon: "home",  note: "Enjoy your meal" }
  ];
  var ICONS = {
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    store: '<path d="M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 20v-6h6v6"/>',
    chef:  '<path d="M7 14a4 4 0 1 1 1.5-7.7A4 4 0 0 1 16 6.3 4 4 0 1 1 17 14v6H7z"/><path d="M7 17h10"/>',
    bag:   '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
    bike:  '<circle cx="5.5" cy="17" r="3"/><circle cx="18.5" cy="17" r="3"/><path d="M8.5 17H12l3-7h-4M15 10l1.5 7M9 6h3"/>',
    home:  '<path d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6"/>'
  };
  function icon(n, s) {
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[n] + "</svg>";
  }
  function fmtDate(d) { return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
  function fmtTime(d) { return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase(); }

  function allOrders() {
    try { return JSON.parse(localStorage.getItem("ordergo_orders_v1") || "{}"); } catch (e) { return {}; }
  }
  var order = G.getOrder(id);

  if (!order) {
    root.innerHTML = '<div class="og-card og-empty"><div class="emoji">🛵</div><h2>No order found</h2>' +
      "<p>" + (id ? "We couldn't find order #" + G.esc(id) + "." : "You haven't placed an order yet.") + "</p>" +
      '<a class="og-btn" href="../browse/searchfood.html">Browse Menu</a></div>';
    return;
  }

  /* switch between orders if there is more than one */
  var list = Object.keys(allOrders()).map(function (k) { return allOrders()[k]; })
    .sort(function (a, b) { return new Date(b.placedAt) - new Date(a.placedAt); });
  if (list.length > 1) {
    var sel = document.getElementById("orderSwitch");
    sel.innerHTML = list.map(function (o) {
      return '<option value="' + G.esc(o.id) + '"' + (o.id === order.id ? " selected" : "") + ">#" + G.esc(o.id) + " · " + fmtDate(new Date(o.placedAt)) + "</option>";
    }).join("");
    document.getElementById("switchWrap").hidden = false;
    sel.addEventListener("change", function () { location.search = "?id=" + encodeURIComponent(sel.value); });
  }

  var placed = new Date(order.placedAt);
  var eta = new Date(order.etaAt);
  var itemCount = order.items.reduce(function (s, i) { return s + i.qty; }, 0);

  function render() {
    var elapsed = (Date.now() - placed.getTime()) / 60000;
    var stage = 0;
    EVENTS.forEach(function (e) { if (elapsed >= e.at && e.stage > stage) stage = e.stage; });
    var delivered = stage === 3;
    var lastDone = -1;
    EVENTS.forEach(function (e, i) { if (elapsed >= e.at) lastDone = i; });

    var steps = STAGES.map(function (s, i) {
      var cls = i < stage || (delivered && i === 3) ? "is-done" : i === stage ? "is-current" : "";
      var sub = cls && i <= stage ? fmtTime(new Date(placed.getTime() + EVENTS.filter(function (e) { return e.stage === i; })[0].at * 60000)) : s.note;
      return '<li class="tr-step ' + cls + '"' + (cls === "is-current" ? ' aria-current="step"' : "") + '><span class="tr-step__icon">' + icon(s.icon, 28) + "</span><b>" + s.name + "</b><small>" + sub + "</small></li>";
    }).join("");

    var events = EVENTS.map(function (e, i) {
      var t = new Date(placed.getTime() + e.at * 60000);
      var done = i <= lastDone;
      return '<li class="tr-event' + (done ? " is-done" : "") + (i === lastDone ? " is-latest" : "") + '"><span class="tr-event__icon">' + icon(e.icon, 22) + "</span>" +
        "<div><h3>" + e.title + "</h3><p>" + e.text + "</p></div>" +
        "<time datetime=\"" + t.toISOString() + "\">" + (done ? fmtDate(t) + ", " + fmtTime(t) : "Expected " + fmtTime(t)) + "</time></li>";
    }).join("");

    var c = order.customer;
    root.innerHTML =
      '<dl class="og-card tr-summary">' +
      '<div><dt>Order ID</dt><dd class="id">#' + G.esc(order.id) + "</dd></div>" +
      "<div><dt>Items</dt><dd>" + itemCount + (itemCount === 1 ? " Product" : " Products") + "</dd></div>" +
      "<div><dt>Order placed</dt><dd>" + fmtDate(placed) + ", " + fmtTime(placed) + "</dd></div>" +
      "<div><dt>Total amount</dt><dd>" + G.money(order.totals.total) + "</dd></div>" +
      "<div><dt>" + (delivered ? "Delivered" : "Expected delivery") + "</dt><dd>" + fmtDate(eta) + ", " + fmtTime(eta) + "</dd></div></dl>" +
      '<section class="og-card tr-progress" aria-label="Order progress"><ol class="tr-steps">' + steps + "</ol></section>" +
      '<div class="tr-grid"><section class="og-card tr-activity" aria-labelledby="act"><h2 id="act">Order Activity</h2><ol class="tr-list">' + events + "</ol></section>" +
      '<div class="tr-side"><section class="og-card"><h2>Order items</h2><ul class="tr-items">' +
      order.items.map(function (i) {
        return '<li class="co-item"><span class="co-item__img"><img class="og-img" data-food src="' + G.asset(i.img) + '" alt="' + G.esc(i.name) + '" /></span><div><h3>' + G.esc(i.name) +
          "</h3><p>Qty " + i.qty + " × " + G.money0(i.price) + "</p></div><b>" + G.money0(i.price * i.qty) + "</b></li>";
      }).join("") + "</ul></section>" +
      '<section class="og-card"><h2>Delivery details</h2><address><b>' + G.esc(c.firstName + " " + c.lastName) + "</b><br>" + G.esc(c.address) + "<br>" +
      G.esc(c.city) + ", " + G.esc(c.state) + " " + G.esc(c.zip) + "<br>" + G.esc(c.country) + "<br>" + G.esc(c.phone) + "</address>" +
      '<span class="tr-pay">' + G.esc(order.payment.label) + "</span></section>" +
      '<a class="og-btn og-btn--ghost" href="../browse/searchfood.html">Order something else</a></div></div>';
  }
  render();
  setInterval(render, 20000); /* keep the tracker moving while the page is open */
})();
