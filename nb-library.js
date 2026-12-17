/* V98 (offline build): National Library, Updates and Sources panel for the Admin National Averages card.
 * Reads and decides only through the admin-only, live-session-checked nb_* functions (M1 and M3); the page never reads a table, never loads more than one page, and holds no secret.
 * Everything shown from the database is inserted as text (never as markup). Nothing is requested until the administrator opens the panel. */
(function () {
  'use strict';
  var PAGE = 50;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }); return e;
  }
  var CSS = '.nbl{margin-top:14px;border-top:1px solid #d6dde6;padding-top:12px}.nbl h3{margin:0 0 6px;font-size:15px}.nbl-sub{font-size:12px;color:#475569;margin:0 0 8px}' +
    '.nbl-tabs{display:flex;gap:4px;border-bottom:2px solid #d6dde6;margin:8px 0}.nbl-tab{font:inherit;font-size:13px;font-weight:600;padding:6px 12px;border:1px solid transparent;border-bottom:0;background:none;cursor:pointer;color:#0D2B4E;border-radius:6px 6px 0 0}.nbl-tab[aria-selected=true]{background:#0D2B4E;color:#fff}' +
    '.nbl table{border-collapse:collapse;width:100%;font-size:12.5px}.nbl th,.nbl td{border:1px solid #d6dde6;padding:4px 7px;text-align:left;vertical-align:top}.nbl th{background:#eef2f7}.nbl tr.nbl-pick{cursor:pointer}.nbl tr.nbl-pick:hover{background:#f3f7fb}' +
    '.nbl-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0}.nbl input[type=search],.nbl textarea{font:inherit;font-size:13px;padding:5px 8px;border:1px solid #98a6b8;border-radius:5px}.nbl button.nbl-b{font:inherit;font-size:12.5px;font-weight:600;padding:5px 11px;border-radius:5px;border:1px solid #0D2B4E;background:#fff;color:#0D2B4E;cursor:pointer}.nbl button.nbl-b[disabled]{opacity:.45;cursor:not-allowed}.nbl button.nbl-ok{background:#0D2B4E;color:#fff}' +
    '.nbl-badge{display:inline-block;padding:1px 7px;border-radius:9px;font-size:11.5px;font-weight:700;background:#e2e8f0}.nbl-Major{background:#fde68a}.nbl-Minor{background:#bfdbfe}.nbl-Patch{background:#d1fae5}.nbl-UNVERIFIED,.nbl-NEEDS_RESTAGE{background:#fecaca}.nbl-msg{font-size:12.5px;padding:6px 9px;border-radius:5px;background:#f1f5f9;margin:6px 0}.nbl-alert{background:#fee2e2;border:1px solid #b91c1c;color:#7f1d1d;font-weight:600}.nbl-ok-msg{background:#dcfce7}' +
    '.nbl-item{border:1px solid #d6dde6;border-radius:7px;padding:9px 11px;margin:8px 0}.nbl-item h4{margin:0 0 4px;font-size:13.5px}.nbl-cells{margin:0;padding-left:16px}.nbl-mono{font-family:ui-monospace,Menlo,monospace;font-size:11.5px;word-break:break-all}';
  var S = null;
  function rpc(name, args) {
    return S.sb.rpc(name, args || {}).then(function (r) { if (r && r.error) throw new Error(r.error.message || 'request failed'); return r ? r.data : null; });
  }
  function fail(box, e) { box.textContent = ''; var m = String(e && e.message || e); box.appendChild(el('div', { class: 'nbl-msg nbl-alert', role: 'alert', text: /not authorised/i.test(m) ? 'Not authorised: administrator access with a live session is required.' : /Could not find the function|does not exist|schema cache/i.test(m) ? 'The National Library is not enabled on this database yet.' : 'Could not load: ' + m })); }
  function fmtKey(k) {
    var p = String(k).split('|'); var dims = p.slice(2).map(function (d) { var i = d.indexOf('='); return i < 0 ? d : d.slice(0, i).replace(/_/g, ' ') + ': ' + d.slice(i + 1); });
    return { period: p[0] || '', ident: p[1] || '', group: dims.join(' · ') };
  }
  function cellsList(c) { var u = el('ul', { class: 'nbl-cells' }); Object.keys(c || {}).sort().forEach(function (m) { u.appendChild(el('li', { text: m.replace(/_/g, ' ') + ': ' + c[m] })); }); return u; }

  // ---------------- helpers shared by the tabs ----------------
  var NS = 'http://www.w3.org/2000/svg';
  function sv(tag, attrs, text) { var e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (text != null) e.textContent = text; return e; }
  var NUM = /^-?[0-9]+(\.[0-9]+)?$/;
  function nicePeriod(p) { return /^20[0-9]{4}$/.test(p) ? p.slice(0, 4) + '/' + p.slice(4) : p; }
  function confirmInline(host, text, yesLabel, onYes, onNo) {
    host.textContent = ''; var c = el('div', { class: 'nbl-msg', role: 'group', 'aria-label': 'Confirm' }, [text + ' ']);
    var yes = el('button', { class: 'nbl-b nbl-ok', type: 'button', text: yesLabel }), no = el('button', { class: 'nbl-b', type: 'button', text: 'Cancel' }); c.appendChild(yes); c.appendChild(no); host.appendChild(c);
    no.addEventListener('click', function () { host.textContent = ''; if (onNo) onNo(); });
    yes.addEventListener('click', function () { yes.disabled = no.disabled = true; onYes(); });
  }
  function csvCell(v) {
    var t = v == null ? '' : String(v);
    if (t !== '' && !NUM.test(t) && /^[=+\-@\t\r]/.test(t)) t = "'" + t;          // spreadsheet formula guard (a negative number is a number, not a formula)
    return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }
  function buildCsv(dsKey, rows) {
    var dims = {}, meas = {};
    rows.forEach(function (r) { r.key_text.split('|').slice(2).forEach(function (d) { var i = d.indexOf('='); if (i > 0) dims[d.slice(0, i)] = 1; }); Object.keys(r.cells || {}).forEach(function (m) { meas[m] = 1; }); });
    var D = Object.keys(dims).sort(), M = Object.keys(meas).sort(), out = [['data_set', 'period', 'time_identifier'].concat(D, M).map(csvCell).join(',')];
    rows.forEach(function (r) {
      var p = r.key_text.split('|'), dv = {}; p.slice(2).forEach(function (d) { var i = d.indexOf('='); if (i > 0) dv[d.slice(0, i)] = d.slice(i + 1); });
      out.push([dsKey, p[0] || '', p[1] || ''].concat(D.map(function (k) { return dv[k] == null ? '' : dv[k]; }), M.map(function (k) { return (r.cells || {})[k] == null ? '' : r.cells[k]; })).map(csvCell).join(','));
    });
    return out.join('\r\n') + '\r\n';
  }
  function download(name, text) {
    var blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  var EXPORT_PAGE = 2000, EXPORT_MAX = 20000;

  // ---------------- Library ----------------
  function library(box) {
    var st = { q: '', stack: [null], idx: 0, ds: null, facets: null, filters: {}, more: false }, used = {};
    var bar = el('div', { class: 'nbl-bar' }), q = el('input', { type: 'search', 'aria-label': 'Search data sets', placeholder: 'Search data sets, publications…' }), body = el('div'), crumbs = el('div', { class: 'nbl-sub' }), fbar = el('div', { class: 'nbl-bar' }), xmsg = el('div', { 'aria-live': 'polite' });
    var prev = el('button', { class: 'nbl-b', type: 'button', text: 'Previous' }), next = el('button', { class: 'nbl-b', type: 'button', text: 'Next' }); bar.appendChild(q); bar.appendChild(prev); bar.appendChild(next);
    box.appendChild(bar); box.appendChild(crumbs); box.appendChild(fbar); box.appendChild(xmsg); box.appendChild(body);
    var timer = null; q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { st.q = q.value; st.stack = [null]; st.idx = 0; load(); }, 300); });
    prev.addEventListener('click', function () { if (st.idx > 0) { st.idx--; load(); } });
    next.addEventListener('click', function () { if (st.more) { st.idx++; load(); } });
    function load() { st.ds ? loadRows() : loadSets(); }
    function paging(n, key) { st.more = n >= PAGE; if (st.more && st.stack.length <= st.idx + 1) st.stack.push(key); prev.disabled = st.idx === 0; next.disabled = !st.more; }
    function usedText(k) { var u = used[k]; if (!u) return '—'; return u.used_in && u.used_in.length ? u.used_in.join(', ') : (u.proposed_count ? 'proposed only' : '—'); }
    function loadSets() {
      fbar.textContent = ''; xmsg.textContent = ''; crumbs.textContent = 'Approved data sets (page ' + (st.idx + 1) + ')'; body.textContent = 'Loading…';
      rpc('nb_used_in_soap').catch(function () { return []; }).then(function (u) { used = {}; (u || []).forEach(function (x) { used[x.data_set_key] = x; }); return rpc('nb_library_datasets', { p_q: st.q || null, p_limit: PAGE, p_after: st.stack[st.idx] }); }).then(function (rows) {
        rows = rows || []; paging(rows.length, rows.length ? rows[rows.length - 1].data_set_key : null); body.textContent = '';
        if (!rows.length) { body.appendChild(el('div', { class: 'nbl-msg', text: st.q ? 'No data set matches.' : 'No approved data sets yet. Releases appear here after you approve them in Updates.' })); return; }
        var t = el('table', { 'aria-label': 'Approved data sets' }, [el('thead', {}, [el('tr', {}, ['Data set', 'Publication', 'Tier', 'Latest release', 'Values', 'Used in SOAP'].map(function (h) { return el('th', { text: h, scope: 'col' }); }))])]); var tb = el('tbody');
        rows.forEach(function (r) {
          var tr = el('tr', { class: 'nbl-pick', tabindex: '0', role: 'button', 'aria-label': 'Open ' + (r.title || r.data_set_key) }, [el('td', { text: r.title || r.data_set_key }), el('td', { text: r.publication_title || r.publication_slug || '' }), el('td', { text: r.tier == null ? '' : String(r.tier) }),
            el('td', { text: 'Release ' + r.latest_seq + ' · ' + (r.latest_published || '') + ' · ' + r.release_count + ' approved' }), el('td', { text: String(r.cell_count) }), el('td', { text: usedText(r.data_set_key) })]);
          function open() { st.ds = r; st.filters = {}; st.facets = null; st.stack = [null]; st.idx = 0; q.value = ''; st.q = ''; q.setAttribute('aria-label', 'Search rows'); q.placeholder = 'Search groups and periods…'; body.textContent = 'Loading…'; rpc('nb_library_facets', { p_data_set_key: r.data_set_key }).then(function (f) { st.facets = {}; (f || []).forEach(function (x) { (st.facets[x.facet] = st.facets[x.facet] || []).push(x); }); load(); }, function () { st.facets = {}; load(); }); }
          tr.addEventListener('click', open); tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }); tb.appendChild(tr);
        });
        t.appendChild(tb); body.appendChild(t);
      }).catch(function (e) { fail(body, e); });
    }
    function activeFilters() { var f = {}, any = false; Object.keys(st.filters).forEach(function (k) { if (k !== 'period' && st.filters[k]) { f[k] = st.filters[k]; any = true; } }); return { dims: any ? f : null, period: st.filters.period || null, any: any || !!st.filters.period }; }
    function drawFilters() {
      fbar.textContent = ''; if (!st.facets) return;
      Object.keys(st.facets).sort(function (a, b) { return a === 'period' ? -1 : b === 'period' ? 1 : a < b ? -1 : 1; }).forEach(function (name) {
        var sel = el('select', { 'aria-label': 'Filter by ' + name.replace(/_/g, ' ') }); sel.appendChild(el('option', { value: '', text: 'Any ' + name.replace(/_/g, ' ') }));
        st.facets[name].forEach(function (v) { sel.appendChild(el('option', { value: v.value, text: (name === 'period' ? nicePeriod(v.value) : v.value) + ' (' + v.n + ')' })); }); sel.value = st.filters[name] || '';
        sel.addEventListener('change', function () { if (sel.value) st.filters[name] = sel.value; else delete st.filters[name]; st.stack = [null]; st.idx = 0; loadRows(); }); fbar.appendChild(sel);
      });
      var clr = el('button', { class: 'nbl-b', type: 'button', text: 'Clear filters' }), ex = el('button', { class: 'nbl-b nbl-ok', type: 'button', text: 'Export CSV' });
      clr.disabled = !activeFilters().any; clr.addEventListener('click', function () { st.filters = {}; st.stack = [null]; st.idx = 0; loadRows(); }); ex.addEventListener('click', function () { exportRows(ex); }); fbar.appendChild(clr); fbar.appendChild(ex);
      q.disabled = activeFilters().any; q.title = q.disabled ? 'Clear the filters to search by text' : '';
    }
    function exportRows(btn) {
      var f = activeFilters(), all = [], after = null; btn.disabled = true; xmsg.textContent = 'Exporting…';
      function page() {
        return rpc('nb_library_export', { p_data_set_key: st.ds.data_set_key, p_seq: null, p_period: f.period, p_filters: f.dims, p_limit: EXPORT_PAGE, p_after: after }).then(function (rows) {
          rows = rows || []; all = all.concat(rows);
          if (rows.length === EXPORT_PAGE && all.length < EXPORT_MAX) { after = rows[rows.length - 1].key_text; return page(); }
          return rows.length === EXPORT_PAGE;
        });
      }
      page().then(function (truncated) {
        var name = ('nb_' + st.ds.data_set_key.replace(/[^A-Za-z0-9_-]+/g, '_') + '_release' + st.ds.latest_seq + (f.any ? '_filtered' : '') + '.csv').slice(0, 120);
        download(name, buildCsv(st.ds.data_set_key, all)); xmsg.textContent = '';
        xmsg.appendChild(el('div', { class: 'nbl-msg' + (truncated ? ' nbl-alert' : ''), role: 'status', text: truncated ? 'Exported the first ' + all.length + ' rows only (limit ' + EXPORT_MAX + '). Add a filter to export the rest.' : 'Exported ' + all.length + ' rows to ' + name + '.' }));
      }).catch(function (e) { xmsg.textContent = ''; fail(xmsg, e); }).then(function () { btn.disabled = false; });
    }
    function loadRows() {
      xmsg.textContent = ''; body.textContent = 'Loading…'; crumbs.textContent = ''; var back = el('button', { class: 'nbl-b', type: 'button', text: '← All data sets' });
      back.addEventListener('click', function () { st.ds = null; st.filters = {}; st.stack = [null]; st.idx = 0; q.value = ''; q.disabled = false; q.title = ''; st.q = ''; q.setAttribute('aria-label', 'Search data sets'); q.placeholder = 'Search data sets, publications…'; load(); }); crumbs.appendChild(back);
      crumbs.appendChild(document.createTextNode('  ' + (st.ds.title || st.ds.data_set_key) + ' · release ' + st.ds.latest_seq + ' · page ' + (st.idx + 1) + ' · used in SOAP: ' + usedText(st.ds.data_set_key))); drawFilters();
      var f = activeFilters(), call = f.any ? rpc('nb_library_slice', { p_data_set_key: st.ds.data_set_key, p_seq: null, p_period: f.period, p_filters: f.dims, p_limit: PAGE, p_after: st.stack[st.idx] }) : rpc('nb_library_rows', { p_data_set_key: st.ds.data_set_key, p_seq: null, p_q: st.q || null, p_limit: PAGE, p_after: st.stack[st.idx] });
      call.then(function (rows) {
        rows = rows || []; paging(rows.length, rows.length ? rows[rows.length - 1].key_text : null); body.textContent = '';
        if (!rows.length) { body.appendChild(el('div', { class: 'nbl-msg', text: 'No rows.' })); return; }
        var detail = el('div', { 'aria-live': 'polite' });
        var t = el('table', { 'aria-label': 'Rows of ' + (st.ds.title || '') }, [el('thead', {}, [el('tr', {}, ['Period', 'Group', 'Values'].map(function (h) { return el('th', { text: h, scope: 'col' }); }))])]), tb = el('tbody');
        rows.forEach(function (r) {
          var k = fmtKey(r.key_text), tr = el('tr', { class: 'nbl-pick', tabindex: '0', role: 'button', 'aria-label': 'History of ' + k.period + ' ' + k.group }, [el('td', { text: k.period + (k.ident ? ' (' + k.ident + ')' : '') }), el('td', { text: k.group || '—' }), el('td', {}, [cellsList(r.cells)])]);
          function open() { history(detail, st.ds, r, k); }
          tr.addEventListener('click', open); tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }); tb.appendChild(tr);
        });
        t.appendChild(tb); body.appendChild(t); body.appendChild(detail);
      }).catch(function (e) { fail(body, e); });
    }
    function history(box2, ds, row, k) {
      box2.textContent = 'Loading history…';
      rpc('nb_library_key_history', { p_data_set_key: ds.data_set_key, p_key_text: row.key_text }).then(function (h) {
        box2.textContent = ''; box2.appendChild(el('h4', { text: 'Values as published: ' + k.period + (k.group ? ' · ' + k.group : '') }));
        var t = el('table', { 'aria-label': 'Approved history of the selected row' }, [el('thead', {}, [el('tr', {}, ['Release', 'Version', 'Published', 'Change', 'Values'].map(function (x) { return el('th', { text: x, scope: 'col' }); }))])]), tb = el('tbody');
        (h || []).forEach(function (x) { tb.appendChild(el('tr', {}, [el('td', { text: String(x.seq) }), el('td', { text: x.version }), el('td', { text: x.published || '' }), el('td', { text: { A: 'Added', C: 'Changed', R: 'Removed' }[x.op] || x.op }), el('td', {}, [x.cells ? cellsList(x.cells) : el('span', { text: '—' })])])); });
        t.appendChild(tb); box2.appendChild(t); seriesChart(box2, ds, row);
      }).catch(function (e) { fail(box2, e); });
    }
    function seriesChart(host, ds, row) {
      var dims = row.key_text.split('|').slice(2).join('|'), measures = Object.keys(row.cells || {}).sort(); if (!measures.length) return;
      var sel = el('select', { 'aria-label': 'Measure to chart' }), out = el('div', { 'aria-live': 'polite' }); measures.forEach(function (m) { sel.appendChild(el('option', { value: m, text: m.replace(/_/g, ' ') })); });
      host.appendChild(el('div', { class: 'nbl-bar' }, [el('strong', { text: 'Over time: ' }), sel])); host.appendChild(out);
      function draw() { out.textContent = 'Loading…'; rpc('nb_library_series', { p_data_set_key: ds.data_set_key, p_dims: dims, p_measure: sel.value }).then(function (pts) { renderChart(out, pts || [], sel.value.replace(/_/g, ' ')); }).catch(function (e) { fail(out, e); }); }
      sel.addEventListener('change', draw); draw();
    }
    loadSets();
  }
  function renderChart(host, pts, label) {
    host.textContent = ''; var num = pts.filter(function (p) { return NUM.test(String(p.value == null ? '' : p.value)); });
    if (num.length >= 2) {
      var W = 560, H = 220, L = 52, R = 14, T = 14, B = 42, vals = num.map(function (p) { return parseFloat(p.value); }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      if (lo === hi) { lo -= 1; hi += 1; } var pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
      var x = function (i) { return L + (pts.length === 1 ? 0 : i * (W - L - R) / (pts.length - 1)); }, y = function (v) { return T + (hi - v) * (H - T - B) / (hi - lo); };
      var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Line chart of ' + label + ' over ' + pts.length + ' periods, from ' + num[0].value + ' in ' + nicePeriod(num[0].period) + ' to ' + num[num.length - 1].value + ' in ' + nicePeriod(num[num.length - 1].period) });
      svg.appendChild(sv('rect', { x: 0, y: 0, width: W, height: H, fill: '#ffffff' }));
      [lo + pad, (lo + hi) / 2, hi - pad].forEach(function (v) { svg.appendChild(sv('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: '#e2e8f0' })); svg.appendChild(sv('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#475569' }, (Math.round(v * 100) / 100).toString())); });
      var path = '', open = false; pts.forEach(function (p, i) { if (NUM.test(String(p.value == null ? '' : p.value))) { path += (open ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(parseFloat(p.value)).toFixed(1) + ' '; open = true; } else open = false; });
      svg.appendChild(sv('path', { d: path, fill: 'none', stroke: '#0D2B4E', 'stroke-width': 2 }));
      pts.forEach(function (p, i) {
        svg.appendChild(sv('text', { x: x(i), y: H - 22, 'text-anchor': 'middle', 'font-size': 11, fill: '#475569' }, nicePeriod(p.period)));
        if (NUM.test(String(p.value == null ? '' : p.value))) { var c = sv('circle', { cx: x(i), cy: y(parseFloat(p.value)), r: 3.5, fill: '#0D2B4E' }); c.appendChild(sv('title', {}, nicePeriod(p.period) + ': ' + p.value)); svg.appendChild(c); }
        else svg.appendChild(sv('text', { x: x(i), y: H - 8, 'text-anchor': 'middle', 'font-size': 10, fill: '#b91c1c' }, '(' + String(p.value == null ? 'none' : p.value) + ')'));
      });
      host.appendChild(svg);
    } else host.appendChild(el('div', { class: 'nbl-msg', text: 'Fewer than two numeric periods, so there is no line to draw. The values are listed below.' }));
    var t = el('table', { 'aria-label': 'Values over time' }, [el('thead', {}, [el('tr', {}, ['Period', label].map(function (h) { return el('th', { text: h, scope: 'col' }); }))])]), tb = el('tbody');
    pts.forEach(function (p) { tb.appendChild(el('tr', {}, [el('td', { text: nicePeriod(p.period) + (p.time_identifier ? ' (' + p.time_identifier + ')' : '') }), el('td', { text: p.value == null ? 'no value' : String(p.value) })])); });
    t.appendChild(tb); host.appendChild(t);
    if (pts.length && pts.length > num.length) host.appendChild(el('div', { class: 'nbl-sub', text: 'Periods shown in red brackets carry a DfE code (for example z or x) instead of a number: no figure is published.' }));
  }

  // ---------------- Publication (mapping, used in SOAP, preview, publish) ----------------
  var PRODUCTS = ['Performance SOAP', 'Performance Dashboard', 'Exemplar SOAP', 'IDSR National Boys/Girls'];
  function publication(box) {
    box.textContent = 'Loading…';
    Promise.all([rpc('nb_used_in_soap'), rpc('nb_mapping_list'), rpc('nb_publish_preview'), rpc('nb_publish_preview_hash'), rpc('nb_publish_log')]).then(function (x) {
      var used = x[0] || [], maps = x[1] || [], prev = x[2] || [], hash = x[3], log = x[4] || []; box.textContent = '';
      var reload = function () { S.refresh(); };
      box.appendChild(el('p', { class: 'nbl-sub', text: 'National Averages, GCSE Results and A Level in the Performance SOAP change only when you publish here. Only APPROVED mappings are used. A data set with an UNVERIFIED release publishes nothing until it is investigated and re-validated; there is no override.' }));
      // Used in SOAP
      box.appendChild(el('h4', { text: 'Used in SOAP' }));
      if (!used.length) box.appendChild(el('div', { class: 'nbl-msg', text: 'No data set is mapped to a SOAP product yet.' }));
      else { var tu = el('table', { 'aria-label': 'Data sets used in SOAP' }, [el('thead', {}, [el('tr', {}, ['Data set', 'Read by', 'Approved metrics', 'Proposed'].map(function (h) { return el('th', { text: h, scope: 'col' }); }))])]), bu = el('tbody');
        used.forEach(function (u) { bu.appendChild(el('tr', {}, [el('td', { text: u.title || u.data_set_key }), el('td', { text: (u.used_in || []).join(', ') || '—' }), el('td', { text: (u.approved_metrics || []).join('; ') || '—' }), el('td', { text: String(u.proposed_count || 0) })])); }); tu.appendChild(bu); box.appendChild(tu); }
      // mappings
      box.appendChild(el('h4', { text: 'Mappings to National Averages' }));
      var mmsg = el('div', { 'aria-live': 'polite' });
      if (!maps.length) box.appendChild(el('div', { class: 'nbl-msg', text: 'No mappings yet. Propose one below, then approve it.' }));
      else { var tm = el('table', { 'aria-label': 'Mappings' }, [el('thead', {}, [el('tr', {}, ['Data set', 'Measure and group', 'Writes to', 'Period / format', 'Read by', 'Status', ''].map(function (h) { return el('th', { text: h, scope: 'col' }); }))])]), bm = el('tbody');
        maps.forEach(function (m) {
          var sel = Object.keys(m.selector || {}).sort().map(function (k) { return k.replace(/_/g, ' ') + ' = ' + m.selector[k]; }).join(', '), act = el('td'), b;
          if (m.status === 'PROPOSED') b = ['Approve', 'approve']; else if (m.status === 'APPROVED') b = ['Retire', 'retire'];
          if (b) { var bt = el('button', { class: 'nbl-b', type: 'button', text: b[0], 'aria-label': b[0] + ' mapping ' + m.id }); bt.addEventListener('click', function () {
            confirmInline(mmsg, b[0] + ' mapping ' + m.id + ' (' + m.rs_category + ': ' + m.rs_metric + ')? ' + (b[1] === 'approve' ? 'From then on publishing uses it.' : 'Publishing stops using it; values already published stay.'), 'Confirm ' + b[1], function () {
              rpc(b[1] === 'approve' ? 'nb_mapping_approve' : 'nb_mapping_retire', { p_id: m.id }).then(reload).catch(function (e) { mmsg.textContent = ''; fail(mmsg, e); }); }); }); act.appendChild(bt); }
          bm.appendChild(el('tr', {}, [el('td', { text: m.title || m.data_set_key }), el('td', { text: m.measure_column.replace(/_/g, ' ') + (sel ? ' · ' + sel : '') }), el('td', { text: m.rs_category + ': ' + m.rs_metric }), el('td', { text: m.period_rule.replace('_', ' ') + ' · ' + m.value_format }), el('td', { text: (m.used_in || []).join(', ') }), el('td', {}, [el('span', { class: 'nbl-badge nbl-' + m.status, text: m.status })]), act]));
        }); tm.appendChild(bm); box.appendChild(tm); }
      box.appendChild(mmsg); box.appendChild(proposeForm(reload));
      // preview
      box.appendChild(el('h4', { text: 'Preview: what publishing would write' }));
      var cnt = { ADD: 0, CHANGE: 0, UNCHANGED: 0, NO_VALUE: 0, BLOCKED: 0 }; prev.forEach(function (p) { cnt[p.action] = (cnt[p.action] || 0) + 1; });
      box.appendChild(el('div', { class: 'nbl-msg', role: 'status', text: cnt.ADD + ' new · ' + cnt.CHANGE + ' replaced · ' + cnt.UNCHANGED + ' unchanged · ' + cnt.NO_VALUE + ' with no published value (not written) · ' + cnt.BLOCKED + ' blocked' }));
      if (prev.length) { var tp = el('table', { 'aria-label': 'Publication preview' }, [el('thead', {}, [el('tr', {}, ['Target', 'Period', 'Now', 'Would be', 'Action', 'From'].map(function (h) { return el('th', { text: h, scope: 'col' }); }))])]), bp = el('tbody');
        prev.forEach(function (p) { bp.appendChild(el('tr', {}, [el('td', { text: p.category + ': ' + p.metric }), el('td', { text: p.period || '—' }), el('td', { text: p.current_value == null ? '—' : p.current_value }), el('td', { text: p.new_value == null ? '—' : p.new_value }),
          el('td', {}, [el('span', { class: 'nbl-badge ' + (p.action === 'BLOCKED' ? 'nbl-UNVERIFIED' : p.action === 'CHANGE' ? 'nbl-Major' : p.action === 'ADD' ? 'nbl-Minor' : ''), text: p.action }), p.reason ? el('div', { class: 'nbl-sub', text: p.reason }) : null]), el('td', { text: p.release_seq == null ? '' : 'release ' + p.release_seq })])); }); tp.appendChild(bp); box.appendChild(tp); }
      var pub = el('button', { class: 'nbl-b nbl-ok', type: 'button', text: 'Publish ' + (cnt.ADD + cnt.CHANGE) + ' value(s)' }), pmsg = el('div', { 'aria-live': 'polite' }); pub.disabled = (cnt.ADD + cnt.CHANGE) === 0;
      if (pub.disabled) pub.title = 'Nothing new to publish';
      pub.addEventListener('click', function () {
        confirmInline(pmsg, 'Publish ' + cnt.ADD + ' new and replace ' + cnt.CHANGE + ' existing value(s) in National Averages, GCSE Results and A Level? This changes what the Performance SOAP and Dashboard show. Values with no published figure and blocked rows are not written. Nothing is deleted.', 'Confirm publish', function () {
          rpc('nb_publish_apply', { p_preview_hash: hash }).then(function (r) { var o = (r || [])[0] || {}; pmsg.textContent = ''; pmsg.appendChild(el('div', { class: 'nbl-msg nbl-ok-msg', role: 'status', text: 'Published: ' + (o.added || 0) + ' added, ' + (o.changed || 0) + ' replaced.' })); setTimeout(reload, 900); })
            .catch(function (e) { pmsg.textContent = ''; fail(pmsg, e); });
        });
      });
      box.appendChild(el('div', { class: 'nbl-bar' }, [pub])); box.appendChild(pmsg);
      box.appendChild(el('h4', { text: 'Publication log' }));
      if (!log.length) box.appendChild(el('div', { class: 'nbl-sub', text: 'Nothing has been published from the library yet.' }));
      else { var tl = el('table', { 'aria-label': 'Publication log' }, [el('thead', {}, [el('tr', {}, ['When', 'Added', 'Replaced'].map(function (h) { return el('th', { text: h, scope: 'col' }); }))])]), bl = el('tbody'); log.forEach(function (l) { bl.appendChild(el('tr', {}, [el('td', { text: String(l.published_at).slice(0, 16).replace('T', ' ') }), el('td', { text: String(l.added) }), el('td', { text: String(l.changed) })])); }); tl.appendChild(bl); box.appendChild(tl); }
    }).catch(function (e) { fail(box, e); });
  }
  function proposeForm(reload) {
    var det = el('details'), sum = el('summary', { text: 'Propose a mapping' }); det.appendChild(sum); var msg = el('div', { 'aria-live': 'polite' });
    var f = {}; function field(label, node, id) { var l = el('label', { for: id, text: label + ' ' }); node.id = id; var w = el('div', { class: 'nbl-bar' }, [l, node]); det.appendChild(w); f[id] = node; return node; }
    field('Data set key', el('input', { type: 'search', placeholder: 'ees:…', size: '44' }), 'nblpDs'); field('Measure column', el('input', { type: 'search', placeholder: 'attainment8_average', size: '30' }), 'nblpMeas');
    field('Group (one column = value per line)', el('textarea', { rows: '3', cols: '44', placeholder: 'sex = Total\nestablishment_type_group = All state-funded' }), 'nblpSel');
    var cat = el('select'); ['GCSE Results', 'A Level', 'National Averages'].forEach(function (c) { cat.appendChild(el('option', { value: c, text: c })); }); field('Writes to category', cat, 'nblpCat');
    field('Metric name (exactly as the SOAP reads it)', el('input', { type: 'search', size: '44' }), 'nblpMetric');
    var pr = el('select'); [['academic_slash', 'Academic year, shown as 2024/25'], ['calendar_year', 'Calendar year, shown as 2024']].forEach(function (c) { pr.appendChild(el('option', { value: c[0], text: c[1] })); }); field('Period', pr, 'nblpPer');
    var fm = el('select'); [['dp0', 'whole number'], ['dp1', '1 decimal place'], ['dp2', '2 decimal places']].forEach(function (c) { fm.appendChild(el('option', { value: c[0], text: c[1] })); }); field('Format', fm, 'nblpFmt');
    var usedBox = el('div', { class: 'nbl-bar', role: 'group', 'aria-label': 'Read by' }); PRODUCTS.forEach(function (pn, i) { var cb = el('input', { type: 'checkbox', id: 'nblpU' + i, value: pn }); if (i === 0) cb.checked = true; usedBox.appendChild(el('label', {}, [cb, ' ' + pn])); }); det.appendChild(usedBox);
    var go = el('button', { class: 'nbl-b nbl-ok', type: 'button', text: 'Propose (it is not used until you approve it)' }); det.appendChild(go); det.appendChild(msg);
    go.addEventListener('click', function () {
      var sel = {}, bad = null; String(f.nblpSel.value || '').split('\n').forEach(function (ln) { ln = ln.trim(); if (!ln) return; var i = ln.indexOf('='); if (i < 1) { bad = 'Each group line must read column = value'; return; } sel[ln.slice(0, i).trim()] = ln.slice(i + 1).trim(); });
      var u = PRODUCTS.filter(function (pn, i) { return document.getElementById('nblpU' + i).checked; });
      if (bad || !f.nblpDs.value.trim() || !f.nblpMeas.value.trim() || !f.nblpMetric.value.trim() || !u.length) { msg.textContent = ''; msg.appendChild(el('div', { class: 'nbl-msg nbl-alert', role: 'alert', text: bad || 'Data set, measure, metric name and at least one product are required.' })); return; }
      go.disabled = true;
      rpc('nb_mapping_propose', { p_data_set_key: f.nblpDs.value.trim(), p_measure_column: f.nblpMeas.value.trim(), p_selector: sel, p_rs_category: f.nblpCat.value, p_rs_metric: f.nblpMetric.value.trim(), p_period_rule: f.nblpPer.value, p_value_format: f.nblpFmt.value, p_used_in: u, p_note: null })
        .then(function () { reload(); }).catch(function (e) { go.disabled = false; msg.textContent = ''; fail(msg, e); });
    });
    return det;
  }

  // ---------------- Updates ----------------
  function updates(box, onChange) {
    box.textContent = 'Loading…';
    rpc('nb_admin_updates').then(function (rows) {
      rows = rows || []; box.textContent = ''; onChange(rows.length);
      if (!rows.length) { box.appendChild(el('div', { class: 'nbl-msg', text: 'Nothing is waiting. Staged releases from the weekly runner appear here for approval.' })); return; }
      rows.forEach(function (r) { box.appendChild(item(r)); });
    }).catch(function (e) { fail(box, e); });
    function item(r) {
      var v = r.validation || {}, reasons = v.reasons || [], d = v.differences || {};
      var wrap = el('div', { class: 'nbl-item' }), head = el('h4', {}, [r.data_set_key + ' · release ' + r.seq + ' · version ' + r.version + ' ']);
      head.appendChild(el('span', { class: 'nbl-badge nbl-' + r.version_type, text: r.version_type })); head.appendChild(document.createTextNode(' ')); head.appendChild(el('span', { class: 'nbl-badge nbl-' + r.status, text: r.status }));
      wrap.appendChild(head);
      wrap.appendChild(el('div', { class: 'nbl-sub', text: r.cell_count + ' values staged ' + String(r.staged_at).slice(0, 16).replace('T', ' ') + (d.added != null ? ' · ' + d.added + ' added, ' + d.changed + ' changed, ' + d.removed + ' removed' : '') + ' · version type derived from the differences' }));
      var ck = v.checks || {};
      wrap.appendChild(el('div', { class: 'nbl-sub', text: 'Checks: row count ' + (ck.row_count_matches_catalogue ? 'matches the source catalogue' : 'DOES NOT MATCH') + '; duplicate keys ' + (ck.duplicate_keys == null ? '?' : ck.duplicate_keys) + '; structure ' + (ck.structure_matches_previous ? 'unchanged' : 'CHANGED') }));
      if (reasons.length) { var u = el('ul', { class: 'nbl-alert nbl-msg', role: 'alert' }); reasons.forEach(function (x) { u.appendChild(el('li', { text: x })); }); wrap.appendChild(u); }
      if (r.status === 'UNVERIFIED') wrap.appendChild(el('div', { class: 'nbl-msg', text: 'UNVERIFIED releases cannot be approved and nothing from this data set is published while one is outstanding. The runner re-checks the source on every run and stages a new attempt when it passes every check. Rejecting closes this version permanently, so reject only when you are sure this version is not wanted.' }));
      var det = el('div'), btnD = el('button', { class: 'nbl-b', type: 'button', text: 'Show changes' }); wrap.appendChild(btnD); wrap.appendChild(det);
      btnD.addEventListener('click', function () {
        btnD.disabled = true; det.textContent = 'Loading…';
        Promise.all([rpc('nb_updates_counts', { p_stage_id: r.stage_id }), rpc('nb_updates_changes', { p_stage_id: r.stage_id, p_limit: 25 })]).then(function (x) {
          det.textContent = ''; var c = (x[0] || [])[0] || {}; det.appendChild(el('div', { class: 'nbl-msg', text: (c.added || 0) + ' rows added · ' + (c.changed || 0) + ' changed · ' + (c.removed || 0) + ' removed' }));
          var ch = x[1] || []; if (!ch.length) { det.appendChild(el('div', { class: 'nbl-sub', text: 'No changed values to list.' })); return; }
          var t = el('table', { 'aria-label': 'Largest value changes' }, [el('thead', {}, [el('tr', {}, ['Row', 'Measure', 'Was', 'Now', 'Change'].map(function (h) { return el('th', { text: h, scope: 'col' }); }))])]), tb = el('tbody');
          ch.forEach(function (z) { var k = fmtKey(z.key_text); tb.appendChild(el('tr', {}, [el('td', { text: k.period + (k.group ? ' · ' + k.group : '') }), el('td', { text: String(z.measure).replace(/_/g, ' ') }), el('td', { text: z.old_value == null ? '' : String(z.old_value) }), el('td', { text: String(z.new_value) }), el('td', { text: z.abs_change == null ? 'not numeric' : String(z.abs_change) })])); });
          t.appendChild(tb); det.appendChild(t);
        }).catch(function (e) { fail(det, e); btnD.disabled = false; });
      });
      var note = el('textarea', { rows: '2', 'aria-label': 'Decision note (optional)', placeholder: 'Decision note (optional)', style: 'display:block;width:100%;margin-top:6px' }), act = el('div', { class: 'nbl-bar' }), msg = el('div', { 'aria-live': 'polite' });
      var ap = el('button', { class: 'nbl-b nbl-ok', type: 'button', text: 'Approve' }), rj = el('button', { class: 'nbl-b', type: 'button', text: 'Reject' });
      if (r.status !== 'STAGED') { ap.disabled = true; ap.title = 'Only a release that passed every check can be approved'; }
      if (r.status === 'NEEDS_RESTAGE') { rj.disabled = false; }
      act.appendChild(ap); act.appendChild(rj); wrap.appendChild(note); wrap.appendChild(act); wrap.appendChild(msg);
      function confirmAct(kind) {
        act.style.display = 'none'; msg.textContent = '';
        var c = el('div', { class: 'nbl-msg', role: 'group', 'aria-label': 'Confirm' }, [(kind === 'approve' ? 'Approve' : 'Reject') + ' release ' + r.seq + ' of ' + r.data_set_key + '? ' + (kind === 'approve' ? 'It becomes part of the approved library and cannot be edited or deleted.' : 'It is kept as rejected; any later staged release will need re-staging. ')]);
        var yes = el('button', { class: 'nbl-b nbl-ok', type: 'button', text: 'Confirm ' + kind }), no = el('button', { class: 'nbl-b', type: 'button', text: 'Cancel' }); c.appendChild(yes); c.appendChild(no); msg.appendChild(c);
        no.addEventListener('click', function () { msg.textContent = ''; act.style.display = ''; });
        yes.addEventListener('click', function () {
          yes.disabled = no.disabled = true;
          rpc(kind === 'approve' ? 'nb_approve_release' : 'nb_reject_release', { p_stage_id: r.stage_id, p_note: note.value || null }).then(function () {
            msg.textContent = ''; msg.appendChild(el('div', { class: 'nbl-msg nbl-ok-msg', role: 'status', text: (kind === 'approve' ? 'Approved' : 'Rejected') + ' release ' + r.seq + '.' })); setTimeout(function () { S.refresh(); }, 600);
          }).catch(function (e) { msg.textContent = ''; fail(msg, e); act.style.display = ''; });
        });
      }
      ap.addEventListener('click', function () { confirmAct('approve'); }); rj.addEventListener('click', function () { confirmAct('reject'); });
      return wrap;
    }
  }

  // ---------------- Sources and health ----------------
  function sources(box) {
    box.textContent = 'Loading…';
    Promise.all([rpc('nb_pipeline_health'), rpc('nb_sources')]).then(function (x) {
      box.textContent = ''; var h = (x[0] || [])[0] || {};
      box.appendChild(el('div', { class: 'nbl-msg' + (h.alert ? ' nbl-alert' : ''), role: h.alert ? 'alert' : 'status', text: h.alert ? 'ALERT: ' + h.alert_reason + '.' : (h.last_run_id ? 'Runner healthy: last run ' + h.last_outcome + ', ' + h.days_since_finished + ' days ago.' : (h.alert_reason || 'The runner has not completed a run yet.')) }));
      box.appendChild(el('div', { class: 'nbl-sub', text: (h.awaiting_decision || 0) + ' release(s) awaiting a decision · ' + (h.unverified || 0) + ' unverified · ' + (h.needs_restage || 0) + ' need re-staging' }));
      var rows = x[1] || []; if (!rows.length) { box.appendChild(el('div', { class: 'nbl-msg', text: 'No data set has been staged yet.' })); return; }
      var t = el('table', { 'aria-label': 'Sources' }, [el('thead', {}, [el('tr', {}, ['Data set', 'Latest staged', 'Status', 'Approved version', 'Approved'].map(function (hh) { return el('th', { text: hh, scope: 'col' }); }))])]), tb = el('tbody');
      rows.forEach(function (r) { tb.appendChild(el('tr', {}, [el('td', { text: r.title || r.data_set_key }), el('td', { text: r.latest_staged_version || '' }), el('td', {}, [el('span', { class: 'nbl-badge nbl-' + r.latest_status, text: r.latest_status })]), el('td', { text: r.approved_version || '—' }), el('td', { text: r.approved_at ? String(r.approved_at).slice(0, 10) : '—' })])); });
      t.appendChild(tb); box.appendChild(t);
    }).catch(function (e) { fail(box, e); });
  }

  // ---------------- shell ----------------
  var api = {
    init: function (sb, root) {
      root = root || document.getElementById('nbLibraryRoot'); if (!root || root._nb) return; root._nb = 1; S = { sb: sb };
      if (!document.getElementById('nblCss')) { var st = el('style', { id: 'nblCss' }); st.textContent = CSS; document.head.appendChild(st); }
      var det = el('details', { class: 'nbl' }), sum = el('summary', { text: 'National Library: browse, approve updates, sources (V98)' }); det.appendChild(sum);
      var inner = el('div'); det.appendChild(inner); root.appendChild(det);
      var opened = false; det.addEventListener('toggle', function () { if (det.open && !opened) { opened = true; build(inner); } });
      function build(host) {
        host.appendChild(el('p', { class: 'nbl-sub', text: 'Administrator only. Reads one page at a time through the approved library functions; nothing here edits National Averages (Attendance, GCSE, A Level are unchanged).' }));
        var tabs = el('div', { class: 'nbl-tabs', role: 'tablist' }), panes = {}, names = [['lib', 'Library'], ['upd', 'Updates'], ['pub', 'Publication'], ['src', 'Sources and health']], btns = {};
        var area = el('div'); host.appendChild(tabs); host.appendChild(area);
        names.forEach(function (n) {
          var b = el('button', { class: 'nbl-tab', type: 'button', role: 'tab', id: 'nbl-t-' + n[0], 'aria-selected': 'false', 'aria-controls': 'nbl-p-' + n[0], text: n[1] }); btns[n[0]] = b; tabs.appendChild(b);
          var p = el('div', { id: 'nbl-p-' + n[0], role: 'tabpanel', 'aria-labelledby': 'nbl-t-' + n[0] }); p.hidden = true; panes[n[0]] = p; area.appendChild(p);
          b.addEventListener('click', function () { show(n[0]); });
        });
        function show(k) { Object.keys(panes).forEach(function (x) { panes[x].hidden = x !== k; btns[x].setAttribute('aria-selected', x === k ? 'true' : 'false'); }); fill(k); }
        function fill(k) {
          var p = panes[k]; p.textContent = '';
          if (k === 'lib') library(p); else if (k === 'upd') updates(p, function (n) { btns.upd.textContent = n ? 'Updates (' + n + ')' : 'Updates'; }); else if (k === 'pub') publication(p); else sources(p);
        }
        S.refresh = function () { var cur = Object.keys(panes).filter(function (x) { return !panes[x].hidden; })[0] || 'lib'; fill(cur); if (cur !== 'lib' && panes.lib.firstChild) { /* library re-reads when opened */ } };
        show('lib');
        rpc('nb_admin_updates').then(function (r) { var n = (r || []).length; btns.upd.textContent = n ? 'Updates (' + n + ')' : 'Updates'; }).catch(function () {});
      }
    }
  };
  window.NbLibrary = api;
})();
