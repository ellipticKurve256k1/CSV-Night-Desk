import "./styles.css";

const app = document.querySelector("#app");

app.innerHTML = `
  <div class="page">
    <header class="hero">
      <p class="eyebrow">DATA WORKSPACE</p>
      <h1>CSV Night Desk</h1>
      <p class="subtitle">Drop a CSV file or upload one to inspect it instantly.</p>
    </header>

    <section class="panel upload-panel">
      <div id="dropZone" class="drop-zone" tabindex="0" aria-label="Drop CSV file here">
        <p class="drop-title">Drop CSV file here</p>
        <p class="drop-hint">or use the upload button</p>
        <button id="uploadBtn" class="upload-btn" type="button">Upload</button>
        <input id="fileInput" type="file" accept=".csv,text/csv" hidden />
      </div>
      <p id="statusText" class="status" aria-live="polite">Waiting for a CSV file.</p>
    </section>

    <section class="panel table-panel">
      <div class="column-picker">
        <p class="field-label">Display columns</p>
        <div class="column-tags-wrap">
          <div id="columnTags" class="column-tags">
            <span class="column-placeholder">Load a CSV file to choose columns.</span>
          </div>
          <button id="resetColumnsBtn" class="reset-columns hidden" type="button">Reset</button>
        </div>
      </div>

      <div class="meta">
        <span id="fileMeta" class="chip">File: -</span>
        <span id="rowMeta" class="chip">Rows: 0</span>
        <span id="colMeta" class="chip">Columns: 0</span>
      </div>

      <div id="emptyState" class="empty-state">
        <p>No data loaded yet.</p>
      </div>

      <div id="tableWrap" class="table-wrap hidden">
        <table id="dataTable" style="--col-count: 1">
          <thead id="tableHead"></thead>
          <tbody id="tableBody"></tbody>
        </table>
      </div>
    </section>
  </div>
`;

const dropZone = document.querySelector("#dropZone");
const uploadBtn = document.querySelector("#uploadBtn");
const fileInput = document.querySelector("#fileInput");
const statusText = document.querySelector("#statusText");
const columnTags = document.querySelector("#columnTags");
const resetColumnsBtn = document.querySelector("#resetColumnsBtn");
const fileMeta = document.querySelector("#fileMeta");
const rowMeta = document.querySelector("#rowMeta");
const colMeta = document.querySelector("#colMeta");
const emptyState = document.querySelector("#emptyState");
const emptyStateMessage = emptyState.querySelector("p");
const tableWrap = document.querySelector("#tableWrap");
const dataTable = document.querySelector("#dataTable");
const tableHead = document.querySelector("#tableHead");
const tableBody = document.querySelector("#tableBody");

const state = {
  fileName: "",
  headers: [],
  rows: [],
  visibleColumnIndexes: []
};

uploadBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", (event) => {
  const [file] = event.target.files ?? [];
  if (file) {
    loadFile(file);
  }
});
resetColumnsBtn.addEventListener("click", restoreAllColumns);

dropZone.addEventListener("dragenter", (event) => {
  event.preventDefault();
  dropZone.classList.add("is-dragging");
});

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("is-dragging");
});

dropZone.addEventListener("dragleave", (event) => {
  if (!dropZone.contains(event.relatedTarget)) {
    dropZone.classList.remove("is-dragging");
  }
});

dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("is-dragging");
  const [file] = event.dataTransfer?.files ?? [];
  if (file) {
    loadFile(file);
  }
});

dropZone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    fileInput.click();
  }
});

window.addEventListener("dragover", (event) => event.preventDefault());
window.addEventListener("drop", (event) => event.preventDefault());

async function loadFile(file) {
  statusText.textContent = "Reading file...";

  try {
    const rawText = await file.text();
    const text = rawText.replace(/^\uFEFF/, "");
    const delimiter = detectDelimiter(text);
    const rows = parseCSV(text, delimiter);
    const filledRows = rows.filter((row) => row.some((cell) => cell.trim() !== ""));

    if (filledRows.length === 0) {
      throw new Error("File is empty.");
    }

    const [headerRow, ...dataRows] = filledRows;
    const headers = headerRow.map((cell, index) => cell.trim() || `Column ${index + 1}`);
    const columnCount = Math.max(headers.length, ...dataRows.map((row) => row.length));

    if (headers.length < columnCount) {
      for (let i = headers.length; i < columnCount; i += 1) {
        headers.push(`Column ${i + 1}`);
      }
    }

    const normalizedData = dataRows.map((row) => {
      const normalizedRow = row.slice();
      while (normalizedRow.length < columnCount) {
        normalizedRow.push("");
      }
      return normalizedRow;
    });

    state.fileName = file.name;
    state.headers = headers;
    state.rows = normalizedData;
    state.visibleColumnIndexes = headers.map((_, index) => index);

    renderColumnTags();
    renderVisibleTable();

    fileMeta.textContent = `File: ${file.name}`;
    rowMeta.textContent = `Rows: ${normalizedData.length}`;
    updateColumnMeta();
    statusText.textContent = `Loaded "${file.name}" successfully.`;
  } catch (error) {
    clearTable();
    statusText.textContent = `Could not parse CSV: ${error.message}`;
  } finally {
    fileInput.value = "";
  }
}

