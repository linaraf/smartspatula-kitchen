// Contact form.
// GitHub Pages can't send email by itself, so set ONE of these:
//   FORM_ENDPOINT — a form service URL (e.g. a Formspree form). Messages arrive in your inbox,
//                   and visitors never see your email address.
//   CONTACT_EMAIL — fallback: opens the visitor's own email app with the message filled in.
var FORM_ENDPOINT = "";
var CONTACT_EMAIL = "";

(function () {
  var form = document.getElementById("contact-form");
  var status = document.getElementById("c-status");
  var send = document.getElementById("c-send");
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  function say(msg, kind) {
    status.textContent = msg;
    status.className = "form-status" + (kind ? " " + kind : "");
  }

  form.addEventListener("input", function (e) {
    if (e.target.getAttribute("aria-invalid") === "true") e.target.setAttribute("aria-invalid", "false");
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var bad = null;
    ["c-name", "c-email", "c-message"].forEach(function (id) {
      var el = document.getElementById(id);
      var ok = el.value.trim() !== "" && (el.type !== "email" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()));
      el.setAttribute("aria-invalid", ok ? "false" : "true");
      if (!ok && !bad) bad = el;
    });
    if (bad) { say("Please fill in your name, a valid email and a message.", "err"); bad.focus(); return; }
    if (form.elements["_gotcha"].value) return; // bot

    var data = {
      name: form.elements["name"].value.trim(),
      email: form.elements["email"].value.trim(),
      topic: form.elements["topic"].value,
      message: form.elements["message"].value.trim()
    };

    if (FORM_ENDPOINT) {
      send.disabled = true; say("Sending…");
      fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(data)
      }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        form.reset(); say("Thanks, " + data.name.split(" ")[0] + "! Your message is on its way.", "ok");
      }).catch(function () {
        say("Sorry, that didn't send. Please try again in a moment.", "err");
      }).then(function () { send.disabled = false; });
    } else if (CONTACT_EMAIL) {
      var body = data.message + "\n\n— " + data.name + " (" + data.email + ")";
      window.location.href = "mailto:" + CONTACT_EMAIL +
        "?subject=" + encodeURIComponent("[Smartspatula] " + data.topic) +
        "&body=" + encodeURIComponent(body);
      say("Your email app should open with the message ready to send.", "ok");
    } else {
      say("The contact form isn't connected yet — please check back soon.", "err");
    }
  });
})();
