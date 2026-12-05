(function () {
  "use strict";
  var G = window.OrderGo;
  var root = document.getElementById("foodRoot");
  var id = new URLSearchParams(location.search).get("id");
  var item = G.item(id);

  if (!item) {
    root.innerHTML = '<div class="og-card og-empty"><div class="emoji">🍽️</div><h2>We couldn\'t find that dish</h2>' +
      '<p>It may have been removed from the menu.</p><a class="og-btn" href="../browse/searchfood.html">Browse Menu</a></div>';
    return;
  }
  document.title = "Ordergo | " + item.name;
  var isNon = /chicken|mutton|egg/i.test(item.name);
  var catPage = { veg: "../menus/veg/veg.html", nonveg: "../menus/nonveg/nonveg.html", biryani: "../menus/biryani/briyani.html",
    friedrice: "../menus/friedrice/friedrice.html", desserts: "../menus/desserts/dessert.html", browse: "../browse/searchfood.html" };
  document.getElementById("crumbs").innerHTML =
    '<a href="../home/ordergo.html">Home</a> / <a href="' + catPage[item.cat] + '">' + G.esc(item.catLabel) + '</a> / <span aria-current="page">' + G.esc(item.name) + "</span>";

  var qty = 1;
  var related = G.MENU.filter(function (m) { return m.cat === item.cat && m.id !== item.id; }).slice(0, 3);

  function card(m) {
    return '<article class="card" data-id="' + m.id + '" data-price="' + m.price + '"><div class="card__media">' +
      '<img src="' + G.asset(m.img) + '" alt="' + G.esc(m.name) + '" loading="lazy" />' +
      '<span class="rating">' + m.rating + ' ★</span><span class="eta">' + m.eta + '</span></div>' +
      '<div class="card__body"><div class="card__info"><h3>' + G.esc(m.name) + '</h3><p class="cuisine">' + G.esc(m.desc.split(".")[0]) +
      '</p><p class="price">Price <strong>₹' + m.price + '</strong></p></div><div class="action"><button class="add" type="button">ADD</button>' +
      '<div class="stepper" hidden><button type="button" class="stepper__btn" data-step="-1" aria-label="Remove one">&minus;</button>' +
      '<span class="stepper__qty">1</span><button type="button" class="stepper__btn" data-step="1" aria-label="Add one more">+</button></div></div></div></article>';
  }

  root.innerHTML =
    '<section class="food-hero"><div class="food-hero__media"><img class="og-img" data-food src="' + G.asset(item.img) + '" alt="' + G.esc(item.name) + '" /></div>' +
    '<div><span class="food-hero__tag">' + G.esc(item.catLabel) + "</span><h1>" + G.esc(item.name) + "</h1>" +
    '<div class="food-meta"><span class="rate">' + item.rating + ' ★</span><span>🛵 ' + item.eta + '</span><span class="veg-dot' + (isNon ? " non" : "") + '">' + (isNon ? "Non-veg" : "Veg") + "</span></div>" +
    '<p class="food-desc">' + G.esc(item.desc) + "</p>" +
    '<p class="food-price">' + G.money0(item.price) + "<small>per serving</small></p>" +
    '<div class="food-actions"><div class="og-qty og-qty--lg" role="group" aria-label="Quantity">' +
    '<button type="button" id="qMinus" aria-label="Decrease quantity">&minus;</button><span id="qVal" aria-live="polite">1</span>' +
    '<button type="button" id="qPlus" aria-label="Increase quantity">+</button></div>' +
    '<button type="button" class="og-btn" id="addBtn">Add to cart · <span id="addTotal"></span></button></div>' +
    '<div class="food-actions" style="margin-top:12px"><button type="button" class="og-btn og-btn--ghost" id="buyBtn">Buy now</button></div>' +
    '<ul class="food-perks"><li><b>🛵 Fast delivery</b>Hot at your door in ' + item.eta + '</li><li><b>🍃 Fresh</b>Made to order</li><li><b>💳 Easy payment</b>COD, UPI &amp; cards</li></ul></div></section>' +
    (related.length ? '<section class="food-related"><h2>You may also like</h2><div class="grid">' + related.map(card).join("") + "</div></section>" : "");

  var qVal = document.getElementById("qVal"), addTotal = document.getElementById("addTotal");
  function paint() {
    qVal.textContent = qty;
    addTotal.textContent = G.money0(item.price * qty);
    document.getElementById("qMinus").disabled = qty <= 1;
    document.getElementById("qPlus").disabled = qty >= 20;
  }
  document.getElementById("qMinus").addEventListener("click", function () { qty = Math.max(1, qty - 1); paint(); });
  document.getElementById("qPlus").addEventListener("click", function () { qty = Math.min(20, qty + 1); paint(); });
  document.getElementById("addBtn").addEventListener("click", function () {
    G.flyToCart(root.querySelector(".food-hero__media img") || document.getElementById("addBtn"));
    G.add(item.id, qty);
    G.toast(qty + " × " + item.name + " added to cart", { href: "../cart/cart.html", linkText: "View cart" });
  });
  document.getElementById("buyBtn").addEventListener("click", function () {
    G.add(item.id, qty);
    location.href = "../checkout/checkout.html";
  });
  paint();
  G.wireCards();
  [].forEach.call(root.querySelectorAll(".card h3 a"), function (a) { a.style.pointerEvents = ""; });
})();