function renderVisibleTable() {
  const visibleIndexes = state.visibleColumnIndexes;

  if (state.headers.length === 0) {
    tableHead.textContent = "";
    tableBody.textContent = "";
    emptyStateMessage.textContent = "No data loaded yet.";
    emptyState.classList.remove("hidden");
    tableWrap.classList.add("hidden");
    applyTableDensity(1);
    return;
  }

  if (visibleIndexes.length === 0) {
    tableHead.textContent = "";
    tableBody.textContent = "";
    emptyStateMessage.textContent = "No columns selected. Click a red column tag to show it again.";
    emptyState.classList.remove("hidden");
    tableWrap.classList.add("hidden");
    applyTableDensity(1);
    return;
  }

  const visibleHeaders = visibleIndexes.map((index) => state.headers[index]);
  const visibleRows = state.rows.map((row) => visibleIndexes.map((index) => row[index] ?? ""));

  tableHead.textContent = "";
  tableBody.textContent = "";
  applyTableDensity(visibleHeaders.length);

  const headRow = document.createElement("tr");
  visibleHeaders.forEach((header) => {
    const th = document.createElement("th");
    th.textContent = header;
    headRow.appendChild(th);
  });
  tableHead.appendChild(headRow);

  const bodyFragment = document.createDocumentFragment();
  visibleRows.forEach((row) => {
    const tr = document.createElement("tr");
    row.forEach((cell) => {
      const td = document.createElement("td");
      td.textContent = cell;
      tr.appendChild(td);
    });
    bodyFragment.appendChild(tr);
  });
  tableBody.appendChild(bodyFragment);

  emptyState.classList.add("hidden");
  tableWrap.classList.remove("hidden");
}

function clearTable() {
  state.fileName = "";
  state.headers = [];
  state.rows = [];
  state.visibleColumnIndexes = [];
  renderColumnTags();
  applyTableDensity(1);
  tableHead.textContent = "";
  tableBody.textContent = "";
  emptyStateMessage.textContent = "No data loaded yet.";
  fileMeta.textContent = "File: -";
  rowMeta.textContent = "Rows: 0";
  colMeta.textContent = "Columns: 0";
  emptyState.classList.remove("hidden");
  tableWrap.classList.add("hidden");
}

function applyTableDensity(columnCount) {
  dataTable.style.setProperty("--col-count", String(columnCount));
  dataTable.classList.toggle("dense", columnCount >= 12);
  dataTable.classList.toggle("super-dense", columnCount >= 20);
}

function updateColumnMeta() {
  if (state.headers.length === 0) {
    colMeta.textContent = "Columns: 0";
    return;
  }

  colMeta.textContent = `Columns: ${state.visibleColumnIndexes.length}/${state.headers.length}`;
}

function renderColumnTags() {
  columnTags.textContent = "";
  resetColumnsBtn.classList.add("hidden");

  if (state.headers.length === 0) {
    const placeholder = document.createElement("span");
    placeholder.className = "column-placeholder";
    placeholder.textContent = "Load a CSV file to choose columns.";
    columnTags.appendChild(placeholder);
    return;
  }

  const visibleIndexSet = new Set(state.visibleColumnIndexes);
  state.headers.forEach((header, columnIndex) => {
    const isVisible = visibleIndexSet.has(columnIndex);
    const tag = document.createElement("span");
    tag.className = isVisible ? "column-tag" : "column-tag is-hidden";

    const name = document.createElement("span");
    name.className = "column-name";
    name.textContent = header;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "column-remove";
    removeBtn.setAttribute("aria-label", `${isVisible ? "Hide" : "Show"} column ${header}`);
    removeBtn.textContent = "x";
    removeBtn.addEventListener("click", () => toggleColumn(columnIndex));

    tag.appendChild(name);
    tag.appendChild(removeBtn);
    columnTags.appendChild(tag);
  });

  if (state.visibleColumnIndexes.length < state.headers.length) {
    resetColumnsBtn.classList.remove("hidden");
  }
}

function toggleColumn(columnIndex) {
  const isVisible = state.visibleColumnIndexes.includes(columnIndex);
  if (isVisible) {
    state.visibleColumnIndexes = state.visibleColumnIndexes.filter((index) => index !== columnIndex);
  } else {
    state.visibleColumnIndexes = [...state.visibleColumnIndexes, columnIndex].sort((a, b) => a - b);
  }

  renderColumnTags();
  renderVisibleTable();
  updateColumnMeta();
  if (state.visibleColumnIndexes.length === 0) {
    statusText.textContent = "No columns visible. Click any red column tag to restore it.";
    return;
  }

  statusText.textContent = `Showing ${state.visibleColumnIndexes.length} of ${state.headers.length} columns.`;
}

function restoreAllColumns() {
  if (state.headers.length === 0) {
    return;
  }

  state.visibleColumnIndexes = state.headers.map((_, index) => index);
  renderColumnTags();
  renderVisibleTable();
  updateColumnMeta();
  statusText.textContent = `Showing all ${state.headers.length} columns.`;
}

function detectDelimiter(text) {
  const line = text.split(/\r?\n/).find((value) => value.trim().length > 0) ?? "";
  const candidates = [",", ";", "\t", "|"];

  let winner = ",";
  let maxCount = -1;

  candidates.forEach((candidate) => {
    const count = (line.match(new RegExp(escapeRegExp(candidate), "g")) ?? []).length;
    if (count > maxCount) {
      maxCount = count;
      winner = candidate;
    }
  });

  return winner;
}

function parseCSV(text, delimiter = ",") {
  const rows = [];
  let row = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (insideQuotes) {
      if (char === '"' && nextChar === '"') {
        value += '"';
        i += 1;
      } else if (char === '"') {
        insideQuotes = false;
      } else {
        value += char;
      }
      continue;
    }

    if (char === '"') {
      insideQuotes = true;
      continue;
    }

    if (char === delimiter) {
      row.push(value);
      value = "";
      continue;
    }

    if (char === "\n") {
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
      continue;
    }

    if (char === "\r") {
      continue;
    }

    value += char;
  }

  if (insideQuotes) {
    throw new Error("Unclosed quoted value.");
  }

  row.push(value);
  rows.push(row);
  return rows;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

clearTable();
