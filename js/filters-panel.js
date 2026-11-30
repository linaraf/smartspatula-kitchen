      // Tidy header: expand/collapse the secondary filters, show how many
      // selections are active, and offer one clear-all. Meal, season and
      // cuisine are multi-select; clearing a group means clicking its "all"
      // chip, which the main filter script treats as an empty selection.
      (function () {
        var toggle = document.getElementById("filters-toggle");
        var panel = document.getElementById("advanced-filters");
        var clearBtn = document.getElementById("clear-filters");
        var badge = document.getElementById("active-badge");
        var search = document.getElementById("search");
        var controls = document.querySelector(".controls");
        if (!toggle || !panel) return;

        var MULTI = [["category-chips", "data-category"], ["season-chips", "data-season"], ["cuisine-chips", "data-cuisine"], ["diet-chips", "data-diet-need"]];
        var SINGLE = [["sort-chips", "data-sort", "default"], ["rating-chips", "data-rating", "all"]];

        function chipVal(b, attr) { return b.getAttribute(attr); }
        function multiCount(id, attr) {
          var n = 0;
          document.querySelectorAll('#' + id + ' button.chip[aria-pressed="true"]').forEach(function (b) {
            if (chipVal(b, attr) !== "all") n++;
          });
          return n;
        }
        function singleChanged(id, attr, def) {
          var b = document.querySelector('#' + id + ' button.chip[aria-pressed="true"]');
          return b && b.getAttribute(attr) !== def;
        }
        function refresh() {
          var adv = multiCount("season-chips", "data-season") + multiCount("cuisine-chips", "data-cuisine") + multiCount("diet-chips", "data-diet-need");
          if (singleChanged("sort-chips", "data-sort", "default")) adv++;
          if (singleChanged("rating-chips", "data-rating", "all")) adv++;
          badge.hidden = adv === 0;
          badge.textContent = adv ? String(adv) + " on" : "";
          var anyMulti = MULTI.some(function (p) { return multiCount(p[0], p[1]) > 0; });
          var anySingle = SINGLE.some(function (p) { return singleChanged(p[0], p[1], p[2]); });
          clearBtn.hidden = !(anyMulti || anySingle || (search && search.value.trim() !== ""));
        }
        toggle.addEventListener("click", function () {
          var open = panel.hidden;
          panel.hidden = !open;
          toggle.setAttribute("aria-expanded", String(open));
        });
        clearBtn.addEventListener("click", function () {
          MULTI.forEach(function (p) {
            var allBtn = document.querySelector('#' + p[0] + ' button.chip[' + p[1] + '="all"]');
            if (allBtn && allBtn.getAttribute("aria-pressed") !== "true") allBtn.click();
          });
          SINGLE.forEach(function (p) {
            if (singleChanged(p[0], p[1], p[2])) {
              var def = document.querySelector('#' + p[0] + ' button.chip[' + p[1] + '="' + p[2] + '"]');
              if (def) def.click();
            }
          });
          if (search && search.value !== "") {
            search.value = "";
            search.dispatchEvent(new Event("input", { bubbles: true }));
          }
          refresh();
        });
        controls.addEventListener("click", function () { setTimeout(refresh, 0); });
        if (search) search.addEventListener("input", refresh);
        refresh();
      })();
    
