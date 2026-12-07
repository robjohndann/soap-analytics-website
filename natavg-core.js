/* V94 natavg-core.js — one shared implementation of the attendance national-benchmark rules, used by
   soap-page.html, exemplar-soap.html and soap-dashboard.html. Pure functions: no network, no DOM.
   Rules (V94 ruling, 7 Dec 2026):
   - A half-term figure compares ONLY with the national figure stored for the same half-term.
   - A YTD figure compares ONLY with the manually entered national figure whose period is 'YTD'. YTD is never calculated.
   - Stored rows for period '2022-2025' (or any label that is not a half-term or YTD) are never read, and are never a fallback.
   - Year-group attendance compares with 'Overall National Attendance' for the same period.
   - Where a school value exists but no usable national figure exists: state 'no-benchmark'. Revision 3: such a cell is shaded with the
     existing SOAP contextual purple scale used for Behaviour (rs-ctx-1 lightest .. rs-ctx-5 darkest; stronger result = darker),
     scaled against the school's OWN values for that row across the half-terms shown. The class rs-no-national is kept only as a
     neutral marker (no styling of its own): there is no lavender, no dashed outline and no dagger any more.
   - RAG thresholds and direction are the V93 thresholds, unchanged. */
(function (root) {
  'use strict';

  var HALF_TERM_RE = /(AUT|SPR|SUM)\D*(1|2)\D*(\d{2,4})/;

  // 'Autumn 1 2026', 'AUT 1 2026', 'aut1 26' -> 'AUT1 26'; 'YTD' -> 'YTD'; anything else (e.g. '2022-2025') -> null.
  function normalisePeriod(str) {
    if (str === null || str === undefined) return null;
    var s = String(str).trim();
    if (/^ytd$/i.test(s)) return 'YTD';
    if (/^\s*20\d\d\s*[-–—\/]\s*(20)?\d\d\s*$/.test(s)) return null;   // year ranges such as 2022-2025 are never half-terms
    var m = s.toUpperCase().match(HALF_TERM_RE);
    if (!m) return null;
    var year = m[3];
    if (year.length === 4) year = year.slice(-2);
    return m[1] + m[2] + ' ' + year;
  }

  // Which national metric benchmarks which school row, and which way is "better".
  var OVERALL_METRIC = 'Overall National Attendance';
  var PP_METRIC = 'PP National Attendance';
  var DIRECT_METRICS = {
    'Persistent Absence %': { metric: 'Persistent Absence %', reverse: true },
    'PP Persistent Absence %': { metric: 'PP Persistent Absence %', reverse: true },
    'SEND Attendance %': { metric: 'SEND Attendance %', reverse: false },
    'SEND Persistent Absence %': { metric: 'SEND Persistent Absence %', reverse: true }
  };
  function mappingFor(row) {
    if (row === 'Overall Attendance %' || /^Year \d+ Attendance %$/.test(row)) return { metric: OVERALL_METRIC, reverse: false };
    if (row === 'PP Attendance %') return { metric: PP_METRIC, reverse: false };
    return DIRECT_METRICS[row] || null;
  }

  // V93 thresholds, unchanged (percentage points).
  function diffToRatingClass(diff) {
    if (diff > 2) return 'rs-exceptional';
    if (diff > 0.75) return 'rs-strong';
    if (diff >= -0.75) return 'rs-expected';
    if (diff >= -2) return 'rs-attention';
    return 'rs-urgent';
  }

  var NO_BENCHMARK_CLASS = 'rs-no-national';   // neutral marker only (no CSS); the visible shading is the purple scale below
  var NO_BENCHMARK_TITLE = 'No national comparison available for this period. Shaded purple against the school\'s own results in this row: darker is stronger.';

  // The Behaviour purple scale (same cut-offs as rowRelativePurpleClass in soap-page.html). range = {min,max} of the row's own values.
  // biggerIsDarker: true where a higher figure is the stronger result (attendance), false where lower is stronger (persistent absence).
  // '' (unshaded) where the row has no spread (min === max), no range, or the value lies outside the range (e.g. an unusual YTD).
  function purpleClass(range, value, biggerIsDarker) {
    if (!range) return '';
    var raw = parseFloat(value);
    if (isNaN(raw) || range.min === range.max) return '';
    if (raw < range.min || raw > range.max) return '';
    var normalized = (raw - range.min) / (range.max - range.min);
    var darkness = biggerIsDarker ? normalized : (1 - normalized);
    if (darkness < 0.2) return 'rs-ctx-1';
    if (darkness < 0.4) return 'rs-ctx-2';
    if (darkness < 0.6) return 'rs-ctx-3';
    if (darkness < 0.8) return 'rs-ctx-4';
    return 'rs-ctx-5';
  }
  function rangeOf(values) {
    var nums = (values || []).map(function (v) { return parseFloat(v); }).filter(function (n) { return isFinite(n); });
    return nums.length ? { min: Math.min.apply(null, nums), max: Math.max.apply(null, nums) } : null;
  }

  function toNumber(v) {
    if (v === null || v === undefined) return NaN;
    var n = parseFloat(v);
    return isFinite(n) ? n : NaN;
  }

  // rows: resource_stats rows (any categories). Only category 'National Averages' is used.
  function create(rows) {
    var index = {};   // metric -> period -> [stored rows]
    (rows || []).forEach(function (r) {
      if (!r || r.category !== 'National Averages') return;
      var p = normalisePeriod(r.period);
      if (!p) return;                       // 2022-2025 and every other non half-term/YTD label is ignored
      var m = index[r.metric] || (index[r.metric] = {});
      (m[p] || (m[p] = [])).push(r);
    });

    // -> { state: 'ok'|'missing'|'ambiguous', value: Number|null, raw: String|null }
    function lookup(metric, period) {
      var list = index[metric] && index[metric][period];
      if (!list || !list.length) return { state: 'missing', value: null, raw: null };
      var numeric = list.filter(function (r) { return !isNaN(toNumber(r.value)); });
      if (!numeric.length) return { state: 'missing', value: null, raw: null };
      var first = toNumber(numeric[0].value);
      for (var i = 1; i < numeric.length; i++) if (toNumber(numeric[i].value) !== first) return { state: 'ambiguous', value: null, raw: null };
      return { state: 'ok', value: first, raw: String(numeric[0].value) };
    }

    // National figure for a school row and period ('AUT1 26'..'SUM2 27' or 'YTD'); null if none.
    function benchmark(row, period) {
      var map = mappingFor(row);
      if (!map) return null;
      var r = lookup(map.metric, period);
      return r.state === 'ok' ? r.value : null;
    }
    // Stored text of a national metric for display in a "National ..." row; null if none.
    function display(metric, period) {
      var r = lookup(metric, period);
      return r.state === 'ok' ? r.raw : null;
    }
    // Full comparison: { state: 'rag'|'no-benchmark'|'none', cls, diff, national }.
    // rowValues (optional): the school's own values for this row across the half-terms shown; used only to shade a 'no-benchmark' cell.
    function compare(row, schoolValue, period, rowValues) {
      var map = mappingFor(row);
      if (!map) return { state: 'none', cls: '', diff: null, national: null };
      var raw = toNumber(schoolValue);
      if (isNaN(raw)) return { state: 'none', cls: '', diff: null, national: null };
      var national = benchmark(row, period);
      if (national === null) {
        var shade = rowValues ? purpleClass(rangeOf(rowValues), raw, !map.reverse) : '';
        return { state: 'no-benchmark', cls: (shade ? shade + ' ' : '') + NO_BENCHMARK_CLASS, shade: shade, diff: null, national: null };
      }
      var diff = map.reverse ? (national - raw) : (raw - national);
      return { state: 'rag', cls: diffToRatingClass(diff), diff: diff, national: national, signed: raw - national };
    }
    return { lookup: lookup, benchmark: benchmark, display: display, compare: compare };
  }

  var api = {
    normalisePeriod: normalisePeriod, mappingFor: mappingFor, diffToRatingClass: diffToRatingClass, create: create,
    purpleClass: purpleClass, rangeOf: rangeOf,
    OVERALL_METRIC: OVERALL_METRIC, PP_METRIC: PP_METRIC, NO_BENCHMARK_CLASS: NO_BENCHMARK_CLASS, NO_BENCHMARK_TITLE: NO_BENCHMARK_TITLE
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SoapNatAvg = api;
})(typeof window !== 'undefined' ? window : this);
