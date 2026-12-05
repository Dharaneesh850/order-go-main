(function () {
  "use strict";
  var G = window.OrderGo;

  function $(id) { return document.getElementById(id); }
  function q(sel, root) { return (root || document).querySelector(sel); }

  var guest = $("guest");
  var wrap = $("profileWrap");

  /* ---------- not logged in ---------- */
  if (!G.isLoggedIn()) {
    guest.hidden = false;
    return;
  }
  wrap.hidden = false;

  var form = $("pfForm");
  var actions = $("pfActions");
  var fields = {
    name: $("fName"), email: $("fEmail"), phone: $("fPhone"), address: $("fAddress")
  };
  var profile = G.getProfile();

  /* ---------- helpers ---------- */
  function prettyPhone(p) {
    var d = String(p || "").replace(/\D/g, "").slice(-10);
    return d.length === 10 ? "+91 " + d.slice(0, 5) + " " + d.slice(5) : d;
  }
  var EMPTY = {
    name: "Add your name", email: "Add your email address",
    phone: "Add your mobile number", address: "Add your delivery address"
  };

  /* ---------- paint the read-only view ---------- */
  function paint() {
    Object.keys(fields).forEach(function (k) {
      var el = q('[data-view="' + k + '"]');
      var v = k === "phone" ? prettyPhone(profile[k]) : profile[k];
      el.textContent = v || EMPTY[k];
      el.classList.toggle("is-empty", !v);
    });
    var first = (profile.name || "").trim();
    $("pfName").textContent = first || "Welcome to Ordergo";
    $("pfAvatar").textContent = first ? first.charAt(0).toUpperCase() : "👤";
    $("pfPhone").textContent = prettyPhone(profile.phone) || "Add your mobile number";
    $("statCart").textContent = G.count();
    try {
      $("statOrders").textContent = Object.keys(JSON.parse(localStorage.getItem("ordergo_orders_v1") || "{}")).length;
    } catch (e) { $("statOrders").textContent = "0"; }
  }

  /* ---------- edit mode ---------- */
  function clearErrors() {
    [].forEach.call(form.querySelectorAll(".pf-err"), function (e) { e.classList.remove("show"); e.textContent = ""; });
    Object.keys(fields).forEach(function (k) { fields[k].classList.remove("is-invalid"); });
  }
  function setEditing(on) {
    form.classList.toggle("is-editing", on);
    actions.hidden = !on;
    Object.keys(fields).forEach(function (k) {
      fields[k].hidden = !on;
      if (on) fields[k].value = k === "phone" ? String(profile.phone || "").replace(/\D/g, "").slice(-10) : profile[k];
    });
    clearErrors();
    if (on) {
      form.scrollIntoView({ behavior: "smooth", block: "nearest" });
      /* focus the first empty field, otherwise the name */
      var firstEmpty = Object.keys(fields).filter(function (k) { return !profile[k]; })[0] || "name";
      setTimeout(function () { fields[firstEmpty].focus(); }, 60);
    }
  }
  $("editBtn").addEventListener("click", function () { setEditing(true); });
  $("heroEdit").addEventListener("click", function () { setEditing(true); });
  $("cancelBtn").addEventListener("click", function () { setEditing(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && form.classList.contains("is-editing")) setEditing(false);
  });

  /* mobile number: digits only */
  fields.phone.addEventListener("input", function () { this.value = this.value.replace(/\D/g, "").slice(0, 10); });
  Object.keys(fields).forEach(function (k) {
    fields[k].addEventListener("input", function () {
      fields[k].classList.remove("is-invalid");
      var err = q('[data-err="' + k + '"]');
      err.classList.remove("show");
    });
  });

  /* ---------- validate + save ---------- */
  function fail(key, msg) {
    var err = q('[data-err="' + key + '"]');
    err.textContent = msg;
    err.classList.add("show");
    fields[key].classList.add("is-invalid");
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    clearErrors();
    var v = {
      name: fields.name.value.trim(),
      email: fields.email.value.trim(),
      phone: fields.phone.value.replace(/\D/g, ""),
      address: fields.address.value.trim()
    };
    var firstBad = null;
    function bad(k, m) { fail(k, m); if (!firstBad) firstBad = k; }

    if (v.name.length < 2) bad("name", "Please enter your name");
    if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) bad("email", "Enter a valid email address");
    if (v.phone && v.phone.length !== 10) bad("phone", "Enter a valid 10-digit mobile number");

    if (firstBad) {
      fields[firstBad].focus();
      var btn = $("saveBtn");
      btn.classList.remove("is-shake"); void btn.offsetWidth; btn.classList.add("is-shake");
      return;
    }

    profile = G.saveProfile(v);
    paint();
    setEditing(false);
    form.classList.remove("is-saved"); void form.offsetWidth; form.classList.add("is-saved");
    G.toast("Profile updated ✓");
  });

  /* ---------- logout (with a small confirm popup) ---------- */
  var modal = $("logoutModal");
  function openModal() { modal.hidden = false; requestAnimationFrame(function () { modal.classList.add("show"); }); $("confirmLogout").focus(); }
  function closeModal() { modal.classList.remove("show"); setTimeout(function () { modal.hidden = true; }, 200); }
  $("logoutBtn").addEventListener("click", openModal);
  $("cancelLogout").addEventListener("click", closeModal);
  modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !modal.hidden) closeModal(); });
  $("confirmLogout").addEventListener("click", function () {
    G.logout(); /* also deletes the saved profile details */
    closeModal();
    G.toast("Logged out. Your profile details were deleted.");
    setTimeout(function () { location.href = "../home/ordergo.html"; }, 900);
  });

  window.addEventListener("ordergo:cart", function () { $("statCart").textContent = G.count(); });

  paint();
  /* brand new account (nothing filled in yet)? open the editor straight away */
  if (!profile.name) setEditing(true);
})();
