/* Builds the review panel and wires it to the viewer. Plain browser script with
   no modules, so the same code runs inside a generated file and inside the demo.
   Selecting a finding lights the components and flows it concerns. */
(function (global) {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  const drawn = function (coverage) {
    return !coverage || !coverage.components || coverage.components.total + coverage.flows.total > 0;
  };

  function summary(counts, coverage) {
    if (!drawn(coverage)) return "Nothing to review yet.";
    const bits = [];
    if (counts.high) bits.push(counts.high + " high");
    if (counts.medium) bits.push(counts.medium + " medium");
    if (counts.low) bits.push(counts.low + " low");
    const found = bits.length ? bits.join(", ") : "Nothing to flag";
    if (!coverage) return found + "."; // a comparison counts what the change did, not what the drawing names
    const fc = coverage.framework;
    return found + ". Controls are named on " + coverage.named + "% of the elements" +
      (fc ? " and in " + fc.addressed.length + " of the " + fc.expected + " " + fc.label + " areas." : ".");
  }

  // the framework checklist, shown under the findings
  function coverageBlock(coverage) {
    const fc = coverage && coverage.framework;
    if (!fc) return "";
    const row = function (x, state, cls) {
      return "<tr" + cls + "><th scope=\"row\">" + esc(x.id) + "</th><td>" + esc(x.title) + "</td><td>" + state + "</td></tr>";
    };
    return '<table class="hn-cover"><caption>What a drawing can show of ' + esc(fc.label) + "</caption>" +
      fc.missing.map(function (m) { return row(m, "missing", ' class="hn-no"'); }).join("") +
      fc.addressed.map(function (a) { return row(a, "named", ""); }).join("") + "</table>";
  }

  // container: the element to fill. review: { findings, counts, coverage, clean },
  // where clean is the sentence to show when there is no finding.
  // api: a viewer returned by HisnViewer.init.
  function render(container, review, api) {
    const f = review.findings || [];
    const counts = review.counts || { high: 0, medium: 0, low: 0 };
    const coverage = review.coverage || null;
    const clean = !drawn(coverage)
      ? "Write a zone, two components in it and the flow between them, and the review of the drawing appears here."
      : review.clean || "Every place the rules look at names a control. That is about the drawing: it does not say the control is in place.";
    const open = container.getAttribute("data-open") === "1";

    let html =
      '<div class="hn-review-head" role="button" tabindex="0" aria-expanded="' + open + '">' +
      '<span class="hn-review-title">Review</span>' +
      '<span class="hn-review-sum">' + esc(summary(counts, coverage)) + "</span>" +
      '<span class="hn-fold">' + (open ? "Hide" : "Show") + "</span>" +
      "</div>";

    if (!f.length) {
      html += '<div class="hn-review-list"><p class="hn-clean">' + esc(clean) + "</p>" + coverageBlock(coverage) + "</div>";
    } else {
      html += '<div class="hn-review-list">';
      for (const item of f) {
        html +=
          '<div class="hn-finding" role="button" tabindex="0" data-finding="' + esc(item.id) + '">' +
          '<span class="hn-sev hn-sev-' + esc(item.severity) + '">' + esc(item.severity.charAt(0).toUpperCase() + item.severity.slice(1)) + "</span>" +
          '<div class="hn-finding-body">' +
          '<div class="hn-finding-t">' + esc(item.title) + "</div>" +
          '<div class="hn-finding-d">' + esc(item.detail) + "</div>" +
          '<div class="hn-finding-f">' + esc(item.fix) + "</div>" +
          "</div></div>";
      }
      html += coverageBlock(coverage) + "</div>";
    }
    container.innerHTML = html;
    container.setAttribute("data-open", open ? "1" : "0");

    const head = container.querySelector(".hn-review-head");
    const toggle = function () {
      const isOpen = container.getAttribute("data-open") === "1";
      container.setAttribute("data-open", isOpen ? "0" : "1");
      head.setAttribute("aria-expanded", String(!isOpen));
      const fold = container.querySelector(".hn-fold");
      if (fold) fold.textContent = isOpen ? "Show" : "Hide";
    };
    head.addEventListener("click", toggle);
    head.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });

    const byId = {};
    f.forEach(function (item) { byId[item.id] = item; });
    container.querySelectorAll(".hn-finding").forEach(function (el) {
      el.addEventListener("click", function () {
        const item = byId[el.getAttribute("data-finding")];
        if (!item || !api) return;
        const already = el.classList.contains("hn-picked");
        container.querySelectorAll(".hn-picked").forEach(function (x) { x.classList.remove("hn-picked"); });
        if (already) { api.clearFocus(); return; }
        el.classList.add("hn-picked");
        api.highlight(item.components, item.flows);
      });
      el.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); }
      });
    });
  }

  // every element any finding touches, so the drawing can mark them at rest
  function flagged(review) {
    const components = new Set(), flows = new Set();
    (review.findings || []).forEach(function (f) {
      (f.components || []).forEach(function (c) { components.add(c); });
      (f.flows || []).forEach(function (x) { flows.add(x); });
    });
    return { components: [...components], flows: [...flows] };
  }

  global.HisnReview = { render: render, flagged: flagged, summary: summary };
})(typeof window !== "undefined" ? window : this);
