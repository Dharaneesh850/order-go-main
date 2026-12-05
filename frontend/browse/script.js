(function () {
  "use strict";

  var nav = document.getElementById("nav");
  var toTop = document.getElementById("toTop");

  /* Navbar shadow + back-to-top button appear while scrolling */
  function onScroll() {
    var y = window.scrollY || document.documentElement.scrollTop;
    nav.classList.toggle("is-scrolled", y > 8);
    toTop.classList.toggle("is-visible", y > 400);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  toTop.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  /* Category chips: one selected at a time */
  var chips = document.querySelectorAll(".chip");
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      chips.forEach(function (c) {
        var on = c === chip;
        c.classList.toggle("is-selected", on);
        c.setAttribute("aria-pressed", on ? "true" : "false");
      });
    });
  });

  /* Search filter */
  var search = document.getElementById("search");
  var cards = Array.prototype.slice.call(document.querySelectorAll(".card"));
  var empty = document.getElementById("empty");

  search.addEventListener("input", function () {
    var q = search.value.trim().toLowerCase();
    var shown = 0;
    cards.forEach(function (card) {
      var match = !q || card.dataset.name.indexOf(q) !== -1;
      card.hidden = !match;
      if (match) shown++;
    });
    empty.hidden = shown !== 0;
  });

  /* Bookmark toggle */
  document.querySelectorAll(".bookmark").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var on = btn.getAttribute("aria-pressed") === "true";
      btn.setAttribute("aria-pressed", on ? "false" : "true");
    });
  });

  /* ADD / quantity stepper is handled by shared/cart.js (real cart) */
})();
