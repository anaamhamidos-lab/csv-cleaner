// Clean CSV: all processing happens in the browser. No upload.
(function (root) {
  function detectDelimiter(text) {
    var line = text.split(/\r?\n/).slice(0, 5).join("\n");
    var best = ",", bestN = -1;
    [",", ";", "\t", "|"].forEach(function (d) {
      var n = line.split(d).length - 1;
      if (n > bestN) { bestN = n; best = d; }
    });
    return best;
  }
  function parseCSV(text, delim) {
    text = text.replace(/^\uFEFF/, "");
    var rows = [], row = [], field = "", inQ = false, i = 0;
    while (i < text.length) {
      var c = text[i];
      if (inQ) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        field += c; i++; continue;
      }
      if (c === '"') { inQ = true; i++; continue; }
      if (c === delim) { row.push(field); field = ""; i++; continue; }
      if (c === "\r") { i++; continue; }
      if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; i++; continue; }
      field += c; i++;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }
  function toCSV(rows, delim) {
    return rows.map(function (r) {
      return r.map(function (v) {
        v = v == null ? "" : String(v);
        return (v.indexOf(delim) >= 0 || /["\n\r]/.test(v)) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(delim);
    }).join("\n");
  }
  function titleCase(s) {
    return s.toLowerCase().replace(/(^|[\s\-'’.])([a-zà-ÿ])/g, function (m, a, b) { return a + b.toUpperCase(); })
      .replace(/\bMc([a-z])/g, function (m, a) { return "Mc" + a.toUpperCase(); });
  }
  var MONTHS = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12 };
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function validYMD(y, m, d) {
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    var dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }
  // returns "YYYY-MM-DD" or null when not clearly a date. order: "dmy" or "mdy"
  function normDate(s, order) {
    var t = s.trim(), m;
    if ((m = t.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/))) {
      return validYMD(+m[1], +m[2], +m[3]) ? m[1] + "-" + pad(+m[2]) + "-" + pad(+m[3]) : null;
    }
    if ((m = t.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2}|\d{4})$/))) {
      var a = +m[1], b = +m[2], y = +m[3];
      if (m[3].length === 2) y += y < 50 ? 2000 : 1900;
      var d = order === "dmy" ? a : b, mo = order === "dmy" ? b : a;
      if (validYMD(y, mo, d)) return y + "-" + pad(mo) + "-" + pad(d);
      return null;
    }
    if ((m = t.match(/^(\d{1,2})[ \-]([A-Za-z]{3,9})\.?,?[ \-](\d{4})$/))) {
      var mo2 = MONTHS[m[2].toLowerCase().slice(0, 4)] || MONTHS[m[2].toLowerCase().slice(0, 3)];
      if (mo2 && validYMD(+m[3], mo2, +m[1])) return m[3] + "-" + pad(mo2) + "-" + pad(+m[1]);
      return null;
    }
    if ((m = t.match(/^([A-Za-z]{3,9})\.? (\d{1,2}),? (\d{4})$/))) {
      var mo3 = MONTHS[m[1].toLowerCase().slice(0, 4)] || MONTHS[m[1].toLowerCase().slice(0, 3)];
      if (mo3 && validYMD(+m[3], mo3, +m[2])) return m[3] + "-" + pad(mo3) + "-" + pad(+m[2]);
      return null;
    }
    return null;
  }
  // opts: trim, emptyRows, dedupe, dedupeCol (-1 = whole row), lowerEmails, titleNames (array of col idx),
  //       dates (array col idx), dateOrder, splitName (col idx or -1)
  function clean(rows, opts) {
    var log = { trimmed: 0, emptyRowsRemoved: 0, duplicatesRemoved: 0, emailsLowered: 0, namesFixed: 0, datesFixed: 0, datesSkipped: 0, namesSplit: 0 };
    if (!rows.length) return { rows: rows, log: log };
    var header = rows[0].slice(), body = rows.slice(1).map(function (r) { return r.slice(); });
    var width = header.length;
    body.forEach(function (r) { while (r.length < width) r.push(""); });
    if (opts.trim) {
      header = header.map(function (v) { return v.replace(/\s+/g, " ").trim(); });
      body.forEach(function (r) {
        for (var i = 0; i < r.length; i++) {
          var n = r[i].replace(/[\u00A0\u200B]/g, " ").replace(/\s+/g, " ").trim();
          if (n !== r[i]) { log.trimmed++; r[i] = n; }
        }
      });
    }
    if (opts.lowerEmails) {
      body.forEach(function (r) {
        for (var i = 0; i < r.length; i++) {
          if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r[i]) && r[i] !== r[i].toLowerCase()) { r[i] = r[i].toLowerCase(); log.emailsLowered++; }
        }
      });
    }
    (opts.titleNames || []).forEach(function (ci) {
      body.forEach(function (r) {
        var n = titleCase(r[ci]);
        if (r[ci] && n !== r[ci]) { r[ci] = n; log.namesFixed++; }
      });
    });
    (opts.dates || []).forEach(function (ci) {
      body.forEach(function (r) {
        if (!r[ci]) return;
        var n = normDate(r[ci], opts.dateOrder || "dmy");
        if (n === null) { log.datesSkipped++; return; }
        if (n !== r[ci]) { r[ci] = n; log.datesFixed++; }
      });
    });
    if (opts.splitName >= 0 && opts.splitName != null) {
      var si = opts.splitName;
      header.splice(si + 1, 0, "Last name");
      header[si] = header[si] + " (first)";
      body.forEach(function (r) {
        var v = r[si], last = "", first = v;
        if (v.indexOf(",") > 0) { var cp = v.split(","); last = cp[0].trim(); first = cp.slice(1).join(",").trim(); }
        else { var parts = v.split(" "); last = parts.length > 1 ? parts.pop() : ""; first = parts.join(" "); }
        r[si] = first;
        r.splice(si + 1, 0, last);
        if (last) log.namesSplit++;
      });
    }
    if (opts.emptyRows) {
      var before = body.length;
      body = body.filter(function (r) { return r.some(function (v) { return v !== "" && v.trim() !== ""; }); });
      log.emptyRowsRemoved = before - body.length;
    }
    if (opts.dedupe) {
      var seen = {}, out = [], dc = opts.dedupeCol == null ? -1 : opts.dedupeCol;
      if (opts.splitName >= 0 && opts.splitName != null && dc > opts.splitName) dc++;
      body.forEach(function (r) {
        var key = dc >= 0 ? r[dc].toLowerCase() : JSON.stringify(r.map(function (v) { return v.toLowerCase(); }));
        if (dc >= 0 && key === "") { out.push(r); return; }
        if (seen[key]) { log.duplicatesRemoved++; return; }
        seen[key] = 1; out.push(r);
      });
      body = out;
    }
    return { rows: [header].concat(body), log: log };
  }
  var api = { detectDelimiter: detectDelimiter, parseCSV: parseCSV, toCSV: toCSV, clean: clean, normDate: normDate, titleCase: titleCase };
  if (typeof module !== "undefined") module.exports = api; else root.CsvCleaner = api;
})(typeof window !== "undefined" ? window : this);
