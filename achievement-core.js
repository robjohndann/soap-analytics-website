/* V94 achievement-core.js — the GCSE / Post-16 (A Level) comparison rules used by the Attendance/Performance dashboard.
   The constants and colour logic are COPIES of the ones in soap-page.html (which is not refactored in V94); the test
   tests/t_achievement_drift.cjs fails if any of them differs from soap-page.html. Pure functions: no network, no DOM.
   Preserved SOAP handling: Progress 8 is N/A (school and national) for 2024/25 and 2025/26; blank is shown as a dash;
   PPE1 / PPE2 / Predicted compare with the 2025/26 national figure; the National column is never shaded; Average A Level
   Grade and Average Applied General Grade take the colour of their linked APS row; a missing national figure means no colour.
   Revision 3: summary() produces the four dashboard cards (Strength, Improvement, Regression, Main Concern). Every measure is judged on its
   OWN scale (the same band thresholds the table colours use), so a Progress 8 move of 0.3 is never ranked against a 3 point move in a
   percentage: standing is the gap to national divided by the metric's 'high' band; change is the year-on-year move divided by its 'mid' band.
   A change is only reported when it is at least half of the metric's 'mid' band, and only in the direction it moved: no improvement or
   regression is ever manufactured from noise or from the smallest of a set of moves that all went the same way. */
