      // Extras: seasonal theme + snow + spotlight, the "Can't decide?"
      // helper, persistent favorites & ratings (this browser's storage),
      // per-recipe shopping lists, and NEW-badge expiry.
      (function () {
        var grid = document.getElementById("grid");
        if (!grid) return;
        var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        function slugify(t) { return (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&amp;/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
        function titleOf(card) { var h = card.querySelector("h2"); return h ? h.textContent.trim() : "Recipe"; }
        function keyOf(card) { return slugify(titleOf(card)); }

        /* ---------- storage (favorites & ratings live on this device) ---------- */
        var store = {
          get: function (k, d) { try { var v = window.localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
          set: function (k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
        };
        var favs = store.get("ss-favs-v1", []);
        var ratings = store.get("ss-ratings-v1", {});

        /* ---------- card decoration: favorites, shopping list, quick info ---------- */
        function ingredientsOf(card) {
          var seen = {}, out = [];
          card.querySelectorAll(".recipe ul li").forEach(function (li) {
            if (li.closest(".tips")) return;
            var t = li.textContent.replace(/\s+/g, " ").trim();
            if (t && !seen[t]) { seen[t] = true; out.push(t); }
          });
          return out;
        }
        function decorate(card) {
          if (card.getAttribute("data-ss-done")) return;
          card.setAttribute("data-ss-done", "1");
          var key = keyOf(card);
          var imgWrap = card.querySelector(".card-img");
          if (imgWrap && !imgWrap.querySelector(".fav-btn")) {
            var fb = document.createElement("button");
            fb.type = "button"; fb.className = "fav-btn"; fb.textContent = "\u2665";
            var isFav = favs.indexOf(key) !== -1;
            fb.setAttribute("aria-pressed", String(isFav));
            fb.setAttribute("aria-label", (isFav ? "Remove " : "Save ") + titleOf(card) + " as a favorite");
            fb.addEventListener("click", function () {
              var i = favs.indexOf(key);
              if (i === -1) favs.push(key); else favs.splice(i, 1);
              store.set("ss-favs-v1", favs);
              var now = favs.indexOf(key) !== -1;
              fb.setAttribute("aria-pressed", String(now));
              fb.setAttribute("aria-label", (now ? "Remove " : "Save ") + titleOf(card) + " as a favorite");
            });
            imgWrap.appendChild(fb);
          }
          var saved = ratings[key];
          if (saved) {
            card.setAttribute("data-user-rating", String(saved));
            var w = card.querySelector(".rate-widget");
            if (w) {
              w.querySelectorAll("button[data-star]").forEach(function (x) {
                x.classList.toggle("on", Number(x.getAttribute("data-star")) <= saved);
              });
              var th = w.querySelector(".rate-thanks");
              if (th) th.textContent = "You rated it " + saved + "/5 \u2605";
            }
          }
          if (!card.querySelector(".quick-info")) {
            var meta = card.querySelector(".meta");
            if (meta) {
              var time = "30 min";
              var sp = meta.querySelector("span");
              if (sp) time = sp.textContent.replace("\u23F1", "").trim() || time;
              var cat = card.getAttribute("data-category") || "mains";
              var serves = { breakfast: "Serves 2", mains: "Serves 4", soups: "Serves 4", snacks: "Serves 4", desserts: "Makes 6", drinks: "Makes 2" }[cat] || "Serves 4";
              var steps = card.querySelectorAll(".recipe ol li").length;
              var diff = steps <= 5 ? "Easy" : steps <= 9 ? "Medium" : "Involved";
              var qi = document.createElement("p");
              qi.className = "quick-info";
              qi.textContent = "\u23F1 " + time + " \u00B7 " + serves + " \u00B7 " + diff;
              meta.parentNode.insertBefore(qi, meta.nextSibling);
            }
          }
          var metaEl = card.querySelector(".meta");
          if (metaEl && card.querySelector(".quick-info")) {
            metaEl.querySelectorAll("span").forEach(function (sp) {
              var t = sp.textContent.trim();
              if (t.indexOf("\u23F1") === 0 || /^(Makes|Serves)\b/.test(t)) sp.remove();
            });
            if (!metaEl.querySelector("span")) metaEl.remove();
          }
          if (!card.querySelector(".diet-line")) {
            var diets = (card.getAttribute("data-diet") || "").split(" ").filter(function (x) { return x; });
            if (diets.length) {
              var labels = [];
              if (diets.indexOf("glutenfree") !== -1) labels.push("Gluten-free");
              if (diets.indexOf("dairyfree") !== -1) labels.push("Dairy-free");
              if (diets.indexOf("vegan") !== -1) labels.push("Vegan");
              else if (diets.indexOf("vegetarian") !== -1) labels.push("Vegetarian");
              else if (diets.indexOf("nomeat") !== -1) labels.push("No meat");
              var dl = document.createElement("p");
              dl.className = "diet-line";
              dl.textContent = labels.join(" · ");
              var anchor = card.querySelector(".quick-info") || card.querySelector(".meta");
              if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(dl, anchor.nextSibling);
            }
          }
          var toggleBtn = card.querySelector("button.toggle");
          if (toggleBtn && !card.querySelector(".shop-btn")) {
            var actions = document.createElement("div");
            actions.className = "card-actions";
            toggleBtn.parentNode.insertBefore(actions, toggleBtn);
            actions.appendChild(toggleBtn);
            var sb = document.createElement("button");
            sb.type = "button"; sb.className = "shop-btn"; sb.textContent = "Shopping list";
            sb.addEventListener("click", function () { openShop(card); });
            actions.appendChild(sb);
          }
          if (toggleBtn && !card.querySelector(".plan-btn")) {
            var act = card.querySelector(".card-actions") || toggleBtn.parentNode;
            var pb = document.createElement("button");
            pb.type = "button"; pb.className = "shop-btn plan-btn"; pb.textContent = "Add to planner";
            pb.addEventListener("click", function () { openPlanPicker(card); });
            act.appendChild(pb);
            var recipeBox = card.querySelector(".recipe");
            if (recipeBox) {
              var pb2 = document.createElement("button");
              pb2.type = "button"; pb2.className = "shop-btn plan-btn"; pb2.textContent = "Add to planner";
              pb2.addEventListener("click", function () { openPlanPicker(card); });
              recipeBox.appendChild(pb2);
            }
          }
          var added = card.getAttribute("data-added");
          if (added) {
            var days = (Date.now() - new Date(added + "T12:00:00").getTime()) / 86400000;
            if (days > 7) { var nb = card.querySelector(".new-badge"); if (nb) nb.remove(); }
          }
        }
        function allCards() { return Array.prototype.slice.call(grid.querySelectorAll(".card")); }
        allCards().forEach(decorate);
        new MutationObserver(function (muts) {
          muts.forEach(function (mu) {
            mu.addedNodes.forEach(function (n) {
              if (n.nodeType === 1 && n.classList && n.classList.contains("card")) decorate(n);
            });
          });
        }).observe(grid, { childList: true });

        grid.addEventListener("click", function (e) {
          var b = e.target.closest(".rate-widget button[data-star]");
          if (!b) return;
          var card = b.closest(".card");
          setTimeout(function () {
            var v = parseInt(card.getAttribute("data-user-rating") || "0", 10);
            if (v) { ratings[keyOf(card)] = v; store.set("ss-ratings-v1", ratings); }
          }, 0);
        });

        /* ---------- shopping list modal ---------- */
        var modal = document.getElementById("shop-modal");
        var shopList = document.getElementById("shop-list");
        var shopTitle = document.getElementById("shop-title");
        var shopStatus = document.getElementById("shop-status");
        var currentItems = [], currentTitle = "";
        // Plain Amazon search link per ingredient (no affiliate tag — the
        // shop has no Amazon affiliate/storefront account yet; re-point
        // these later). The term strips amounts, units and prep notes so
        // the search lands on the ingredient itself.
        function amazonTerm(t) {
          var s = t.toLowerCase().replace(/\([^)]*\)/g, " ");
          s = s.replace(/^\s*[a-z][a-z &+'/-]{1,30}:\s+/, "").split(",")[0];
          var dropWords = { a: 1, an: 1, about: 1, approx: 1, cup: 1, cups: 1, tbsp: 1, tablespoons: 1, tablespoon: 1, tsp: 1, teaspoons: 1, teaspoon: 1, oz: 1, ounces: 1, ounce: 1, lb: 1, lbs: 1, pounds: 1, pound: 1, g: 1, kg: 1, ml: 1, l: 1, litres: 1, liters: 1, litre: 1, liter: 1, can: 1, cans: 1, tin: 1, tins: 1, cloves: 1, slices: 1, strips: 1, sheets: 1, heads: 1, bunches: 1, stalks: 1, sprigs: 1, pieces: 1, pinches: 1, pinch: 1, dashes: 1, dash: 1, handfuls: 1, scoops: 1, shots: 1, x: 1, of: 1, juice: 1, zest: 1, fresh: 1, large: 1, medium: 1, small: 1, whole: 1, splash: 1 };
          var toks = s.split(/\s+/).filter(function (w) { return w; });
          while (toks.length) {
            var w = toks[0].replace(/[^a-z0-9¼½¾⅓⅔⅛⅜⅝⅞./]/g, "");
            if (!w || dropWords[w] || /^[\d¼½¾⅓⅔⅛⅜⅝⅞]+([./]\d+)?[a-z]{0,2}$/.test(w)) toks.shift();
            else break;
          }
          var out = toks.join(" ").trim();
          return out || t;
        }
        function showShopList(title, items) {
          currentTitle = title;
          currentItems = items;
          shopTitle.textContent = "Shopping list — " + currentTitle;
          shopList.innerHTML = "";
          currentItems.forEach(function (t) {
            var li = document.createElement("li");
            var name = document.createElement("span");
            name.textContent = t;
            li.appendChild(name);
            var q = amazonTerm(t);
            if (q) {
              var a = document.createElement("a");
              a.className = "shop-amz";
              a.href = "https://www.amazon.com/s?k=" + encodeURIComponent(q);
              a.target = "_blank";
              a.rel = "noopener";
              a.textContent = "Amazon";
              a.setAttribute("aria-label", "Shop for " + q + " on Amazon");
              li.appendChild(a);
            }
            shopList.appendChild(li);
          });
          shopStatus.textContent = currentItems.length ? "" : "No ingredients listed for this one.";
          modal.hidden = false;
        }
        function openShop(card) { showShopList(titleOf(card), ingredientsOf(card)); }
        function closeShop() { modal.hidden = true; }
        document.getElementById("shop-close").addEventListener("click", closeShop);
        modal.addEventListener("click", function (e) { if (e.target === modal) closeShop(); });
        document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeShop(); });
        document.getElementById("shop-copy").addEventListener("click", function () {
          var text = "Shopping list — " + currentTitle + "\n" + currentItems.map(function (t) { return "\u2022 " + t; }).join("\n");
          function done() { shopStatus.textContent = "Copied — paste it anywhere."; }
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done, function () { fallback(); });
          } else fallback();
          function fallback() {
            var ta = document.createElement("textarea");
            ta.value = text; document.body.appendChild(ta); ta.select();
            try { document.execCommand("copy"); done(); } catch (e) { shopStatus.textContent = "Copy didn't work here — the list is on screen to note down."; }
            ta.remove();
          }
        });

        /* ---------- shared: go to a card ---------- */
        function openRecipe(card) {
          var r = card.querySelector(".recipe");
          var t = card.querySelector("button.toggle");
          if (r && r.hidden && t) t.click();
        }
        function clearAllFilters() {
          ["category-chips|data-category", "season-chips|data-season", "cuisine-chips|data-cuisine", "diet-chips|data-diet-need"].forEach(function (p) {
            var parts = p.split("|");
            var b = document.querySelector("#" + parts[0] + " button.chip[" + parts[1] + '="all"]');
            if (b && b.getAttribute("aria-pressed") !== "true") b.click();
          });
          var s = document.getElementById("search");
          if (s && s.value) { s.value = ""; s.dispatchEvent(new Event("input", { bubbles: true })); }
          setMood(null);
        }
        function pageOf(card) { var a = card.querySelector("h2 a"); return a ? a.getAttribute("href") : null; }
        // A copy of the card's cover (designed cover or the owner's photo) for other spots on the page.
        function coverOf(card) {
          // Unsplash photos travel with their photographer credit (links become plain text inside buttons)
          var wrap = card.querySelector(".card-img .photo-wrap");
          if (wrap) {
            var w = wrap.cloneNode(true), tags = w.querySelector(".photo-tags");
            if (tags) { var names = Array.prototype.map.call(tags.querySelectorAll(".photo-tag"), function (t) { return t.textContent; }); tags.innerHTML = '<span class="photo-tag">' + names.join(" / ").replace(/</g, "&lt;") + "</span>"; }
            return w;
          }
          var c = card.querySelector(".card-img .cover, .card-img .own-photo");
          var n = c ? c.cloneNode(true) : document.createElement("span");
          if (n.tagName === "IMG") n.loading = "lazy";
          return n;
        }
        function goToCard(card) {
          var href = pageOf(card);
          if (href) { window.location.href = href; return; }
          if (card.hidden) clearAllFilters();
          setTimeout(function () {
            card.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
            openRecipe(card);
            card.classList.add("pick-flash");
            setTimeout(function () { card.classList.remove("pick-flash"); }, 2600);
          }, 60);
        }

        /* ---------- Back to top (after a pick jumps you down) ---------- */
        var backTop = document.getElementById("back-top");
        if (backTop) {
          backTop.addEventListener("click", function () {
            window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
            var h = document.querySelector(".controls h1");
            if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
          });
        }

        /* ---------- Can't decide: surprise + mood + fridge ---------- */
        var statusEl = document.getElementById("decide-status");
        var currentMood = null;
        var MOODS = {
          sweet: function (c) {
            return c.getAttribute("data-category") === "desserts" ||
              /chocolate|cocoa|caramel|fudge|brownie|cookie|cake|pudding|tiramisu|cheesecake/.test((c.getAttribute("data-search") || "") + " " + titleOf(c).toLowerCase());
          },
          cozy: function (c) {
            var cat = c.getAttribute("data-category");
            var seas = c.getAttribute("data-season") || "";
            return cat === "soups" || ((seas.indexOf("fall") !== -1 || seas.indexOf("winter") !== -1) && cat === "mains");
          },
          light: function (c) {
            return /salad|ceviche|spring roll|smoothie|nice cream|yogurt|acai|açaí|gazpacho|salsa|slaw/.test(((c.getAttribute("data-search") || "") + " " + titleOf(c)).toLowerCase());
          },
          quick: function (c) {
            var meta = c.querySelector(".quick-info") || c.querySelector(".meta");
            var t = meta ? meta.textContent.toLowerCase() : "";
            if (/overnight|proof|ferment|hrs|hours|days|week|chill/.test(t) && !/min/.test(t)) return false;
            var m = t.match(/(\d+)\s*min/);
            return m ? Number(m[1]) <= 30 : /under 10|5-minute|5 minute/.test(t);
          }
        };
        function moodPool() { return allCards().filter(function (c) { return MOODS[currentMood](c); }); }
        function applyMood() {
          // Guarded: the mood helper shares the page (and the cards' hidden
          // flags) with the main search, so a mood error must never be able
          // to interfere with searching.
          try {
            if (!currentMood || !MOODS[currentMood]) return;
            allCards().forEach(function (c) { if (!MOODS[currentMood](c)) c.hidden = true; });
          } catch (err) {}
        }
        function setMood(m) {
          currentMood = m;
          document.querySelectorAll("#mood-chips .chip").forEach(function (ch) {
            ch.setAttribute("aria-pressed", String(ch.getAttribute("data-mood") === m));
          });
          document.getElementById("mood-pick").hidden = !m;
          if (!m) statusEl.textContent = "";
        }
        function shufflePick(pool, label) {
          if (!pool.length) { statusEl.textContent = "Nothing matches right now — try clearing a filter or two."; return; }
          var winner = pool[Math.floor(Math.random() * pool.length)];
          if (reduced || pool.length === 1) {
            statusEl.textContent = label + ": " + titleOf(winner);
            goToCard(winner);
            return;
          }
          var ticks = 0, prev = null;
          statusEl.textContent = "Picking…";
          var iv = setInterval(function () {
            if (prev) prev.classList.remove("spin-candidate");
            prev = pool[Math.floor(Math.random() * pool.length)];
            prev.classList.add("spin-candidate");
            statusEl.textContent = "Picking… " + titleOf(prev);
            ticks++;
            if (ticks >= 12) {
              clearInterval(iv);
              if (prev) prev.classList.remove("spin-candidate");
              statusEl.textContent = label + ": " + titleOf(winner);
              goToCard(winner);
            }
          }, 85);
        }
        document.getElementById("surprise-btn").addEventListener("click", function () {
          var visible = allCards().filter(function (c) { return !c.hidden; });
          shufflePick(visible.length ? visible : allCards(), "Tonight you're making");
        });
        document.getElementById("mood-chips").addEventListener("click", function (e) {
          var btn = e.target.closest("button.chip");
          if (!btn) return;
          var m = btn.getAttribute("data-mood");
          if (currentMood === m) {
            setMood(null);
            var s = document.getElementById("search");
            if (s) s.dispatchEvent(new Event("input", { bubbles: true }));
            return;
          }
          setMood(m);
          var s2 = document.getElementById("search");
          if (s2) s2.dispatchEvent(new Event("input", { bubbles: true }));
          setTimeout(function () {
            applyMood();
            var n = moodPool().filter(function (c) { return !c.hidden; }).length;
            statusEl.textContent = n + (n === 1 ? " recipe fits" : " recipes fit") + " that mood — want me to pick one?";
          }, 20);
        });
        document.getElementById("mood-pick").addEventListener("click", function () {
          if (!currentMood) return;
          var pool = moodPool().filter(function (c) { return !c.hidden; });
          shufflePick(pool.length ? pool : moodPool(), "In that mood, try");
        });
        var controls = document.querySelector(".controls");
        if (controls) controls.addEventListener("click", function () { setTimeout(applyMood, 15); });
        var searchEl = document.getElementById("search");
        if (searchEl) searchEl.addEventListener("input", function () { setTimeout(applyMood, 15); });

        document.getElementById("fridge-form").addEventListener("submit", function (e) {
          e.preventDefault();
          var raw = document.getElementById("fridge-input").value.toLowerCase();
          var terms = raw.split(/[,&]/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length >= 3; });
          var box = document.getElementById("fridge-results");
          box.innerHTML = "";
          if (!terms.length) {
            box.innerHTML = "<p class=\"decide-status\">Type a few ingredients, separated by commas — like eggs, spinach, feta.</p>";
            return;
          }
          var scored = [];
          allCards().forEach(function (c) {
            if (c.hidden) return; // fridge matches respect the active filters, dietary included
            var text = ingredientsOf(c).join(" ").toLowerCase();
            if (!text) text = c.textContent.toLowerCase();
            // whole words only, plural optional: "pea" matches peas, not peanut or chickpeas
            var hits = terms.filter(function (t) {
              var stem = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
              if (t.length > 3) stem = stem.replace(/e?s$/, "");
              return new RegExp("(^|[^a-z])" + stem + "(e?s)?(?![a-z])").test(text);
            });
            if (hits.length) scored.push({ card: c, hits: hits });
          });
          scored.sort(function (a, b) { return b.hits.length - a.hits.length; });
          if (!scored.length) {
            box.innerHTML = "<p class=\"decide-status\">No matches for those among the recipes currently shown — try broader words like egg, chicken, rice or tomato, or clear a filter or two.</p>";
            return;
          }
          scored.slice(0, 6).forEach(function (r) {
            var b = document.createElement("button");
            b.type = "button"; b.className = "fridge-hit";
            b.innerHTML = "";
            var strong = document.createElement("strong");
            strong.textContent = titleOf(r.card) + " — uses " + r.hits.length + " of yours";
            var em = document.createElement("em");
            em.textContent = r.hits.join(", ");
            b.appendChild(strong); b.appendChild(em);
            b.addEventListener("click", function () { goToCard(r.card); });
            box.appendChild(b);
          });
        });

        /* ---------- weekly planner (saved on this device, like favorites) ---------- */
        var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
        var DAYSHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
        var planner = store.get("ss-planner-v1", {});
        var planModal = document.getElementById("plan-modal");

        function planCardMap() {
          var map = {};
          allCards().forEach(function (c) { map[keyOf(c)] = c; });
          return map;
        }
        function savePlanner() { store.set("ss-planner-v1", planner); }

        function renderPlanner() {
          var week = document.getElementById("plan-week");
          if (!week) return;
          var map = planCardMap();
          week.innerHTML = "";
          DAYS.forEach(function (d, di) {
            var col = document.createElement("div");
            col.className = "plan-day";
            var nm = document.createElement("div");
            nm.className = "plan-day-name";
            nm.textContent = d;
            col.appendChild(nm);
            var keys = (planner[di] || []).filter(function (k) { return map[k]; });
            if (planner[di] && keys.length !== planner[di].length) { planner[di] = keys; savePlanner(); }
            if (!keys.length) {
              var em = document.createElement("span");
              em.className = "plan-empty";
              em.textContent = "Nothing planned";
              col.appendChild(em);
            }
            keys.forEach(function (k) {
              var card = map[k];
              var row = document.createElement("div");
              row.className = "plan-entry";
              var jump = document.createElement("button");
              jump.type = "button"; jump.className = "plan-jump"; jump.textContent = titleOf(card);
              jump.addEventListener("click", function () { goToCard(card); });
              var rm = document.createElement("button");
              rm.type = "button"; rm.className = "plan-remove"; rm.textContent = "\u00D7";
              rm.setAttribute("aria-label", "Remove " + titleOf(card) + " from " + d);
              rm.addEventListener("click", function () {
                planner[di] = (planner[di] || []).filter(function (x) { return x !== k; });
                savePlanner();
                renderPlanner();
              });
              row.appendChild(jump);
              row.appendChild(rm);
              col.appendChild(row);
            });
            // Day-first flow: every day carries its own "Add a recipe"
            // button, and the day itself is clickable too — both open the
            // recipe picker for that day. Entries keep their own buttons
            // (jump to the recipe / remove), which stop propagation so a
            // tap on them never also opens the picker.
            var addBtn = document.createElement("button");
            addBtn.type = "button"; addBtn.className = "plan-add-btn"; addBtn.textContent = "+ Add a recipe";
            addBtn.setAttribute("aria-label", "Add a recipe to " + d);
            addBtn.addEventListener("click", function (e) {
              e.stopPropagation();
              openRecipePicker(di);
            });
            col.appendChild(addBtn);
            col.addEventListener("click", function (e) {
              if (e.target.closest(".plan-entry") || e.target.closest(".plan-add-btn")) return;
              openRecipePicker(di);
            });
            week.appendChild(col);
          });
        }

        function closePlan() { if (planModal) planModal.hidden = true; }
        function openPlanPicker(card) {
          if (!planModal) return;
          var key = keyOf(card);
          document.getElementById("plan-sub").textContent = titleOf(card) + " — pick a day:";
          var box = document.getElementById("plan-days");
          box.innerHTML = "";
          var map = planCardMap();
          DAYS.forEach(function (d, di) {
            var b = document.createElement("button");
            b.type = "button"; b.className = "plan-day-btn";
            var strong = document.createElement("strong");
            strong.textContent = d;
            var occ = document.createElement("span");
            occ.className = "occ";
            var planned = planner[di] || [];
            if (planned.indexOf(key) !== -1) occ.textContent = "Already planned";
            else if (planned.length) occ.textContent = planned.map(function (k) { return map[k] ? titleOf(map[k]) : ""; }).filter(Boolean).join(" · ");
            else occ.textContent = "Free";
            b.appendChild(strong);
            b.appendChild(occ);
            b.addEventListener("click", function () {
              if (!planner[di]) planner[di] = [];
              if (planner[di].indexOf(key) === -1) planner[di].push(key);
              savePlanner();
              closePlan();
              renderPlanner();
              var st = document.getElementById("plan-status");
              if (st) st.textContent = titleOf(card) + " added to " + d + ".";
              var btns = card.querySelectorAll(".plan-btn");
              btns.forEach(function (x) { x.textContent = "Added to " + DAYSHORT[di] + " \u2713"; });
              setTimeout(function () { btns.forEach(function (x) { x.textContent = "Add to planner"; }); }, 2200);
            });
            box.appendChild(b);
          });
          planModal.hidden = false;
        }
        if (planModal) {
          document.getElementById("plan-close").addEventListener("click", closePlan);
          planModal.addEventListener("click", function (e) { if (e.target === planModal) closePlan(); });
          document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePlan(); });
        }

        /* ---------- day-first recipe picker (tap a day, pick a recipe) ----------
           The mirror image of openPlanPicker: instead of starting from a
           recipe and choosing a day, the visitor starts from a day and
           chooses a recipe. Entries land in the same planner store, so
           removal, the combined shopping list and on-device persistence
           behave identically whichever way a recipe was added. */
        var pickerModal = document.getElementById("picker-modal");
        var pickerSearch = document.getElementById("picker-search");
        var pickerList = document.getElementById("picker-list");
        var pickerEmpty = document.getElementById("picker-empty");
        var pickerDay = 0;
        var pickerBuilt = false;

        function pickerHaystack(card) {
          return (titleOf(card) + " " + (card.getAttribute("data-search") || "") + " " + ingredientsOf(card).join(" ")).toLowerCase();
        }
        function buildPickerList() {
          if (!pickerList) return;
          pickerList.innerHTML = "";
          allCards().forEach(function (card) {
            var item = document.createElement("button");
            item.type = "button"; item.className = "picker-item";
            item.setAttribute("data-key", keyOf(card));
            item.setAttribute("data-hay", pickerHaystack(card));
            var thumb = document.createElement("span");
            thumb.className = "picker-thumb";
            thumb.appendChild(coverOf(card));
            item.appendChild(thumb);
            var txt = document.createElement("span");
            txt.className = "picker-text";
            var ttl = document.createElement("span");
            ttl.className = "picker-title"; ttl.textContent = titleOf(card);
            txt.appendChild(ttl);
            var qi = card.querySelector(".quick-info");
            if (qi) {
              var meta = document.createElement("span");
              meta.className = "picker-meta"; meta.textContent = qi.textContent;
              txt.appendChild(meta);
            }
            item.appendChild(txt);
            var done = document.createElement("span");
            done.className = "picker-done"; done.hidden = true; done.textContent = "Planned ✓";
            item.appendChild(done);
            item.addEventListener("click", function () { addFromPicker(card); });
            pickerList.appendChild(item);
          });
          pickerBuilt = true;
        }
        function refreshPicker() {
          if (!pickerList) return;
          var q = pickerSearch ? pickerSearch.value.trim().toLowerCase() : "";
          var planned = planner[pickerDay] || [];
          var shown = 0;
          pickerList.querySelectorAll(".picker-item").forEach(function (item) {
            var match = !q || item.getAttribute("data-hay").indexOf(q) !== -1;
            item.hidden = !match;
            if (match) shown++;
            var done = item.querySelector(".picker-done");
            if (done) done.hidden = planned.indexOf(item.getAttribute("data-key")) === -1;
          });
          if (pickerEmpty) pickerEmpty.hidden = shown !== 0;
        }
        function filterPicker() { refreshPicker(); }
        function openRecipePicker(di) {
          if (!pickerModal) return;
          pickerDay = di;
          if (!pickerBuilt) buildPickerList();
          var titleEl = document.getElementById("picker-title");
          if (titleEl) titleEl.textContent = "Add to " + DAYS[di];
          var subEl = document.getElementById("picker-sub");
          if (subEl) subEl.textContent = "Tap a recipe to plan it for " + DAYS[di] + ".";
          if (pickerSearch) pickerSearch.value = "";
          refreshPicker();
          pickerModal.hidden = false;
          if (pickerSearch) setTimeout(function () { try { pickerSearch.focus({ preventScroll: true }); } catch (e) {} }, 60);
        }
        function closePicker() { if (pickerModal) pickerModal.hidden = true; }
        function addFromPicker(card) {
          var key = keyOf(card);
          if (!planner[pickerDay]) planner[pickerDay] = [];
          var already = planner[pickerDay].indexOf(key) !== -1;
          if (!already) planner[pickerDay].push(key);
          savePlanner();
          closePicker();
          renderPlanner();
          var st = document.getElementById("plan-status");
          if (st) st.textContent = already
            ? titleOf(card) + " is already planned for " + DAYS[pickerDay] + "."
            : titleOf(card) + " added to " + DAYS[pickerDay] + ".";
        }
        if (pickerModal) {
          document.getElementById("picker-close").addEventListener("click", closePicker);
          pickerModal.addEventListener("click", function (e) { if (e.target === pickerModal) closePicker(); });
          document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePicker(); });
          if (pickerSearch) {
            ["input", "keyup", "change", "search"].forEach(function (ev) {
              pickerSearch.addEventListener(ev, filterPicker);
            });
          }
        }
        var planBuild = document.getElementById("plan-build");
        if (planBuild) planBuild.addEventListener("click", function () {
          var map = planCardMap();
          var seen = {}, items = [], used = 0;
          DAYS.forEach(function (d, di) {
            (planner[di] || []).forEach(function (k) {
              var card = map[k];
              if (!card) return;
              used++;
              ingredientsOf(card).forEach(function (t) { if (!seen[t]) { seen[t] = true; items.push(t); } });
            });
          });
          var st = document.getElementById("plan-status");
          if (!used) { if (st) st.textContent = "Your week is empty — add a recipe or two first."; return; }
          if (st) st.textContent = "";
          showShopList("This week's plan (" + used + (used === 1 ? " recipe" : " recipes") + ")", items);
        });
        var planClear = document.getElementById("plan-clear");
        if (planClear) planClear.addEventListener("click", function () {
          planner = {};
          savePlanner();
          renderPlanner();
          var st = document.getElementById("plan-status");
          if (st) st.textContent = "Week cleared.";
        });
        renderPlanner();

        /* ---------- tonight's recipe: one pick per day, rotating through the whole collection ---------- */
        var tonightSec = document.getElementById("tonight");
        if (tonightSec) {
          var tcards = allCards();
          if (tcards.length) {
            var tnow = new Date();
            var dayNum = Math.floor(Date.UTC(tnow.getFullYear(), tnow.getMonth(), tnow.getDate()) / 86400000);
            var tpick = tcards[((dayNum % tcards.length) + tcards.length) % tcards.length];
            var tMedia = document.getElementById("tonight-media");
            if (tMedia) { tMedia.appendChild(coverOf(tpick)); if (pageOf(tpick)) tMedia.href = pageOf(tpick); }
            document.getElementById("tonight-title").textContent = titleOf(tpick);
            var tqi = tpick.querySelector(".quick-info");
            document.getElementById("tonight-info").textContent = tqi ? tqi.textContent : "";
            var thook = tpick.querySelector(".hook");
            document.getElementById("tonight-hook").textContent = thook ? thook.textContent : "";
            document.getElementById("tonight-date").textContent = tnow.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
            document.getElementById("tonight-open").addEventListener("click", function () { goToCard(tpick); });
            document.getElementById("tonight-plan").addEventListener("click", function () { openPlanPicker(tpick); });
            tonightSec.hidden = false;
          }
        }

        /* ---------- seasonal theme, spotlight & snow ---------- */
        var now = new Date(), month = now.getMonth() + 1, day = now.getDate();
        var theme = "autumn";
        if (month === 12 || month === 1 || month === 2 || (month === 11 && day >= 15)) theme = "winter";
        else if (month >= 3 && month <= 5) theme = "spring";
        else if (month >= 6 && month <= 8) theme = "summer";
        document.documentElement.setAttribute("data-season", theme);

        var SPOT = {
          winter: { title: "Winter warmers", sub: "Hot chocolates, spiced lattes and cozy drinks for cold evenings.",
            test: function (c) { return (c.getAttribute("data-season") || "").indexOf("winter") !== -1 &&
              !/spritz|aperol|iced/.test(titleOf(c).toLowerCase()) &&
              (c.getAttribute("data-category") === "drinks" || /hot chocolate|cocoa|chai|latte|mocha|cider|glögg|eggnog|mulled/.test(titleOf(c).toLowerCase())); } },
          spring: { title: "Spring fresh", sub: "Bright, green and just-picked — the season's lightest plates.",
            test: function (c) { return (c.getAttribute("data-season") || "").indexOf("spring") !== -1 &&
              /salad|spring|lemon|asparagus|pea|herb/.test(((c.getAttribute("data-search") || "") + titleOf(c)).toLowerCase()); } },
          summer: { title: "Summer favorites", sub: "Cold drinks, salads and no-fuss plates for long evenings.",
            test: function (c) { return (c.getAttribute("data-season") || "").indexOf("summer") !== -1 &&
              (c.getAttribute("data-category") === "drinks" || /salad|ceviche|grill|taco|smoothie/.test(titleOf(c).toLowerCase())); } },
          autumn: { title: "Autumn comforts", sub: "Soups, bakes and slow things — fall on a plate.",
            test: function (c) { return (c.getAttribute("data-season") || "").indexOf("fall") !== -1 &&
              (c.getAttribute("data-category") === "soups" || /soup|stew|bake|roast|curry|pie/.test(titleOf(c).toLowerCase())); } }
        };
        var spot = document.getElementById("spotlight");
        var cfg = SPOT[theme];
        var picks = allCards().filter(cfg.test).slice(0, 4);
        if (picks.length >= 2) {
          document.getElementById("spotlight-title").textContent = cfg.title + " — seasonal spotlight";
          document.getElementById("spotlight-sub").textContent = cfg.sub;
          var row = document.getElementById("spotlight-row");
          picks.forEach(function (c) {
            var b = document.createElement("button");
            b.type = "button"; b.className = "spot-item";
            var cv = document.createElement("span"); cv.className = "spot-cover"; cv.appendChild(coverOf(c)); b.appendChild(cv);
            var s = document.createElement("span"); s.textContent = titleOf(c); b.appendChild(s);
            b.addEventListener("click", function () { goToCard(c); });
            row.appendChild(b);
          });
          spot.hidden = false;
        }

      })();
    
