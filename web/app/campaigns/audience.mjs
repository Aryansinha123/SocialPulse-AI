export const maxBytes = 5 * 1024 * 1024;
export const fields = {
  customer_id: ["customerid", "userid", "clientid", "subscriberid", "id"],
  eligible: ["eligible", "iseligible", "eligibility", "optin", "optedin"],
  segment: ["segment", "audiencegroup", "customersegment", "group"]
};

const normalize = name => name.toLowerCase().replace(/[\s_-]/g, "");

export function parseCSV(text) {
  const rows = [];
  let cells = [], value = "", quoted = false, closed = false, line = 1, start = 1;
  function finishCell() {
    if (cells.length >= 50) throw Error("Use at most 50 columns.");
    cells.push(value);
    value = "";
    closed = false;
  }
  function finishRow() {
    if (!cells.length && !value && !closed) return;
    finishCell();
    if (rows.length && cells.length !== rows[0].cells.length)
      throw Error("Row " + start + " has the wrong number of columns. Check commas and quotes.");
    rows.push({ line: start, cells });
    if (rows.length > 50001) throw Error("Use at most 50,000 customers.");
    cells = [];
  }
  for (let i = text.startsWith("\uFEFF") ? 1 : 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\0") throw Error("Choose a UTF-8 CSV file.");
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { value += '"'; i++; }
        else { quoted = false; closed = true; }
      } else {
        if (c === "\n" || (c === "\r" && text[i+1] !== "\n")) line++;
        value += c;
      }
    } else if (c === ",") finishCell();
    else if (c === "\r" || c === "\n") {
      finishRow();
      if (c === "\r" && text[i+1] === "\n") i++;
      start = ++line;
    } else if (closed || (c === '"' && value)) {
      throw Error("Row " + start + " has misplaced quotes. Quote the entire field.");
    } else if (c === '"') quoted = true;
    else value += c;
    if (value.length > 4096) throw Error("Row " + start + " has a field longer than 4,096 characters.");
  }
  if (quoted) throw Error("Close the quoted field on row " + start + ".");
  finishRow();
  if (rows.length < 2) throw Error("Include a header and at least one customer.");
  const headers = rows.shift().cells.map(s => s.trim());
  const keys = headers.map(normalize);
  if (headers.some(h => h.length > 80 || /[\x00-\x1f]/.test(h)) || keys.includes("") || new Set(keys).size !== keys.length)
    throw Error("Give each column a unique, non-empty header of up to 80 characters.");
  return { headers, rows };
}

export function parseAudience(text) {
  const { headers, rows } = parseCSV(text);
  const keys = headers.map(normalize);
  if (keys.some(k => /^(email(address)?|phone(number)?|mobile(number)?|fullname|firstname|lastname|address|converted|conversion|outcome|treatment|exposure)$/.test(k)))
    throw Error("Remove contact details, treatment and outcome columns. Use pseudonymous customer IDs.");
  const mapping = {};
  for (const [field, aliases] of Object.entries(fields)) {
    const matches = keys.flatMap((key, i) => aliases.includes(key) ? [i] : []);
    mapping[field] = matches.length === 1 ? matches[0] : -1;
  }
  return { headers, rows, mapping };
}

export function validateAudience(file, map) {
  const indices = Object.keys(fields).map(key => map[key]);
  const selected = indices.filter(i => i !== -1);
  if (indices.slice(0, 2).includes(-1) || selected.some(i => !Number.isInteger(i) || i < 0 || i >= file.headers.length))
    return { error: "Choose columns for customer ID and eligibility." };
  if (new Set(selected).size !== selected.length) return { error: "Use a different column for each field." };
  const seen = new Map(), records = [], issues = [];
  let count = 0;
  function issue(line, reason) {
    count++;
    if (issues.length < 10) issues.push("Row " + line + " · " + reason);
  }
  for (const {cells, line} of file.rows) {
    const id = cells[map.customer_id], flag = cells[map.eligible].trim();
    const segment = map.segment === -1 ? "" : cells[map.segment].trim();
    if (!id || id !== id.trim() || id.length > 128 || /[@\x00-\x1f]/.test(id))
      issue(line, "Use a pseudonymous customer ID of 1–128 characters without surrounding spaces.");
    else if (seen.has(id)) issue(line, "Duplicate customer ID. Keep a single record including row " + seen.get(id) + ".");
    else seen.set(id, line);
    if (!/^[01]$/.test(flag)) issue(line, "Set eligible to 1 or 0.");
    if (segment.length > 80 || /[@\x00-\x1f]/.test(segment)) issue(line, "Use a short segment label without contact details (80 characters max).");
    records.push({ customer_id: id, eligible: Number(flag), segment });
  }
  if (count) return { error: count + " issues found. Fix the CSV and choose it again.", issues };
  const eligible = records.reduce((sum, r) => sum + r.eligible, 0);
  return { records, eligible, segments: new Set(records.map(r => r.segment).filter(Boolean)).size };
}