(function (root) {
  'use strict';

  var YEARS = ['2022/23', '2023/24', '2024/25', '2025/26'];
  var CURRENT_CYCLE_COLS = ['PPE1', 'PPE2', 'Predicted'];
  var COMPARISON_YEAR_FOR_CURRENT_CYCLE = '2025/26';

  var GCSE_ROWS = ['Progress 8', 'Progress 8 - Disadvantaged', 'Attainment 8 Average Grade', 'Attainment 8 Average Grade - Disadvantaged', 'English & Maths Grade 4+ %', 'English & Maths Grade 4+ % - Disadvantaged', 'English & Maths Grade 5+ %', 'English & Maths Grade 5+ % - Disadvantaged', 'EBacc Entry %', 'EBacc APS'];
  var POST16_ROWS = ['Average A Level Grade', 'A Level APS (Per Entry)', 'A*–A %', 'A*–B %', 'A*–C %', 'A*–E %', 'Average Applied General Grade', 'Applied General APS (Per Entry)'];

  var GCSE_COLOUR_BANDS = {
    'Progress 8': { high: 0.75, mid: 0.25 },
    'Progress 8 - Disadvantaged': { high: 0.75, mid: 0.25 },
    'Attainment 8 Average Grade': { high: 0.6, mid: 0.3 },
    'Attainment 8 Average Grade - Disadvantaged': { high: 0.6, mid: 0.3 },
    'English & Maths Grade 4+ %': { high: 15, mid: 5 },
    'English & Maths Grade 4+ % - Disadvantaged': { high: 15, mid: 5 },
    'English & Maths Grade 5+ %': { high: 15, mid: 5 },
    'English & Maths Grade 5+ % - Disadvantaged': { high: 15, mid: 5 },
    'EBacc Entry %': { high: 15, mid: 5 },
    'A*–A %': { high: 15, mid: 5 },
    'A*–B %': { high: 15, mid: 5 },
    'A*–C %': { high: 15, mid: 5 },
    'A*–E %': { high: 15, mid: 5 },
    'EBacc APS': { high: 0.6, mid: 0.3 },
    'A Level APS (Per Entry)': { high: 15, mid: 5 },
    'Applied General APS (Per Entry)': { high: 15, mid: 5 }
  };
  var GCSE_LINKED_GRADE_ROWS = {
    'Average A Level Grade': 'A Level APS (Per Entry)',
    'Average Applied General Grade': 'Applied General APS (Per Entry)'
  };
  // Revision 3: a year-on-year move is reported only when it is at least this fraction of the metric's own 'mid' band
  // (Progress 8 0.125; Attainment 8 / EBacc APS 0.15; percentages and A Level / Applied General points 2.5).
  var CHANGE_FRACTION = 0.5;
  var PROGRESS8_NA_ROWS = ['Progress 8', 'Progress 8 - Disadvantaged'];
  var PROGRESS8_NA_YEARS = ['2024/25', '2025/26'];

  function bandedDiffClass(diff, bands) {
    if (diff >= bands.high) return 'rs-exceptional';
    if (diff >= bands.mid) return 'rs-strong';
    if (diff >= -bands.mid) return 'rs-expected';
    if (diff >= -bands.high) return 'rs-attention';
    return 'rs-urgent';
  }
  function num(v) { if (v === null || v === undefined) return NaN; var n = parseFloat(v); return isFinite(n) ? n : NaN; }

  // achievementRows: achievement_data rows of ONE school. resourceRows: resource_stats rows (any category).
  function create(achievementRows, resourceRows) {
    var sIdx = {}, nIdx = {};
    (achievementRows || []).forEach(function (r) {
      if (!r) return;
      var k = r.category + '\u0001' + r.metric + '\u0001' + r.period;
      if (!(k in sIdx)) sIdx[k] = r.value;
    });
    (resourceRows || []).forEach(function (r) {
      if (!r || (r.category !== 'GCSE Results' && r.category !== 'A Level')) return;
      var k = r.category + '\u0001' + r.metric + '\u0001' + r.period;
      if (!(k in nIdx)) nIdx[k] = r.value;
    });
    function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
    function schoolValue(category, row, col) { var v = sIdx[category + '\u0001' + row + '\u0001' + col]; return blank(v) ? null : String(v); }
    function nationalValue(natCategory, row, year) { var v = nIdx[natCategory + '\u0001' + row + '\u0001' + year]; return blank(v) ? null : String(v); }
    function isNA(row, col) { return PROGRESS8_NA_ROWS.indexOf(row) >= 0 && PROGRESS8_NA_YEARS.indexOf(col) >= 0; }
    function comparisonYear(col) { return CURRENT_CYCLE_COLS.indexOf(col) >= 0 ? COMPARISON_YEAR_FOR_CURRENT_CYCLE : col; }

    // Colour for a School cell. '' when no colour applies (no value, no national figure, not a banded row).
    function colourClass(category, natCategory, row, col) {
      var year = comparisonYear(col);
      function national(metric) { return num(nationalValue(natCategory, metric, year)); }
      if (GCSE_LINKED_GRADE_ROWS[row]) {
        var linked = GCSE_LINKED_GRADE_ROWS[row], lb = GCSE_COLOUR_BANDS[linked];
        if (!lb) return '';
        var lraw = num(schoolValue(category, linked, col)), lnat = national(linked);
        if (isNaN(lraw) || isNaN(lnat)) return '';
        return bandedDiffClass(lraw - lnat, lb);
      }
      var bands = GCSE_COLOUR_BANDS[row];
      if (!bands) return '';
      if (isNA(row, col)) return '';
      var raw = num(schoolValue(category, row, col)), nat = national(row);
      if (isNaN(raw) || isNaN(nat)) return '';
      return bandedDiffClass(raw - nat, bands);
    }
    // Columns worth showing: the four years always; PPE1 / PPE2 / Predicted only when the school has a value in them.
    function columns(category, rows) {
      var cols = YEARS.slice();
      CURRENT_CYCLE_COLS.forEach(function (c) { if (rows.some(function (r) { return schoolValue(category, r, c) !== null; })) cols.push(c); });
      return cols;
    }
    function hasAnyData(category, rows) {
      return rows.some(function (r) { return YEARS.concat(CURRENT_CYCLE_COLS).some(function (c) { return schoolValue(category, r, c) !== null; }); });
    }
    // Numeric series for a chart: school value per column, null for N/A / blank / non-numeric.
    function schoolSeries(category, row, cols) {
      return cols.map(function (c) { if (isNA(row, c)) return null; var n = num(schoolValue(category, row, c)); return isNaN(n) ? null : n; });
    }
    // National series: only the four year columns carry a figure; PPE / Predicted columns are null (the table compares them with 2025/26).
    function nationalSeries(natCategory, row, cols) {
      return cols.map(function (c) { if (YEARS.indexOf(c) < 0 || isNA(row, c)) return null; var n = num(nationalValue(natCategory, row, c)); return isNaN(n) ? null : n; });
    }
    // Revision 3 — the four summary cards. rows: the section's measures (GCSE_ROWS or POST16_ROWS). Annual results only (the four YEARS):
    // PPE1 / PPE2 / Predicted are in-year estimates and never feed a card. Only banded measures take part (grade labels do not).
    function annualItems(category, natCategory, rows, year) {
      var out = [];
      rows.forEach(function (r) {
        var bands = GCSE_COLOUR_BANDS[r];
        if (!bands || isNA(r, year)) return;
        var sv = num(schoolValue(category, r, year));
        if (isNaN(sv)) return;
        out.push({ row: r, year: year, school: sv, national: num(nationalValue(natCategory, r, year)), bands: bands });
      });
      return out;
    }
    function summary(category, natCategory, rows) {
      var res = { standingYear: null, strength: null, concern: null, standingComparable: false, changeYear: null, prevYear: null, improvement: null, regression: null,
                  changeComparable: false, changes: [], standing: [] };
      var yi, y;
      // Standing: latest year in which at least one banded measure has both a school and a national figure.
      for (yi = YEARS.length - 1; yi >= 0 && res.standingYear === null; yi--) {
        y = YEARS[yi];
        var items = annualItems(category, natCategory, rows, y).filter(function (it) { return !isNaN(it.national); }).map(function (it) {
          var diff = it.school - it.national;
          return { row: it.row, year: y, school: it.school, national: it.national, diff: diff, ratio: diff / it.bands.high, cls: bandedDiffClass(diff, it.bands) };
        });
        if (items.length) { res.standingYear = y; res.standing = items; res.standingComparable = true; }
      }
      if (res.standing.length) {
        var best = res.standing[0], worst = res.standing[0];
        res.standing.forEach(function (it) { if (it.ratio > best.ratio) best = it; if (it.ratio < worst.ratio) worst = it; });
        if (best.cls === 'rs-exceptional' || best.cls === 'rs-strong') res.strength = best;
        if (worst.cls === 'rs-attention' || worst.cls === 'rs-urgent') res.concern = worst;
      }
      // Change: latest year with any banded school figure, against the immediately preceding academic year.
      var latest = -1;
      for (yi = YEARS.length - 1; yi >= 0 && latest < 0; yi--) if (annualItems(category, natCategory, rows, YEARS[yi]).length) latest = yi;
      if (latest > 0) {
        res.changeYear = YEARS[latest]; res.prevYear = YEARS[latest - 1];
        annualItems(category, natCategory, rows, res.changeYear).forEach(function (it) {
          if (isNA(it.row, res.prevYear)) return;
          var prev = num(schoolValue(category, it.row, res.prevYear));
          if (isNaN(prev)) return;
          var change = Math.round((it.school - prev) * 1e6) / 1e6;   // avoid float noise at the threshold
          res.changes.push({ row: it.row, year: res.changeYear, prevYear: res.prevYear, school: it.school, prev: prev, change: change,
                             ratio: change / it.bands.mid, significant: Math.abs(change) >= it.bands.mid * CHANGE_FRACTION });
        });
        res.changeComparable = res.changes.length > 0;
        res.changes.forEach(function (c) {
          if (!c.significant) return;
          if (c.change > 0 && (!res.improvement || c.ratio > res.improvement.ratio)) res.improvement = c;
          if (c.change < 0 && (!res.regression || c.ratio < res.regression.ratio)) res.regression = c;
        });
      }
      return res;
    }
    return { schoolValue: schoolValue, nationalValue: nationalValue, isNA: isNA, comparisonYear: comparisonYear, colourClass: colourClass,
             columns: columns, hasAnyData: hasAnyData, schoolSeries: schoolSeries, nationalSeries: nationalSeries, summary: summary };
  }

  var api = { YEARS: YEARS, CURRENT_CYCLE_COLS: CURRENT_CYCLE_COLS, COMPARISON_YEAR_FOR_CURRENT_CYCLE: COMPARISON_YEAR_FOR_CURRENT_CYCLE,
              GCSE_ROWS: GCSE_ROWS, POST16_ROWS: POST16_ROWS, GCSE_COLOUR_BANDS: GCSE_COLOUR_BANDS, GCSE_LINKED_GRADE_ROWS: GCSE_LINKED_GRADE_ROWS,
              PROGRESS8_NA_ROWS: PROGRESS8_NA_ROWS, PROGRESS8_NA_YEARS: PROGRESS8_NA_YEARS, CHANGE_FRACTION: CHANGE_FRACTION, bandedDiffClass: bandedDiffClass, create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AchievementCore = api;
})(typeof window !== 'undefined' ? window : this);
