/* Phoenix Travel: "Start Planning" questionnaire.
   Opens a dialog from any [data-plan-open] button and sends answers to Formspree.
   Set FORMSPREE_ID to the form ID from formspree.io (the part after /f/).
   Until it is set, Submit opens an email with the same answers instead. */
(function () {
  'use strict';

  var FORMSPREE_ID = 'YOUR_FORM_ID';
  var EMAIL = 'key.phoeniixtravel@gmail.com';
  var configured = /^[A-Za-z0-9]{6,}$/.test(FORMSPREE_ID) && FORMSPREE_ID !== 'YOUR_FORM_ID';

  function $(id) { return document.getElementById(id); }

  function init() {
    var dlg = $('plan-dlg'), form = $('plan-form');
    if (!dlg || !form) return;
    var status = $('plan-status'), done = $('plan-done'), submit = $('plan-submit');
    var opener = null;

    function open(e) {
      if (e) e.preventDefault();
      opener = document.activeElement;
      var from = $('pf-from');
      if (from && !from.value) { try { from.value = localStorage.getItem('td-from') || ''; } catch (x) { /* private mode */ } }
      form.hidden = false; done.hidden = true; status.textContent = '';
      if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
      $('pf-name').focus();
    }
    function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }

    Array.prototype.forEach.call(document.querySelectorAll('[data-plan-open]'), function (b) { b.addEventListener('click', open); });
    Array.prototype.forEach.call(dlg.querySelectorAll('[data-plan-close]'), function (b) { b.addEventListener('click', close); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    dlg.addEventListener('close', function () { if (opener && opener.focus) opener.focus(); });
    if (location.hash === '#plan') open();

    // At least one service must be checked.
    var services = form.querySelectorAll('input[name="services"]');
    function checkServices() {
      var any = Array.prototype.some.call(services, function (c) { return c.checked; });
      services[0].setCustomValidity(any ? '' : 'Choose at least one service.');
    }
    Array.prototype.forEach.call(services, function (c) { c.addEventListener('change', checkServices); });

    // Return date can't be before departure.
    var dep = $('pf-depart'), ret = $('pf-return');
    dep.addEventListener('change', function () { ret.min = dep.value || ''; });

    function answers() {
      var fd = new FormData(form), out = {};
      fd.forEach(function (v, k) {
        if (k === '_gotcha') return;
        v = String(v).trim();
        if (!v) return;
        out[k] = out[k] ? out[k] + ', ' + v : v;
      });
      return out;
    }
    var LABELS = {
      name: 'Name', email: 'Email', phone: 'Phone', travelers: 'Number of travelers', group_type: "Who's traveling",
      services: 'Services wanted', occasion: 'Occasion', details: 'Trip details',
      depart_date: 'Departure date', return_date: 'Return date', dates_flexible: 'Dates flexible', timeframe: 'Timeframe',
      destination: 'Destination(s)', departing_from: 'Departing from', budget: 'Budget per person', package: 'Planning package',
      fee_ack: 'Planning fee acknowledged'
    };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      checkServices();
      if (!form.reportValidity()) return;
      if (form.elements._gotcha && form.elements._gotcha.value) return; // bot
      var a = answers();
      var subject = 'Trip questionnaire: ' + (a.name || 'New client') + (a.destination ? ' \u2013 ' + a.destination : '');

      if (!configured) {
        var body = Object.keys(LABELS).filter(function (k) { return a[k]; }).map(function (k) { return LABELS[k] + ': ' + a[k]; }).join('\n');
        location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
        status.textContent = 'Your email app should open with your answers filled in. Press Send there to finish.';
        return;
      }

      a._subject = subject;
      submit.disabled = true; status.textContent = 'Sending\u2026';
      fetch('https://formspree.io/f/' + FORMSPREE_ID, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(a)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; });
      }).then(function (res) {
        if (!res.ok) {
          var msg = res.j && res.j.errors && res.j.errors.length ? res.j.errors.map(function (x) { return x.message; }).join(' ') : '';
          throw new Error(msg);
        }
        form.reset(); form.hidden = true; done.hidden = false; status.textContent = '';
        $('plan-done-close').focus();
      }).catch(function (err) {
        status.textContent = "Sorry, that didn't send" + (err && err.message ? ' (' + err.message + ')' : '') +
          '. Please try again or email ' + EMAIL + '.';
      }).then(function () { submit.disabled = false; });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
