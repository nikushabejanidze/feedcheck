/* Pure validation routines shared by the browser and the Node test suite. */
const FeedCheck = (() => {
  "use strict";
  const fields = ["sku", "name", "price", "stock"];
  const limit = 10000;
  const sample = `sku,name,price,stock
SK-101,"Oak tray, small",24.50,8
SK-102,Glass tumbler,12.00,17
SK-103,Canvas tote,19.95,4
SK-104,Ceramic jug,free,6
SK-105,Tea towel,9.00,0
sk-102,Glass tumbler,14.00,5
SK-106,,8.50,-2
SK-107,ფინჯანი,15.00,11
SK-108,"Notebook ""Grid""",6.50,22
SK-109,Desk lamp,74.25,3`;

  // Keep the physical start line so users can find even a multiline record.
  function parse(input) {
    if (input.length > 1_000_000) throw new Error("Use a CSV under one million characters.");
    const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    const rows = [];
    let line = 1, start = 1, cells = [], value = "", quoted = false, closed = false;
    function endCell() {
      cells.push(value.trim());
      if (cells.length > 100) throw new Error("Too many columns on line " + start);
      value = "";
      closed = false;
    }
    for (let i = 0; i <= text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === undefined) throw new Error("Unclosed quote on line " + start);
        if (ch === '"') {
          if (text[i + 1] === '"') { value += '"'; i++; }
          else { quoted = false; closed = true; }
        } else {
          value += ch;
          if (ch === "\n") line++;
        }
      } else if (ch === "," || ch === "\n" || ch === undefined) {
        endCell();
        if (ch === ",") continue;
        if (cells.length > 1 || cells[0]) rows.push({ line: start, cells });
        if (rows.length > limit + 1) throw new Error("Split files larger than 10,000 products.");
        cells = [];
        start = ++line;
      } else if (closed) {
        if (!/[ \t]/.test(ch)) throw new Error("Unexpected text after a quote on line " + line);
      } else if (ch === '"') {
        if (value.trim()) throw new Error("Unexpected quote on line " + line);
        quoted = true;
      } else value += ch;
    }
    return rows;
  }

  const unsafe = value => /^[=+@\-\uFF1D\uFF0B\uFF0D\uFF20]/u.test(value.trimStart());

  function audit(text) {
    const [header, ...rows] = parse(text);
    const keys = header?.cells.map(s => s.toLowerCase()) || [];
    if (keys.length !== fields.length || !fields.every(key => keys.includes(key))) {
      throw new Error("Use exactly four headers: sku, name, price, stock (any order).");
    }
    if (!rows.length) throw new Error("Add at least one product below the header.");
    const order = fields.map(key => keys.indexOf(key));
    const groups = new Map();
    const records = rows.map(({ line, cells }) => {
      const values = order.map(index => cells[index] ?? "");
      const [sku, name, price, stock] = values;
      const issues = [];
      if (cells.length !== fields.length) issues.push("Expected four columns");
      if (!sku) issues.push("Missing SKU");
      else {
        const key = sku.toUpperCase();
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(line);
      }
      if (!name) issues.push("Missing name");
      if (!/^\d{1,9}(\.\d{1,2})?$/.test(price)) issues.push("Invalid price");
      if (!/^\d{1,9}$/.test(stock)) issues.push("Invalid stock");
      if (unsafe(sku) || unsafe(name)) issues.push("Formula-like text");
      return { line, values, issues };
    });
    // Withhold the whole duplicate group. Choosing the first price can lose data.
    for (const record of records) {
      const group = groups.get(record.values[0].toUpperCase());
      if (group?.length > 1) {
        const other = group[0] === record.line ? group[1] : group[0];
        record.issues.push("Duplicate SKU (see line " + other + ")");
      }
    }
    return records;
  }

  function exportCsv(records, report = false) {
    const data = [report ? ["line", ...fields, "issues"] : fields];
    for (const { line, values, issues } of records) {
      if (report && issues.length) data.push([line, ...values, issues.join(" / ")]);
      if (!report && !issues.length) data.push(values);
    }
    function escapeCell(cell) {
      let text = String(cell);
      if (unsafe(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return data.map(row => row.map(escapeCell).join(",")).join("\r\n") + "\r\n";
  }

  return Object.freeze({ sample, audit, exportCsv });
})();
if (typeof module !== "undefined") module.exports = FeedCheck;
