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

      <div class="meta-row">
        <div class="meta">
          <span id="fileMeta" class="chip">File: -</span>
          <span id="rowMeta" class="chip">Rows: 0</span>
          <span id="colMeta" class="chip">Columns: 0</span>
        </div>
        <button id="exportBtn" class="export-btn" type="button" disabled>Export</button>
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

      <div id="columnModal" class="column-modal hidden" role="dialog" aria-label="Column controls">
        <div class="modal-title-row">
          <p id="modalColumnName" class="modal-title">Column</p>
          <button id="closeColumnModalBtn" class="modal-close" type="button" aria-label="Close modal">x</button>
        </div>

        <div class="modal-section">
          <p class="modal-label">Sort</p>
          <div class="modal-actions">
            <button id="sortAscBtn" class="modal-btn" type="button">Ascending</button>
            <button id="sortDescBtn" class="modal-btn" type="button">Descending</button>
            <button id="clearSortBtn" class="modal-btn ghost" type="button">Clear sort</button>
          </div>
        </div>

        <div class="modal-section">
          <label class="modal-label" for="filterModeSelect">Filter</label>
          <select id="filterModeSelect" class="modal-input">
            <option value="none">No filter</option>
            <option value="value">By exact value</option>
            <option value="lte">Less than or equal</option>
            <option value="gte">More than or equal</option>
          </select>

          <div id="valueFilterGroup" class="filter-input-group hidden">
            <p class="modal-hint">Select one or more values (Cmd/Ctrl-click for multi-select).</p>
            <select id="valueFilterSelect" class="modal-input value-filter-select" multiple size="8"></select>
          </div>

          <div id="numberFilterGroup" class="filter-input-group hidden">
            <input id="numberFilterInput" class="modal-input" type="number" step="any" placeholder="Enter a number" />
          </div>

          <div class="modal-actions">
            <button id="applyFilterBtn" class="modal-btn" type="button">Apply filter</button>
            <button id="clearFilterBtn" class="modal-btn ghost" type="button">Clear filter</button>
          </div>
        </div>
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
const exportBtn = document.querySelector("#exportBtn");
const fileMeta = document.querySelector("#fileMeta");
const rowMeta = document.querySelector("#rowMeta");
const colMeta = document.querySelector("#colMeta");
const emptyState = document.querySelector("#emptyState");
const emptyStateMessage = emptyState.querySelector("p");
const tableWrap = document.querySelector("#tableWrap");
const dataTable = document.querySelector("#dataTable");
const tableHead = document.querySelector("#tableHead");
const tableBody = document.querySelector("#tableBody");
const columnModal = document.querySelector("#columnModal");
const modalColumnName = document.querySelector("#modalColumnName");
const closeColumnModalBtn = document.querySelector("#closeColumnModalBtn");
const sortAscBtn = document.querySelector("#sortAscBtn");
const sortDescBtn = document.querySelector("#sortDescBtn");
const clearSortBtn = document.querySelector("#clearSortBtn");
const filterModeSelect = document.querySelector("#filterModeSelect");
const valueFilterGroup = document.querySelector("#valueFilterGroup");
const valueFilterSelect = document.querySelector("#valueFilterSelect");
const numberFilterGroup = document.querySelector("#numberFilterGroup");
const numberFilterInput = document.querySelector("#numberFilterInput");
const applyFilterBtn = document.querySelector("#applyFilterBtn");
const clearFilterBtn = document.querySelector("#clearFilterBtn");

const state = {
  fileName: "",
  headers: [],
  rows: [],
  visibleColumnIndexes: [],
  columnFilters: {},
  sort: {
    columnIndex: null,
    direction: null
  },
  activeModalColumnIndex: null,
  activeModalAnchor: null
};

uploadBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", (event) => {
  const [file] = event.target.files ?? [];
  if (file) {
    loadFile(file);
  }
});
resetColumnsBtn.addEventListener("click", restoreAllColumns);
closeColumnModalBtn.addEventListener("click", closeColumnModal);
sortAscBtn.addEventListener("click", () => applySort("asc"));
sortDescBtn.addEventListener("click", () => applySort("desc"));
clearSortBtn.addEventListener("click", clearSort);
filterModeSelect.addEventListener("change", updateFilterInputVisibility);
applyFilterBtn.addEventListener("click", applyFilter);
clearFilterBtn.addEventListener("click", clearFilter);
exportBtn.addEventListener("click", exportCurrentViewAsCsv);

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
window.addEventListener("resize", () => {
  if (!columnModal.classList.contains("hidden")) {
    positionColumnModal();
  }
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeColumnModal();
  }
});
document.addEventListener("click", (event) => {
  if (columnModal.classList.contains("hidden")) {
    return;
  }

  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }

  if (columnModal.contains(target) || target.closest(".column-header-btn")) {
    return;
  }

  closeColumnModal();
});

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
    state.columnFilters = {};
    state.sort = {
      columnIndex: null,
      direction: null
    };
    state.activeModalColumnIndex = null;
    state.activeModalAnchor = null;
    closeColumnModal();

    renderColumnTags();
    renderVisibleTable();

    fileMeta.textContent = `File: ${file.name}`;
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
  const processedRows = getProcessedRows();

  if (state.headers.length === 0) {
    tableHead.textContent = "";
    tableBody.textContent = "";
    emptyStateMessage.textContent = "No data loaded yet.";
    emptyState.classList.remove("hidden");
    tableWrap.classList.add("hidden");
    applyTableDensity(1);
    updateRowMeta(0);
    updateExportAvailability();
    return;
  }

  if (visibleIndexes.length === 0) {
    tableHead.textContent = "";
    tableBody.textContent = "";
    emptyStateMessage.textContent = "No columns selected. Click a red column tag to show it again.";
    emptyState.classList.remove("hidden");
    tableWrap.classList.add("hidden");
    applyTableDensity(1);
    updateRowMeta(processedRows.length);
    updateExportAvailability();
    return;
  }

  const visibleHeaders = visibleIndexes.map((index) => state.headers[index]);
  const visibleRows = processedRows.map((row) => visibleIndexes.map((index) => row[index] ?? ""));

  tableHead.textContent = "";
  tableBody.textContent = "";
  applyTableDensity(visibleHeaders.length);

  const headRow = document.createElement("tr");
  visibleHeaders.forEach((header, visibleIndex) => {
    const th = document.createElement("th");
    const sourceColumnIndex = visibleIndexes[visibleIndex];
    th.appendChild(createHeaderButton(header, sourceColumnIndex));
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
  updateRowMeta(processedRows.length);
  updateExportAvailability();

  emptyState.classList.add("hidden");
  tableWrap.classList.remove("hidden");
}

function clearTable() {
  state.fileName = "";
  state.headers = [];
  state.rows = [];
  state.visibleColumnIndexes = [];
  state.columnFilters = {};
  state.sort = {
    columnIndex: null,
    direction: null
  };
  state.activeModalColumnIndex = null;
  state.activeModalAnchor = null;
  closeColumnModal();
  renderColumnTags();
  applyTableDensity(1);
  tableHead.textContent = "";
  tableBody.textContent = "";
  emptyStateMessage.textContent = "No data loaded yet.";
  fileMeta.textContent = "File: -";
  updateRowMeta(0);
  colMeta.textContent = "Columns: 0";
  updateExportAvailability();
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

function updateRowMeta(filteredRowCount) {
  if (state.rows.length === 0) {
    rowMeta.textContent = "Rows: 0";
    return;
  }

  rowMeta.textContent = `Rows: ${filteredRowCount}/${state.rows.length}`;
}

function updateExportAvailability() {
  exportBtn.disabled = state.headers.length === 0 || state.visibleColumnIndexes.length === 0;
}

function getProcessedRows() {
  if (state.rows.length === 0) {
    return [];
  }

  const filteredRows = state.rows.filter((row) => {
    const filterEntries = Object.entries(state.columnFilters);
    return filterEntries.every(([columnIndex, filter]) => matchesFilter(row[Number(columnIndex)] ?? "", filter));
  });

  if (state.sort.columnIndex === null || !state.sort.direction) {
    return filteredRows;
  }

  const sortColumnIndex = state.sort.columnIndex;
  const direction = state.sort.direction;
  return [...filteredRows].sort((leftRow, rightRow) => {
    const comparison = compareValues(leftRow[sortColumnIndex] ?? "", rightRow[sortColumnIndex] ?? "");
    return direction === "asc" ? comparison : -comparison;
  });
}

function matchesFilter(cellValue, filter) {
  if (!filter) {
    return true;
  }

  if (filter.type === "value") {
    const values = Array.isArray(filter.values)
      ? filter.values
      : filter.value === undefined
        ? []
        : [filter.value];
    return values.includes(cellValue);
  }

  const numericCell = parseNumeric(cellValue);
  if (Number.isNaN(numericCell)) {
    return false;
  }

  if (filter.type === "lte") {
    return numericCell <= filter.value;
  }

  if (filter.type === "gte") {
    return numericCell >= filter.value;
  }

  return true;
}

function compareValues(leftValue, rightValue) {
  const leftNumeric = parseNumeric(leftValue);
  const rightNumeric = parseNumeric(rightValue);
  const bothNumeric = !Number.isNaN(leftNumeric) && !Number.isNaN(rightNumeric);

  if (bothNumeric) {
    return leftNumeric - rightNumeric;
  }

  return String(leftValue).localeCompare(String(rightValue), undefined, {
    numeric: true,
    sensitivity: "base"
  });
}

function parseNumeric(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : Number.NaN;
  }

  const raw = String(value).trim();
  if (raw === "") {
    return Number.NaN;
  }

  const normalizedMinus = raw.replace(/\u2212/g, "-");
  const isParenthesisNegative =
    normalizedMinus.startsWith("(") && normalizedMinus.endsWith(")") && normalizedMinus.length > 2;
  const unsigned = isParenthesisNegative ? normalizedMinus.slice(1, -1).trim() : normalizedMinus;

  const stripped = unsigned.replace(/[%$€£¥₩₹\s]/g, "");
  const match = stripped.match(/[-+]?(?:\d[\d,]*(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?/);
  if (!match) {
    return Number.NaN;
  }

  const numericToken = match[0].replace(/,/g, "");
  const parsed = Number.parseFloat(numericToken);
  if (Number.isNaN(parsed)) {
    return Number.NaN;
  }

  return isParenthesisNegative ? -Math.abs(parsed) : parsed;
}

function createHeaderButton(label, columnIndex) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "column-header-btn";

  const labelSpan = document.createElement("span");
  labelSpan.className = "header-label";
  labelSpan.textContent = label;
  button.appendChild(labelSpan);

  const indicators = document.createElement("span");
  indicators.className = "header-indicators";

  if (state.columnFilters[columnIndex]) {
    const filterIndicator = document.createElement("span");
    filterIndicator.className = "header-indicator filter-indicator";
    filterIndicator.textContent = "F";
    indicators.appendChild(filterIndicator);
  }

  if (state.sort.columnIndex === columnIndex) {
    const sortIndicator = document.createElement("span");
    sortIndicator.className = "header-indicator sort-indicator";
    sortIndicator.textContent = state.sort.direction === "asc" ? "▲" : "▼";
    indicators.appendChild(sortIndicator);
  }

  if (indicators.childElementCount > 0) {
    button.appendChild(indicators);
  }

  button.addEventListener("click", (event) => {
    event.stopPropagation();
    openColumnModal(columnIndex, button);
  });

  return button;
}

function openColumnModal(columnIndex, anchorElement) {
  state.activeModalColumnIndex = columnIndex;
  state.activeModalAnchor = anchorElement;
  modalColumnName.textContent = state.headers[columnIndex];

  const existingFilter = state.columnFilters[columnIndex];
  filterModeSelect.value = existingFilter?.type ?? "none";
  numberFilterInput.value =
    existingFilter && (existingFilter.type === "lte" || existingFilter.type === "gte")
      ? String(existingFilter.value)
      : "";

  populateValueOptions(
    columnIndex,
    existingFilter && existingFilter.type === "value" && Array.isArray(existingFilter.values)
      ? existingFilter.values.map((value) => String(value))
      : []
  );
  updateFilterInputVisibility();

  columnModal.classList.remove("hidden");
  requestAnimationFrame(() => {
    positionColumnModal(anchorElement);
  });
}

function closeColumnModal() {
  columnModal.classList.add("hidden");
  state.activeModalColumnIndex = null;
  state.activeModalAnchor = null;
}

function positionColumnModal(anchorElement = state.activeModalAnchor) {
  if (!anchorElement || columnModal.classList.contains("hidden")) {
    return;
  }
  if (!(anchorElement instanceof Element) || !anchorElement.isConnected) {
    closeColumnModal();
    return;
  }

  const anchorRect = anchorElement.getBoundingClientRect();
  const viewportPadding = 12;
  const gap = 8;
  const modalWidth = columnModal.offsetWidth;
  const modalHeight = columnModal.offsetHeight;
  const maxLeft = window.innerWidth - modalWidth - viewportPadding;
  const maxTop = window.innerHeight - modalHeight - viewportPadding;

  let left = anchorRect.left + anchorRect.width / 2 - modalWidth / 2;
  left = Math.min(Math.max(left, viewportPadding), maxLeft);

  const spaceBelow = window.innerHeight - anchorRect.bottom - viewportPadding;
  const spaceAbove = anchorRect.top - viewportPadding;
  const shouldPlaceBelow = spaceBelow >= modalHeight + gap || spaceBelow >= spaceAbove;
  let top = shouldPlaceBelow ? anchorRect.bottom + gap : anchorRect.top - modalHeight - gap;
  top = Math.min(Math.max(top, viewportPadding), maxTop);

  columnModal.style.left = `${left}px`;
  columnModal.style.top = `${top}px`;
}

function populateValueOptions(columnIndex, selectedValues = []) {
  const uniqueValues = [...new Set(state.rows.map((row) => row[columnIndex] ?? ""))].sort((left, right) =>
    String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" })
  );
  const selectedSet = new Set(selectedValues.map((value) => String(value)));

  valueFilterSelect.textContent = "";

  uniqueValues.forEach((value) => {
    const option = document.createElement("option");
    option.value = String(value);
    option.textContent = String(value) === "" ? "(empty)" : String(value);
    option.selected = selectedSet.has(option.value);
    valueFilterSelect.appendChild(option);
  });
}

function updateFilterInputVisibility() {
  const mode = filterModeSelect.value;
  valueFilterGroup.classList.toggle("hidden", mode !== "value");
  numberFilterGroup.classList.toggle("hidden", mode !== "lte" && mode !== "gte");
  if (!columnModal.classList.contains("hidden")) {
    requestAnimationFrame(() => {
      positionColumnModal();
    });
  }
}

function applySort(direction) {
  const columnIndex = state.activeModalColumnIndex;
  if (columnIndex === null) {
    return;
  }

  state.sort = {
    columnIndex,
    direction
  };
  renderVisibleTable();
  statusText.textContent = `Sorted "${state.headers[columnIndex]}" in ${
    direction === "asc" ? "ascending" : "descending"
  } order.`;
  closeColumnModal();
}

function clearSort() {
  if (state.sort.columnIndex === null) {
    closeColumnModal();
    return;
  }

  state.sort = {
    columnIndex: null,
    direction: null
  };
  renderVisibleTable();
  statusText.textContent = "Sort cleared.";
  closeColumnModal();
}

function applyFilter() {
  const columnIndex = state.activeModalColumnIndex;
  if (columnIndex === null) {
    return;
  }

  const mode = filterModeSelect.value;
  if (mode === "none") {
    delete state.columnFilters[columnIndex];
  } else if (mode === "value") {
    const selectedValues = [...valueFilterSelect.selectedOptions].map((option) => option.value);
    if (selectedValues.length === 0) {
      statusText.textContent = "Choose at least one value before applying value filter.";
      return;
    }
    state.columnFilters[columnIndex] = {
      type: "value",
      values: selectedValues
    };
  } else {
    const numericValue = Number.parseFloat(numberFilterInput.value);
    if (Number.isNaN(numericValue)) {
      statusText.textContent = "Enter a valid number for numeric filter.";
      return;
    }
    state.columnFilters[columnIndex] = {
      type: mode,
      value: numericValue
    };
  }

  renderVisibleTable();
  statusText.textContent = `Filter applied on "${state.headers[columnIndex]}".`;
  closeColumnModal();
}

function clearFilter() {
  const columnIndex = state.activeModalColumnIndex;
  if (columnIndex === null) {
    return;
  }

  delete state.columnFilters[columnIndex];
  renderVisibleTable();
  statusText.textContent = `Filter cleared on "${state.headers[columnIndex]}".`;
  closeColumnModal();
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
    delete state.columnFilters[columnIndex];
    if (state.sort.columnIndex === columnIndex) {
      state.sort = {
        columnIndex: null,
        direction: null
      };
    }
    if (state.activeModalColumnIndex === columnIndex) {
      closeColumnModal();
    }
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

function exportCurrentViewAsCsv() {
  if (state.headers.length === 0) {
    statusText.textContent = "Load a CSV file before exporting.";
    return;
  }

  if (state.visibleColumnIndexes.length === 0) {
    statusText.textContent = "No columns selected to export.";
    return;
  }

  const exportHeaders = state.visibleColumnIndexes.map((columnIndex) => state.headers[columnIndex]);
  const exportRows = getProcessedRows().map((row) =>
    state.visibleColumnIndexes.map((columnIndex) => row[columnIndex] ?? "")
  );

  const csvLines = [toCsvLine(exportHeaders), ...exportRows.map((row) => toCsvLine(row))];
  const csvContent = `\uFEFF${csvLines.join("\r\n")}`;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = buildExportFileName();
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  statusText.textContent = `Exported ${exportRows.length} rows and ${exportHeaders.length} columns.`;
}

function buildExportFileName() {
  const fallback = "csv-export";
  const baseName = state.fileName
    ? state.fileName.replace(/\.[^/.]+$/, "").trim() || fallback
    : fallback;
  const timestamp = formatFileTimestamp(new Date());

  return `${baseName}-view-${timestamp}.csv`;
}

function toCsvLine(cells) {
  return cells.map((cell) => escapeCsvCell(cell)).join(",");
}

function escapeCsvCell(value) {
  const text = String(value ?? "");
  if (!/[",\n\r]/.test(text)) {
    return text;
  }

  return `"${text.replace(/"/g, "\"\"")}"`;
}

function formatFileTimestamp(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");

  return `${year}${month}${day}-${hours}${minutes}${seconds}`;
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
