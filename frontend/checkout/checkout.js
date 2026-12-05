(function () {
  "use strict";
  var G = window.OrderGo;
  var form = document.getElementById("checkoutForm");
  var emptyBox = document.getElementById("coEmpty");
  var CUSTOMER_KEY = "ordergo_customer_v1";
  var PAY_LABEL = { cod: "Cash on Delivery", upi: "UPI", gpay: "Google Pay", phonepe: "PhonePe", paytm: "Paytm", card: "Credit / Debit Card" };
  var DELIVERY_MINUTES = 35;

  function $(id) { return document.getElementById(id); }
  function val(id) { return $(id).value.trim(); }

  /* ---------- order summary (real cart items) ---------- */
  function renderSummary() {
    var cart = G.getCart();
    if (!cart.length) {
      form.hidden = true; emptyBox.hidden = false; return false;
    }
    form.hidden = false; emptyBox.hidden = true;
    $("coItems").innerHTML = cart.map(function (l) {
      return '<li class="co-item"><span class="co-item__img"><img class="og-img" data-food src="' + G.asset(l.img) + '" alt="' + G.esc(l.name) + '" /></span>' +
        "<div><h3>" + G.esc(l.name) + "</h3><p>Qty " + l.qty + " × " + G.money0(l.price) + "</p></div><b>" + G.money0(l.price * l.qty) + "</b></li>";
    }).join("");
    var t = G.totals(cart);
    $("coSum").innerHTML =
      '<div class="og-sum__row"><span>Subtotal</span><b>' + G.money(t.subtotal) + "</b></div>" +
      '<div class="og-sum__row"><span>Delivery charge</span>' + (t.delivery ? "<b>" + G.money(t.delivery) + "</b>" : '<b class="free">FREE</b>') + "</div>" +
      '<div class="og-sum__row"><span>Tax (5% GST)</span><b>' + G.money(t.tax) + "</b></div>" +
      '<div class="og-sum__row og-sum__row--total"><span>Total amount</span><b>' + G.money(t.total) + "</b></div>";
    return true;
  }

  /* ---------- prefill ---------- */
  try {
    var saved = JSON.parse(localStorage.getItem(CUSTOMER_KEY) || "null");
    if (saved) Object.keys(saved).forEach(function (k) { if ($(k) && saved[k]) $(k).value = saved[k]; });
  } catch (e) { /* ignore */ }

  /* ---------- payment panels ---------- */
  var panels = [].slice.call(document.querySelectorAll(".pay-panel"));
  function method() { return form.querySelector('input[name="payment"]:checked').value; }
  function showPanel() {
    var m = method();
    var key = m === "cod" ? "cod" : m === "upi" ? "upi" : m === "card" ? "card" : "app";
    panels.forEach(function (p) { p.hidden = p.dataset.panel !== key; });
    if (key === "app") $("appNote").textContent = "You'll get a " + PAY_LABEL[m] + " payment request on this number after you place the order.";
    $("payError").classList.remove("show");
  }
  form.addEventListener("change", function (e) { if (e.target.name === "payment") showPanel(); });
  showPanel();

  /* ---------- input formatting ---------- */
  $("cardNo").addEventListener("input", function () {
    this.value = this.value.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
  });
  $("cardExp").addEventListener("input", function () {
    var d = this.value.replace(/\D/g, "").slice(0, 4);
    this.value = d.length > 2 ? d.slice(0, 2) + " / " + d.slice(2) : d;
  });
  $("cardCvv").addEventListener("input", function () { this.value = this.value.replace(/\D/g, "").slice(0, 4); });
  ["phone", "appPhone"].forEach(function (id) {
    $(id).addEventListener("input", function () { this.value = this.value.replace(/[^\d+\s]/g, ""); });
  });
  form.addEventListener("input", function (e) {
    var f = e.target.closest(".field"); if (f) f.classList.remove("is-invalid");
  });
  form.addEventListener("change", function (e) {
    var f = e.target.closest(".field"); if (f) f.classList.remove("is-invalid");
  });

  /* ---------- validation ---------- */
  function digits(s) { return s.replace(/\D/g, ""); }
  function phoneOk(s) { var d = digits(s); if (d.length === 12 && d.indexOf("91") === 0) d = d.slice(2); return d.length === 10; }
  function rules() {
    var r = [
      ["firstName", val("firstName").length >= 2],
      ["lastName", val("lastName").length >= 1],
      ["email", /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val("email"))],
      ["phone", phoneOk(val("phone"))],
      ["address", val("address").length >= 6],
      ["city", val("city").length >= 2],
      ["state", val("state") !== ""],
      ["country", val("country") !== ""],
      ["zip", val("country") === "India" ? /^\d{6}$/.test(val("zip")) : /^[A-Za-z0-9\- ]{3,10}$/.test(val("zip"))]
    ];
    var m = method();
    if (m === "upi") r.push(["upiId", /^[\w.\-]{2,}@[A-Za-z]{2,}$/.test(val("upiId"))]);
    if (m === "gpay" || m === "phonepe" || m === "paytm") r.push(["appPhone", phoneOk(val("appPhone"))]);
    if (m === "card") {
      var exp = /^(\d{2}) \/ (\d{2})$/.exec($("cardExp").value), expOk = false;
      if (exp) {
        var mm = +exp[1], yy = 2000 + +exp[2], now = new Date();
        expOk = mm >= 1 && mm <= 12 && (yy > now.getFullYear() || (yy === now.getFullYear() && mm >= now.getMonth() + 1));
      }
      r.push(["cardName", val("cardName").length >= 2]);
      r.push(["cardNo", digits($("cardNo").value).length === 16]);
      r.push(["cardExp", expOk]);
      r.push(["cardCvv", /^\d{3,4}$/.test($("cardCvv").value)]);
    }
    return r;
  }
  function validate() {
    var first = null;
    [].forEach.call(form.querySelectorAll(".field"), function (f) { f.classList.remove("is-invalid"); });
    rules().forEach(function (r) {
      var el = $(r[0]);
      if (!r[1]) { el.closest(".field").classList.add("is-invalid"); if (!first) first = el; }
    });
    return first;
  }

  /* ---------- place order ---------- */
  var btn = $("placeOrder"), busy = false;
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;
    var cart = G.getCart();
    if (!cart.length) { renderSummary(); return; }
    var bad = validate();
    if (bad) {
      btn.classList.remove("is-shake"); void btn.offsetWidth; btn.classList.add("is-shake");
      var m = method();
      $("payError").textContent = "";
      $("payError").classList.remove("show");
      bad.closest(".field").scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(function () { bad.focus({ preventScroll: true }); }, 350);
      G.toast("Please fix the highlighted fields", { type: "error" });
      return;
    }

    busy = true;
    btn.classList.add("is-busy");
    btn.innerHTML = '<span class="spinner"></span> Placing order…';

    setTimeout(function () {
      var cartNow = G.getCart();
      var t = G.totals(cartNow);
      var m = method();
      var placed = new Date();
      var customer = {
        firstName: val("firstName"), lastName: val("lastName"), email: val("email"), phone: val("phone"),
        address: val("address"), city: val("city"), state: val("state"), country: val("country"), zip: val("zip")
      };
      var payment = { method: m, label: PAY_LABEL[m] };
      if (m === "upi") payment.detail = val("upiId");
      if (m === "card") payment.detail = "Card ending " + digits($("cardNo").value).slice(-4); /* never store full card / CVV */
      if (m === "gpay" || m === "phonepe" || m === "paytm") payment.detail = val("appPhone");

      var order = {
        id: G.newOrderId(),
        placedAt: placed.toISOString(),
        etaAt: new Date(placed.getTime() + DELIVERY_MINUTES * 60000).toISOString(),
        items: cartNow.map(function (l) { return { id: l.id, name: l.name, price: l.price, qty: l.qty, img: l.img }; }),
        totals: t, customer: customer, payment: payment
      };
      G.saveOrder(order);
      try { localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customer)); } catch (err) { /* ignore */ }
      G.clear();
      location.href = "../order-success/order-success.html?id=" + order.id;
    }, 1300);
  });

  window.addEventListener("ordergo:cart", function () { if (!busy) renderSummary(); });
  renderSummary();
})();
