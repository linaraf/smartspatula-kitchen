      (function () {
        var grid = document.getElementById("grid");
        var cards = Array.prototype.slice.call(grid.querySelectorAll(".card"));
        var searchInput = document.getElementById("search");
        var countEl = document.getElementById("result-count");
        var emptyEl = document.getElementById("empty-state");
        var state = { categories: [], seasons: [], cuisines: [], diets: [], query: "", sort: "default", rating: "all" };
        cards.forEach(function (card, i) { card.setAttribute("data-order", String(i)); });

        function likesOf(card) {
          var n = parseInt(card.getAttribute("data-likes") || "0", 10);
          return isNaN(n) ? 0 : n;
        }

        function ratingOf(card) {
          var user = parseInt(card.getAttribute("data-user-rating") || "0", 10);
          if (user) return user;
          var base = parseFloat(card.getAttribute("data-rating") || "0");
          return isNaN(base) ? 0 : base;
        }

        function applySort() {
          var sorted = cards.slice();
          if (state.sort === "rated") {
            sorted.sort(function (a, b) {
              var d = ratingOf(b) - ratingOf(a);
              if (d !== 0) return d;
              var dl = likesOf(b) - likesOf(a);
              return dl !== 0 ? dl : Number(a.getAttribute("data-order")) - Number(b.getAttribute("data-order"));
            });
          } else if (state.sort === "popular") {
            sorted.sort(function (a, b) {
              var d = likesOf(b) - likesOf(a);
              return d !== 0 ? d : Number(a.getAttribute("data-order")) - Number(b.getAttribute("data-order"));
            });
          } else {
            sorted.sort(function (a, b) {
              return Number(a.getAttribute("data-order")) - Number(b.getAttribute("data-order"));
            });
          }
          sorted.forEach(function (card) { grid.appendChild(card); });
        }

        // Query matching is deliberately forgiving: the haystack covers the
        // title, the hook, every ingredient and method line (via textContent)
        // plus the card's data-search keywords, and a trailing plural "s" is
        // optional either way ("lentil" finds "lentils" and vice versa).
        // Smarter search: whole words first ("pea" finds pea/peas, not peanut or repeat),
        // ranked by where the word appears: recipe name > ingredients > keywords > method.
        // If no whole-word match exists, fall back to words that start with the query
        // ("chick" -> chicken), then to the old anywhere-match.
        function fold(t) { return (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
        cards.forEach(function (card) {
          var h = card.querySelector("h2");
          var ings = Array.prototype.map.call(card.querySelectorAll(".recipe ul li"), function (li) { return li.closest(".tips") ? "" : li.textContent; }).join(" | ");
          var hook = card.querySelector(".hook");
          card._fields = {
            title: fold(h ? h.textContent : ""),
            ings: fold(ings),
            kw: fold((card.getAttribute("data-search") || "") + " " + (hook ? hook.textContent : "")),
            body: fold(card.textContent)
          };
        });
        var WEIGHTS = { title: 100, ings: 40, kw: 25, body: 8 };
        function esc(w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
        function wordRe(w, mode) {
          var stem = w.length > 3 && /s$/.test(w) ? esc(w.replace(/e?s$/, "")) : esc(w);
          if (mode === "whole") return new RegExp("(^|[^a-z0-9])" + stem + "(e?s)?(?![a-z0-9])");
          if (mode === "prefix") return new RegExp("(^|[^a-z0-9])" + stem);
          return new RegExp(stem);
        }
        function scoreCard(card, words, mode) {
          var total = 0;
          for (var i = 0; i < words.length; i++) {
            var re = wordRe(words[i], mode), best = 0;
            for (var f in WEIGHTS) if (re.test(card._fields[f])) best = Math.max(best, WEIGHTS[f]);
            if (!best) return 0; // every word has to match somewhere
            total += best;
          }
          return total;
        }
        function rankAll(q) {
          var words = fold(q).split(/[^a-z0-9]+/).filter(Boolean);
          if (!words.length) return null;
          var modes = ["whole", "prefix", "any"];
          for (var m = 0; m < modes.length; m++) {
            var any = false;
            cards.forEach(function (c) { c._score = scoreCard(c, words, modes[m]); if (c._score) any = true; });
            if (any) return modes[m];
          }
          return "none";
        }

        function queryHit(haystack, q) {
          if (!q) return true;
          if (haystack.indexOf(q) !== -1) return true;
          if (q.length > 3 && q.charAt(q.length - 1) === "s" && haystack.indexOf(q.slice(0, -1)) !== -1) return true;
          return false;
        }

        function apply() {
          var visible = 0;
          var ranked = state.query ? rankAll(state.query) : null;
          cards.forEach(function (card) {
            // One misbehaving card must never abort filtering for the rest —
            // on a phone WebView a single throw here used to leave the whole
            // search looking dead.
            try {
              var okCategory = state.categories.length === 0 || state.categories.indexOf(card.getAttribute("data-category")) !== -1;
              var seasons = (card.getAttribute("data-season") || "").split(" ");
              var okSeason = state.seasons.length === 0 || seasons.some(function (s) { return state.seasons.indexOf(s) !== -1; });
              var okCuisine = state.cuisines.length === 0 || state.cuisines.indexOf(card.getAttribute("data-cuisine")) !== -1;
              var okQuery = ranked ? card._score > 0 : true;
              var okRating = state.rating === "all" || ratingOf(card) >= 5;
              var cardDiets = (card.getAttribute("data-diet") || "").split(" ");
              var okDiet = state.diets.every(function (d) { return cardDiets.indexOf(d) !== -1; });
              var show = okCategory && okSeason && okCuisine && okQuery && okRating && okDiet;
              card.hidden = !show;
              if (show) visible++;
            } catch (err) { /* keep this card visible rather than break search */ card.hidden = false; visible++; }
          });
          if (emptyEl) {
            emptyEl.hidden = visible !== 0;
            if (visible === 0) {
              emptyEl.textContent = state.query
                ? "No recipes match \u201C" + state.query + "\u201D yet — try a different search or clear the filters."
                : "No recipes match those filters — try clearing a filter or two.";
            }
          }
          if (countEl) {
            countEl.textContent = visible === cards.length
              ? visible + " recipes"
              : visible + " of " + cards.length + " recipes";
          }
          // Flag the searching state so result cards can spotlight their
          // "Add to planner" button (see the is-searching CSS).
          if (grid) grid.classList.toggle("is-searching", !!state.query);
          // Best matches first while searching; normal order again when the search is cleared.
          if (ranked) {
            cards.slice().sort(function (a, b) {
              return (b._score || 0) - (a._score || 0) || Number(a.getAttribute("data-order")) - Number(b.getAttribute("data-order"));
            }).forEach(function (c) { grid.appendChild(c); });
            state._ranked = true;
          } else if (state._ranked) {
            state._ranked = false;
            applySort();
          }
        }

        function wireGroup(id, attr, key, after) {
          var group = document.getElementById(id);
          group.addEventListener("click", function (e) {
            var btn = e.target.closest("button.chip");
            if (!btn) return;
            group.querySelectorAll("button.chip").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
            btn.setAttribute("aria-pressed", "true");
            state[key] = btn.getAttribute(attr);
            if (after) after();
            apply();
          });
        }

        // Multi-select groups (meal, season, cuisine): chips toggle
        // independently, and a card matches if it matches ANY selected value
        // in the group. Clicking the group's "all" chip clears the group;
        // an empty selection behaves the same as "all".
        function wireMulti(id, attr, key) {
          var group = document.getElementById(id);
          group.addEventListener("click", function (e) {
            var btn = e.target.closest("button.chip");
            if (!btn) return;
            var val = btn.getAttribute(attr);
            if (val === "all") {
              state[key] = [];
              group.querySelectorAll("button.chip").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
              btn.setAttribute("aria-pressed", "true");
            } else {
              var i = state[key].indexOf(val);
              if (i === -1) { state[key].push(val); btn.setAttribute("aria-pressed", "true"); }
              else { state[key].splice(i, 1); btn.setAttribute("aria-pressed", "false"); }
              var allBtn = group.querySelector('button.chip[' + attr + '="all"]');
              if (allBtn) allBtn.setAttribute("aria-pressed", String(state[key].length === 0));
            }
            apply();
          });
        }

        wireMulti("category-chips", "data-category", "categories");
        wireMulti("season-chips", "data-season", "seasons");
        wireMulti("cuisine-chips", "data-cuisine", "cuisines");

        // Dietary needs use the same toggle behaviour, but a card must
        // carry EVERY selected tag (gluten-free AND vegan, say) — the
        // apply() check above enforces that.
        wireMulti("diet-chips", "data-diet-need", "diets");
        wireGroup("sort-chips", "data-sort", "sort", applySort);
        wireGroup("rating-chips", "data-rating", "rating");

        var cuisineGroup = document.getElementById("cuisine-chips");
        var seen = {};
        var cuisines = [];
        cards.forEach(function (card) {
          var c = card.getAttribute("data-cuisine");
          if (c && !seen[c]) { seen[c] = true; cuisines.push(c); }
        });
        cuisines.sort();
        cuisines.forEach(function (c) {
          var b = document.createElement("button");
          b.className = "chip";
          b.setAttribute("data-cuisine", c);
          b.setAttribute("aria-pressed", "false");
          b.textContent = c;
          cuisineGroup.appendChild(b);
        });

        // Robust search wiring. The header box used to listen to "input"
        // only, registered near the end of this script with no guards: in a
        // mobile WebView (iOS especially, with a type="search" field) a
        // missed "input" event — or any earlier error — left typing with no
        // effect at all, which reads as "search is broken / no results".
        // Now: several events, full normalization (trim, lowercase, smart
        // quotes stripped, whitespace collapsed), every call guarded, plus
        // a light poll that catches any value change no event reported.
        function normalizeQuery(v) {
          return (v || "").toLowerCase()
            .replace(/[\u2018\u2019\u201C\u201D]/g, "'")
            .replace(/\s+/g, " ")
            .trim();
        }
        function syncSearch() {
          try {
            if (!searchInput) return;
            var q = normalizeQuery(searchInput.value);
            if (q === state.query) return;
            state.query = q;
            apply();
          } catch (err) { /* a failed sync must never break typing */ }
        }
        if (searchInput) {
          ["input", "keyup", "change", "search", "paste"].forEach(function (ev) {
            try { searchInput.addEventListener(ev, syncSearch); } catch (err) {}
          });
          var lastPolled = searchInput.value;
          setInterval(function () {
            try {
              if (document.activeElement === searchInput && searchInput.value !== lastPolled) {
                lastPolled = searchInput.value;
                syncSearch();
              }
            } catch (err) {}
          }, 350);
        }

        grid.addEventListener("click", function (e) {
          var btn = e.target.closest("button.toggle");
          if (!btn) return;
          // Look the recipe up from the card, not from the button's parent:
          // the extras script moves this button into a .card-actions wrapper
          // (with Shopping list / Add to planner), so the recipe is no longer
          // inside the button's parent and a parent-only lookup returns null.
          var card = btn.closest(".card");
          var recipe = card ? card.querySelector(".recipe") : null;
          if (!recipe) return;
          var open = recipe.hidden;
          recipe.hidden = !open;
          btn.setAttribute("aria-expanded", String(open));
          btn.textContent = open ? "Close the recipe" : "Read the full recipe";
        });

        // Interactive 5-star rating widgets (this visit only)
        function buildRateWidget(card) {
          var body = card.querySelector(".card-body");
          if (!body || body.querySelector(".rate-widget")) return;
          var toggleBtn = body.querySelector("button.toggle");
          var wrap = document.createElement("div");
          wrap.className = "rate-widget";
          var lab = document.createElement("span");
          lab.className = "rate-label";
          lab.textContent = "Rate this recipe:";
          wrap.appendChild(lab);
          var thanks = document.createElement("span");
          thanks.className = "rate-thanks";
          thanks.setAttribute("aria-live", "polite");
          for (var s = 1; s <= 5; s++) {
            (function (val) {
              var b = document.createElement("button");
              b.type = "button";
              b.textContent = "\u2605";
              b.setAttribute("aria-label", "Rate " + val + " out of 5 stars");
              b.setAttribute("data-star", String(val));
              b.addEventListener("click", function () {
                card.setAttribute("data-user-rating", String(val));
                wrap.querySelectorAll("button[data-star]").forEach(function (x) {
                  x.classList.toggle("on", Number(x.getAttribute("data-star")) <= val);
                });
                thanks.textContent = "You rated it " + val + "/5 \u2605";
                if (state.sort === "rated") applySort();
                apply();
              });
              wrap.appendChild(b);
            })(s);
          }
          wrap.appendChild(thanks);
          var existing = parseInt(card.getAttribute("data-user-rating") || "0", 10);
          if (existing) {
            wrap.querySelectorAll("button[data-star]").forEach(function (x) {
              x.classList.toggle("on", Number(x.getAttribute("data-star")) <= existing);
            });
          }
          if (toggleBtn) body.insertBefore(wrap, toggleBtn);
          else body.appendChild(wrap);
        }
        cards.forEach(buildRateWidget);

        // Cards added after load (the auto-added popular picks below) join the
        // same collection: search, filters, sort and rating all apply to them.
        window.__ssAddCards = function (newCards) {
          if (!newCards || !newCards.length) return;
          var nextOrder = cards.length;
          newCards.forEach(function (card) {
            card.setAttribute("data-order", String(nextOrder++));
            cards.push(card);
            var c = card.getAttribute("data-cuisine");
            if (c && !cuisineGroup.querySelector('button[data-cuisine="' + c + '"]')) {
              var b = document.createElement("button");
              b.className = "chip";
              b.setAttribute("data-cuisine", c);
              b.setAttribute("aria-pressed", "false");
              b.textContent = c;
              cuisineGroup.appendChild(b);
            }
            buildRateWidget(card);
          });
          applySort();
          apply();
        };

        apply();
      })();
    
