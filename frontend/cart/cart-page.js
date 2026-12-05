(function () {
  "use strict";
  var G = window.OrderGo;
  var root = document.getElementById("cartRoot");
  var sub = document.getElementById("cartSub");
  var TRASH = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>';

  function line(l) {
    var href = "../food/food.html?id=" + encodeURIComponent(l.id);
    return '<li class="og-card cart-item" data-id="' + l.id + '">' +
      '<a class="cart-item__img" href="' + href + '"><img class="og-img" data-food src="' + G.asset(l.img) + '" alt="' + G.esc(l.name) + '" loading="lazy" /></a>' +
      '<div class="cart-item__info"><h3><a href="' + href + '">' + G.esc(l.name) + '</a></h3><p>' + G.esc(l.desc) + '</p>' +
      '<p class="cart-item__unit">' + G.money0(l.price) + ' each</p>' +
      '<div class="cart-item__row"><div class="og-qty" role="group" aria-label="Quantity of ' + G.esc(l.name) + '">' +
      '<button type="button" data-step="-1" aria-label="Decrease quantity">&minus;</button><span aria-live="polite">' + l.qty + '</span>' +
      '<button type="button" data-step="1" aria-label="Increase quantity"' + (l.qty >= 20 ? " disabled" : "") + '>+</button></div></div></div>' +
      '<div class="cart-item__end"><span class="cart-item__total">' + G.money0(l.price * l.qty) + '</span>' +
      '<button type="button" class="cart-item__remove" data-remove aria-label="Remove ' + G.esc(l.name) + '">' + TRASH + " Remove</button></div></li>";
  }

  function render() {
    var cart = G.getCart();
    var t = G.totals(cart);
    if (!cart.length) {
      sub.textContent = "";
      root.innerHTML = '<div class="og-card og-empty"><div class="emoji">🛒</div><h2>Your cart is empty</h2>' +
        "<p>Looks like you haven't added any food yet.</p>" +
        '<a class="og-btn" href="../browse/searchfood.html">Browse Menu</a></div>';
      return;
    }
    sub.textContent = t.count + (t.count === 1 ? " item" : " items") + " from Ordergo";
    var pct = Math.min(100, Math.round((t.subtotal / t.freeAbove) * 100));
    var free = t.toFree === 0
      ? '<div class="free-bar free-bar--ok">🎉 You\'ve unlocked free delivery!<i><b style="width:100%"></b></i></div>'
      : '<div class="free-bar">Add <strong>' + G.money0(t.toFree) + '</strong> more for free delivery<i><b style="width:' + pct + '%"></b></i></div>';
    root.innerHTML =
      '<div class="og-two-col"><div><ul class="cart-list">' + cart.map(line).join("") + "</ul>" +
      '<div class="cart-foot"><a class="og-link" href="../browse/searchfood.html">← Continue ordering</a>' +
      '<button type="button" class="og-link og-link--danger" data-clear>Clear cart</button></div></div>' +
      '<aside class="og-card sum-card og-sticky" aria-labelledby="cs"><h2 id="cs">Order Summary</h2>' +
      '<div class="og-sum">' +
      '<div class="og-sum__row"><span>Subtotal (' + t.count + ' items)</span><b>' + G.money(t.subtotal) + "</b></div>" +
      '<div class="og-sum__row"><span>Delivery charge</span>' + (t.delivery ? "<b>" + G.money(t.delivery) + "</b>" : '<b class="free">FREE</b>') + "</div>" +
      '<div class="og-sum__row"><span>Tax (5% GST)</span><b>' + G.money(t.tax) + "</b></div>" +
      '<div class="og-sum__row og-sum__row--total"><span>Total</span><b>' + G.money(t.total) + "</b></div></div>" +
      free + '<a class="og-btn og-btn--block" href="../checkout/checkout.html">Proceed to checkout <span aria-hidden="true">→</span></a></aside></div>';
  }

  root.addEventListener("click", function (e) {
    var li = e.target.closest(".cart-item");
    if (e.target.closest("[data-clear]")) {
      if (window.confirm("Remove all items from your cart?")) G.clear();
      return;
    }
    if (!li) return;
    var id = li.dataset.id;
    var step = e.target.closest("[data-step]");
    if (step) { G.setQty(id, G.qtyOf(id) + Number(step.dataset.step)); return; }
    if (e.target.closest("[data-remove]")) {
      li.classList.add("is-leaving");
      setTimeout(function () { G.remove(id); }, 220);
    }
  });

  window.addEventListener("ordergo:cart", render);
  render();
})();
