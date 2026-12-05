// The only script on the front page: the preview drawer, the two arrow keys
// that move between editions, and a few lines that finish the section list.
// Everything else — filters, day navigation, the sources page, the section
// list itself — is a link the server answers or a popover the browser opens,
// so the paper still works with scripting off.
(function () {
  "use strict";
  var scrim = document.getElementById("preview");
  if (!scrim) return;

  var el = {
    byline: document.getElementById("pv-byline"),
    title: document.getElementById("pv-title"),
    image: document.getElementById("pv-image"),
    dek: document.getElementById("pv-dek"),
    read: document.getElementById("pv-read"),
    links: document.getElementById("pv-links")
  };
  var opener = null;

  function open(card) {
    var d = card.dataset;
    // The byline is cloned rather than rebuilt: it already carries the right
    // favicon and medium glyph, and duplicating that markup here would be one
    // more place to keep in step with the macro.
    var mark = card.querySelector(".byline");
    el.byline.innerHTML = mark ? mark.innerHTML : "";
    el.title.textContent = (card.querySelector(".hlt") || {}).textContent || "";
    el.dek.textContent = d.dek || "";
    el.dek.hidden = !d.dek;
    if (d.image) { el.image.src = d.image; el.image.hidden = false; }
    else { el.image.removeAttribute("src"); el.image.hidden = true; }
    el.read.href = d.read || "#";
    el.read.hidden = !d.read;
    // "Read the full text" for an article, "Watch it here" for a video: the
    // page behind the button holds the text or the player.
    el.read.textContent = d.cta || "Read the full text";
    // One button per chip in the byline — the discussion and the link for a
    // Hacker News story, the source alone for a feed. Read from the card, so
    // the source type's decision is made once, in the template.
    el.links.textContent = "";
    var chips = card.querySelectorAll(".byline a.src");
    for (var i = 0; i < chips.length; i++) {
      var a = document.createElement("a");
      a.className = "btn quiet";
      a.href = chips[i].href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      if (chips[i].title) a.title = chips[i].title;
      a.textContent = chips[i].textContent.trim() + " ↗";
      el.links.appendChild(a);
    }
    opener = card.querySelector(".pv-open");
    scrim.hidden = false;
    document.body.style.overflow = "hidden";
    document.querySelector(".drawer-close").focus();
  }

  function close() {
    scrim.hidden = true;
    document.body.style.overflow = "";
    if (opener) { opener.focus(); opener = null; }
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".pv-open");
    if (btn) {
      // The opener is the title link, whose href is the article itself. A
      // modifier click means "open it in a tab": leave that to the browser.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      open(btn.closest(".hl"));
      return;
    }
    // Clicking the scrim, or the ✕, closes. Clicking inside the drawer does not.
    if (e.target === scrim || e.target.closest(".drawer-close")) close();
  });

  // The section list (`#sections`), which a section head opens on a phone.
  // The browser opens and closes it; what it cannot know is which section
  // the reader is in, so the head that was tapped marks its own entry — and
  // owns aria-expanded, which the browser would otherwise infer — and a
  // choice closes the list and leaves focus on the head it jumped to rather
  // than on the one it left, now a screen or more away.
  var list = document.getElementById("sections");
  var head = null;
  if (list && list.showPopover) {
    var switches = document.querySelectorAll(".sec-switch");
    for (var i = 0; i < switches.length; i++) switches[i].setAttribute("aria-expanded", "false");

    document.addEventListener("click", function (e) {
      var btn = e.target.closest(".sec-switch");
      if (!btn) return;
      head = btn;
      var here = "#" + btn.closest("section").id;
      var links = list.querySelectorAll("a");
      for (var i = 0; i < links.length; i++) {
        if (links[i].getAttribute("href") === here) links[i].setAttribute("aria-current", "location");
        else links[i].removeAttribute("aria-current");
      }
    });

    list.addEventListener("toggle", function (e) {
      var open = e.newState === "open";
      if (head) head.setAttribute("aria-expanded", open ? "true" : "false");
      // Focus the reader's own entry, and bring it into view: on a day with
      // a dozen bands below the fold the list runs past its 80vh and scrolls,
      // and a reader in one of the last bands would otherwise open it on the
      // front page's columns, their entry and its focus ring out of sight.
      // preventScroll stays, so the page behind does not move; the list is
      // fixed, so scrollIntoView only scrolls the list itself.
      var mark = open && list.querySelector("[aria-current]");
      if (mark) {
        mark.focus({ preventScroll: true });
        mark.scrollIntoView({ block: "nearest" });
      }
    });

    // A tap outside closes the list, and that is all it should do. The
    // browser closes it on the way up and then lets the click land on
    // whatever was under the dimmed page — a headline, which opened the
    // preview drawer the reader never asked for. The list runs the width of
    // the screen from the top, so outside is anywhere below it.
    var dismissing = false;
    document.addEventListener("pointerdown", function (e) {
      dismissing = list.matches(":popover-open") &&
                   e.clientY > list.getBoundingClientRect().bottom;
    }, true);
    document.addEventListener("click", function (e) {
      if (!dismissing) return;
      dismissing = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);

    // Tab walks out of the list, past its last entry, into the page behind —
    // where Enter on a headline opened the drawer beneath a list still open
    // over it. Leaving the list by keyboard closes it, as a tap outside does.
    // Focus landing on the head that opened it is the browser's own toggle,
    // and that already closes it.
    list.addEventListener("focusout", function (e) {
      if (e.relatedTarget && !list.contains(e.relatedTarget) &&
          !e.relatedTarget.classList.contains("sec-switch") &&
          list.matches(":popover-open")) list.hidePopover();
    });

    // Turn a phone to landscape and the page is past the phone breakpoint,
    // where the list is display:none — open but invisible, swallowing taps.
    // Close it when the screen stops being a phone's.
    var phone = window.matchMedia && window.matchMedia("(max-width: 619px)");
    if (phone && phone.addEventListener) phone.addEventListener("change", function (m) {
      if (!m.matches && list.matches(":popover-open")) list.hidePopover();
    });

    // The link does the jump — it is a real #anchor — so all that is left is
    // to close the list and, once the page has moved, put focus where it went.
    list.addEventListener("click", function (e) {
      var a = e.target.closest("a");
      if (!a) return;
      list.hidePopover();
      // The id as written, not `a.hash`, which comes back percent-encoded: a
      // section named in Cyrillic would find no element and send focus to the
      // masthead, at the top of the page the reader just left.
      var to = document.getElementById(a.getAttribute("href").slice(1));
      var land = to ? to.querySelector(".sec-switch") : document.querySelector(".masthead a");
      if (land) setTimeout(function () { land.focus({ preventScroll: true }); }, 0);
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !scrim.hidden) return close();
    if (!scrim.hidden) return;
    // The arrows scroll a long section list; they do not turn the page.
    if (head && head.getAttribute("aria-expanded") === "true") return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var step = e.key === "ArrowLeft" ? "nav-prev"
             : e.key === "ArrowRight" ? "nav-next" : null;
    var link = step && document.getElementById(step);
    if (link) window.location.href = link.href;
  });
})();
