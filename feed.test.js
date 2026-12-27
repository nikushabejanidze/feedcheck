const test = require("node:test");
const assert = require("node:assert/strict");
const { audit, exportCsv, sample } = require("./feed.js");
const head = "sku,name,price,stock\n";
const checked = raw => audit(head + raw);

test("demo splits into six accepted and four flagged items", () => {
  const rows = audit(sample);
  assert.equal(rows.length, 10);
  assert.deepEqual(rows.filter(r => r.issues.length).map(r => r.line), [3, 5, 7, 8]);
});
test("accepts a BOM, different header order, CRLF, whitespace and zeroes", () => {
  const [row] = audit("\ufeffSTOCK, name, SKU ,price\r\n0, ჩაი ,001,0.00\r\n");
  assert.deepEqual(row.values, ["001", "ჩაი", "0.00", "0"]);
  assert.deepEqual(row.issues, []);
});
test("quoted newlines, quotes and commas preserve the next physical line", () => {
  const rows = checked('a,"6"" cup,\nblue",9,1\n\nb,Blue,1,2');
  assert.equal(rows[0].values[1], '6" cup,\nblue');
  assert.equal(rows[1].line, 5);
});
test("all members of a duplicate group are withheld", () => {
  const rows = checked("x,Tea,1,1\n X ,Tea,2,0\nx,Tea,3,2");
  assert.ok(rows.every(r => r.issues[0].startsWith("Duplicate SKU")));
  assert.equal(exportCsv(rows).trim().split("\n").length, 1);
});
test("collects multiple problems per row", () => {
  assert.equal(checked(",,0.001,-1")[0].issues.length, 4);
  assert.equal(checked("a,b,1,2,3")[0].issues[0], "Expected four columns");
});
test("rejects malformed quotes and wrong or repeated headers", () => {
  for (const s of ['a,"bad,1,0', 'a,"b"x,1,1', 'a,b"c,1,1']) assert.throws(() => checked(s), /quote/);
  for (const s of ["", "name,name,price,stock", "a;b;c;d"]) assert.throws(() => audit(s), /headers/);
  assert.throws(() => audit(head), /at least one/);
});
test("clean export can be imported again without any flags", () => {
  const rows = audit(sample);
  assert.deepEqual(audit(exportCsv(rows)).map(r => r.values),
    rows.filter(r => !r.issues.length).map(r => r.values));
});
test("formula-like inputs are quarantined and escaped in the report", () => {
  const rows = checked('z,  =1+1,0,4\ny,@A,-7,3');
  const report = exportCsv(rows, true);
  assert.ok(rows.every(r => r.issues.includes("Formula-like text")));
  for (const pattern of ["'=1+1", "'@A", "'-7"]) assert.ok(report.includes(pattern));
});
test("rejects oversize input and reports empty rows correctly", () => {
  assert.throws(() => checked("a,b,1,1\n".repeat(10001)), /10,000/);
  assert.throws(() => checked("x".repeat(1000001)), /million/);
  assert.equal(checked("\n \n,,,\n")[0].line, 4);
});
