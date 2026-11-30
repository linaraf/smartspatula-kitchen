// Homepage glue: footer year, hero search, "Show all recipes".
(function () {
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  var grid = document.getElementById("grid");
  var search = document.getElementById("search");
  var showWrap = document.getElementById("show-all-wrap");
  var showBtn = document.getElementById("show-all");
  var total = grid ? grid.querySelectorAll(".card").length : 0;

  var heroQ = document.getElementById("hero-q");
  if (heroQ && total) heroQ.placeholder = "Search " + total + " recipes: gnocchi, rice paper, soup…";
  if (showBtn && total) showBtn.textContent = "Show all " + total + " recipes";

  function expand() {
    if (!grid) return;
    grid.classList.remove("is-collapsed");
    if (showWrap) showWrap.hidden = true;
  }
  if (showBtn) showBtn.addEventListener("click", expand);

  // Any search or filter shows the full, filtered list.
  if (search) search.addEventListener("input", expand);
  var controls = document.querySelector(".all .controls");
  if (controls) controls.addEventListener("click", function (e) { if (e.target.closest(".chip")) expand(); });

  function runSearch(q) {
    if (!search) return;
    search.value = q;
    search.dispatchEvent(new Event("input", { bubbles: true }));
    expand();
    document.getElementById("all").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  var heroForm = document.getElementById("hero-search");
  if (heroForm) heroForm.addEventListener("submit", function (e) { e.preventDefault(); runSearch(heroQ.value.trim()); });
  document.querySelectorAll(".hero-try a[data-q]").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); runSearch(a.getAttribute("data-q")); });
  });
})();
