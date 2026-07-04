const OUTPUT_SHEET_NAME = "Top Individual Federal Election Contributors";
const DERIVED_SHEET_NAME = "Derived";
const METADATA_SHEET_NAME = "Metadata";

const TOP_DONOR_LIMIT = 40;

const SCALE_MODES = {
  SHARED: "Shared",
  INDIVIDUAL: "Individual",
};

const CHART_TYPES = {
  AGGREGATE: "aggregate",
  TOP_DONORS: "topDonors",
};

const CHART_CONFIG = {
  [CHART_TYPES.AGGREGATE]: {
    title: "Totals from Top 100 Individuals",
  },
  [CHART_TYPES.TOP_DONORS]: {
    title: "Top 40 Individual Megadonors",
  },
};

const CHART_SOURCE = {
  ACTIVE: {
    aggregateCol: 13, // M:S
    topDonorCol: 21, // U:X
    scaleCol: 27, // AA:AB
  },

  NOMINAL_CACHE: {
    aggregateCol: 30, // AD:AJ
    topDonorCol: 38, // AL:AO
    scaleCol: 43, // AQ:AR
  },

  REAL_2024_CACHE: {
    aggregateCol: 46, // AT:AZ
    topDonorCol: 54, // BB:BE
    scaleCol: 59, // BG:BH
  },
};

const THEME = {
  pageBg: "#f8fafc",
  sidebarBg: "#111827",
  sidebarText: "#f9fafb",
  sidebarMuted: "#d1d5db",
  sidebarAccent: "#38bdf8",
  sidebarLink: "#7dd3fc",
  sectionBorder: "#cbd5e1",

  demBlue: "#3b82f6",
  repRed: "#ef4444",
  nonCodedGold: "#f59e0b",

  demBlueMuted: "#93c5fd",
  repRedMuted: "#fca5a5",
  nonCodedGoldMuted: "#fcd34d",

  titleText: "#111827",
  mutedText: "#6b7280",
  chartBg: "#ffffff",
};

const LAYOUT = {
  // A = sidebar left padding
  // B:Q = 16-column sidebar micro-grid
  // R = sidebar right padding / frozen edge
  // S = content gutter
  // T:Y = donor chart
  // Z:AD = aggregate chart
  settingsCols: 18,

  sidebarLeftPaddingCol: 1,
  sidebarMicroStartCol: 2,
  sidebarMicroCols: 16,
  sidebarRightPaddingCol: 18,
  contentGutterCol: 19,

  chartStartCol: 20,
  topDonorCol: 20,
  aggregateCol: 26,

  startRow: 5,

  topDonorChartWidth: 520,
  aggregateChartWidth: 420,

  topDonorChartHeight: 620,
  aggregateChartHeight: 620,

  yearBlockHeightRows: 33,

  topDonorChartCols: 6,
  aggregateChartCols: 5,

  chartColWidth: 86,
  paddingSize: 14,

  mainTitleFontSize: 20,
};

const MONEY_AXIS_FORMAT = "short"; // Shows values like $250M, $1B instead of 2.5E8

const INFLATION_BASE_YEAR = "2024";

// CPI-U annual averages, all items, U.S. city average.
// Used only for rough conversion to 2024 dollars.
const CPI_U_ANNUAL_AVG = {
  2010: 218.056,
  2012: 229.594,
  2014: 236.736,
  2016: 240.007,
  2018: 251.107,
  2020: 258.811,
  2022: 292.655,
  2024: 313.689,
};

const DOLLAR_MODES = {
  NOMINAL: "Nominal",
  REAL_2024: "2024 Dollars",
};

function moneyAxis_(title, maxValue) {
  const axis = {
    title,
    format: MONEY_AXIS_FORMAT,
    textStyle: { fontSize: 10, color: THEME.titleText },
    titleTextStyle: { fontSize: 10, color: THEME.mutedText },
    gridlines: { color: "#e5e7eb" },
  };

  if (maxValue != null) {
    axis.viewWindow = { min: 0, max: maxValue };
  }

  return axis;
}

function chartTitle_(chartType) {
  return CHART_CONFIG[chartType].title;
}

function clearSheetDataValidations_(sheet) {
  sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns()).clearDataValidations();
}

function writeDerivedRows_(sheet, rawRows, inflationAdjustedRows) {
  const header = [
    [
      "Dollar Mode",
      "Year",
      "Rank",
      "Contributor",
      "Total Contributions",
      "Total Hard Money",
      "Total Outside Money",
      "To Democrats",
      "To Republicans",
      "Non-Coded",
      "Lean",
      "Largest Coded Bucket",
    ],
  ];

  const toOutputRows = (rows, dollarMode) =>
    rows.map((row) => [
      dollarMode,
      row.year,
      row.rank,
      row.contributor,
      row.total,
      row.hard,
      row.outside,
      row.dem,
      row.rep,
      row.nonCoded,
      row.lean,
      row.largestCodedBucket,
    ]);

  const out = [
    ...toOutputRows(rawRows, DOLLAR_MODES.NOMINAL),
    ...toOutputRows(inflationAdjustedRows, DOLLAR_MODES.REAL_2024),
  ];

  sheet.getRange(1, 1, 1, header[0].length).setValues(header);

  if (out.length) {
    sheet.getRange(2, 1, out.length, header[0].length).setValues(out);
  }
}

function getDollarMode_(sheet) {
  const value = String(sidebarRange_(sheet, 4, 8, 9).getValue() || "").trim();

  if (value === DOLLAR_MODES.REAL_2024) {
    return DOLLAR_MODES.REAL_2024;
  }

  return DOLLAR_MODES.NOMINAL;
}

function rebuildOpenSecretsDashboard() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const derivedSheet = getOrCreateSheet_(ss, DERIVED_SHEET_NAME);
  const graphSheet = getOrCreateSheet_(ss, OUTPUT_SHEET_NAME);
  const metadataSheet = getOrCreateSheet_(ss, METADATA_SHEET_NAME);

  const scaleMode = getScaleMode_(graphSheet);
  const dollarMode = getDollarMode_(graphSheet);

  removeAllCharts_(derivedSheet);
  removeAllCharts_(graphSheet);

  derivedSheet.clear();
  graphSheet.clear();
  metadataSheet.clear();

  clearSheetDataValidations_(derivedSheet);
  clearSheetDataValidations_(graphSheet);

  const dataSheetRefs = getDataSheetRefs_(ss);
  if (!dataSheetRefs.length) {
    throw new Error("No sheets found matching `Data - <year>` name pattern, e.g. `Data - 2020`.");
  }

  const rawRows = readAllOpenSecretsRows_(dataSheetRefs);
  const inflationAdjustedRows = adjustRowsForInflation_(rawRows, INFLATION_BASE_YEAR);

  writeDerivedRows_(derivedSheet, rawRows, inflationAdjustedRows);
  writeAllCachedChartSources_(derivedSheet, rawRows, inflationAdjustedRows);
  writeMetadataSheetRows_(metadataSheet, dataSheetRefs);
  copyCachedChartSourcesToActive_(derivedSheet, dollarMode);

  formatDerived_(derivedSheet);

  SpreadsheetApp.flush();

  const chartBlocks = getActiveChartBlocks_(derivedSheet);
  buildCharts_(graphSheet, chartBlocks, scaleMode, dollarMode);
}

/**
 * @param {SpreadsheetApp.Sheet} metadataSheet
 * @param {DataSheetRef[]} dataSheetRefs
 */
function writeMetadataSheetRows_(metadataSheet, dataSheetRefs) {
  const dataByCol = {
    "Data Sheet Names": dataSheetRefs.map((ref) => [ref.name]),
    "Data Sheet Count": [dataSheetRefs.length],
  };

  let colIndex = 1;
  for (const colName in dataByCol) {
    const colValues = dataByCol[colName].map((value) => [value]);

    metadataSheet.getRange(1, colIndex, 1, 1).setValue(colName);
    metadataSheet.getRange(2, colIndex, colValues.length, 1).setValues(colValues);
    colIndex++;
  }
}

function updateDollarModeOnly() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const derived = ss.getSheetByName(DERIVED_SHEET_NAME);
  const graphs = ss.getSheetByName(OUTPUT_SHEET_NAME);

  if (!derived || !graphs) {
    throw new Error(
      "Missing output sheet or Derived sheet. Run rebuildOpenSecretsDashboard first."
    );
  }

  const scaleMode = getScaleMode_(graphs);
  const dollarMode = getDollarMode_(graphs);

  // Fast path:
  // no raw Data tab reread
  // no row-level Derived reread
  // no chart-source recomputation
  // no output sheet clear
  // no chart recreation
  copyCachedChartSourcesToActive_(derived, dollarMode);

  SpreadsheetApp.flush();

  updateDashboardDollarModeTextOnly_(graphs, dollarMode);
  updateChartOptionsOnly_(graphs, derived, scaleMode, dollarMode);
}

function readDerivedRowsForDollarMode_(sheet, dollarMode) {
  const values = sheet.getDataRange().getValues();

  if (values.length < 2) {
    return [];
  }

  const headers = values[0].map((h) => String(h).trim());
  const idx = makeHeaderIndex_(headers);

  const required = [
    "Dollar Mode",
    "Year",
    "Rank",
    "Contributor",
    "Total Contributions",
    "Total Hard Money",
    "Total Outside Money",
    "To Democrats",
    "To Republicans",
    "Non-Coded",
    "Lean",
    "Largest Coded Bucket",
  ];

  const missing = required.filter((h) => idx[h] == null);
  if (missing.length) {
    throw new Error(`Derived sheet is missing required columns: ${missing.join(", ")}`);
  }

  const rows = [];

  for (let r = 1; r < values.length; r++) {
    const raw = values[r];

    if (raw[idx["Dollar Mode"]] !== dollarMode) {
      continue;
    }

    rows.push({
      year: String(raw[idx["Year"]]),
      rank: raw[idx["Rank"]],
      contributor: String(raw[idx["Contributor"]] || "").trim(),
      total: Number(raw[idx["Total Contributions"]] || 0),
      hard: Number(raw[idx["Total Hard Money"]] || 0),
      outside: Number(raw[idx["Total Outside Money"]] || 0),
      dem: Number(raw[idx["To Democrats"]] || 0),
      rep: Number(raw[idx["To Republicans"]] || 0),
      nonCoded: Number(raw[idx["Non-Coded"]] || 0),
      lean: String(raw[idx["Lean"]] || "Unknown").trim(),
      largestCodedBucket: String(raw[idx["Largest Coded Bucket"]] || "").trim(),
    });
  }

  return rows;
}

function clearDerivedChartArtifacts_(sheet) {
  // Chart artifacts live in:
  // M:S  aggregate chart-source blocks
  // U:X  top donor chart-source blocks
  // AA:AB scale metadata
  //
  // Each year block uses about TOP_DONOR_LIMIT + 5 rows.
  // Add some buffer so stale rows disappear without clearing the whole sheet.
  const sourceYears = getDerivedYears_(sheet);
  const rowCount = Math.max(80, sourceYears.length * (TOP_DONOR_LIMIT + 6) + 10);

  sheet.getRange(1, 13, rowCount, 16).clearContent();
}

function getDerivedYears_(sheet) {
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return [];
  }

  const values = sheet.getRange(2, 1, lastRow - 1, 2).getValues();

  return [
    ...new Set(
      values
        .filter((row) => row[0] === DOLLAR_MODES.NOMINAL)
        .map((row) => String(row[1]))
        .filter(Boolean)
    ),
  ].sort((a, b) => Number(b) - Number(a));
}

function inflationFactorForYear_(year, baseYear = INFLATION_BASE_YEAR) {
  const yearCpi = CPI_U_ANNUAL_AVG[String(year)];
  const baseCpi = CPI_U_ANNUAL_AVG[String(baseYear)];

  if (!yearCpi || !baseCpi) {
    return 1;
  }

  return baseCpi / yearCpi;
}

function adjustRowsForInflation_(rows, baseYear = INFLATION_BASE_YEAR) {
  return rows.map((row) => {
    const factor = inflationFactorForYear_(row.year, baseYear);

    return {
      ...row,
      total: row.total * factor,
      hard: row.hard * factor,
      outside: row.outside * factor,
      dem: row.dem * factor,
      rep: row.rep * factor,
      nonCoded: row.nonCoded * factor,
      inflationAdjusted: true,
      inflationBaseYear: baseYear,
      inflationFactor: factor,
    };
  });
}

function writeScaleMetadata_(sheet, blocks) {
  writeScaleMetadataAt_(sheet, blocks, CHART_SOURCE.ACTIVE.scaleCol);
}

function writeScaleMetadataAt_(sheet, blocks, scaleCol) {
  const values = [
    ["Scale Key", "Max"],
    ["summaryMax", Math.max(0, ...blocks.map((b) => b.summaryMax || 0))],
    ["topDonorMax", Math.max(0, ...blocks.map((b) => b.topDonorMax || 0))],
  ];

  sheet.getRange(1, scaleCol, values.length, values[0].length).setValues(values);
}

function writeScaleMetadataFromCurrentChartSource_(sheet) {
  const chartsSourceRows = getChartSourceStartRows_(sheet);

  let summaryMax = 0;
  let topDonorMax = 0;

  for (const row of chartsSourceRows) {
    const summaryRange = sheet.getRange(row, 13, 3, 7);
    const topDonorRange = sheet.getRange(row, 21, TOP_DONOR_LIMIT + 1, 4);

    summaryMax = Math.max(summaryMax, maxStackedRowTotalFromRange_(summaryRange));

    topDonorMax = Math.max(topDonorMax, maxStackedRowTotalFromRange_(topDonorRange));
  }

  sheet.getRange("AA1:AB3").setValues([
    ["Scale Key", "Max"],
    ["summaryMax", summaryMax],
    ["topDonorMax", topDonorMax],
  ]);
}

function getChartSourceStartRows_(sheet) {
  const values = sheet.getRange(1, 13, sheet.getLastRow(), 1).getValues();
  const rows = [];

  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === "Cycle") {
      rows.push(i + 1);
    }
  }

  return rows;
}

function getScaleMode_(sheet) {
  const value = String(sidebarRange_(sheet, 3, 7, 10).getValue() || "").trim();

  if (value === SCALE_MODES.INDIVIDUAL) {
    return SCALE_MODES.INDIVIDUAL;
  }

  return SCALE_MODES.SHARED;
}

function addDashboardTitle_(sheet, dollarMode) {
  const contentWidthCols = LAYOUT.topDonorChartCols + LAYOUT.aggregateChartCols;

  sheet
    .getRange(2, LAYOUT.chartStartCol, 1, contentWidthCols)
    .merge()
    .setValue(OUTPUT_SHEET_NAME)
    .setFontSize(LAYOUT.mainTitleFontSize)
    .setFontWeight("bold")
    .setFontColor(THEME.titleText)
    .setBackground(THEME.pageBg)
    .setVerticalAlignment("middle");

  const subtitle =
    dollarMode === DOLLAR_MODES.REAL_2024
      ? `OpenSecrets top individual federal contributors, grouped by party-coded recipient buckets. Dollar values adjusted to ${INFLATION_BASE_YEAR} dollars using CPI-U annual averages.`
      : "OpenSecrets top individual federal contributors, grouped by party-coded recipient buckets.";

  sheet
    .getRange(3, LAYOUT.chartStartCol, 1, contentWidthCols)
    .merge()
    .setValue(subtitle)
    .setFontSize(10)
    .setFontColor(THEME.mutedText)
    .setBackground(THEME.pageBg);
}

function prepareOutputLayout_(sheet) {
  sheet.setHiddenGridlines(true);

  const contentWidthCols = LAYOUT.topDonorChartCols + LAYOUT.aggregateChartCols;
  const lastChartCol = LAYOUT.chartStartCol + contentWidthCols - 1;

  const maxRows = Math.max(sheet.getMaxRows(), 300);
  const maxCols = Math.max(sheet.getMaxColumns(), lastChartCol + 4);

  sheet.getRange(1, 1, maxRows, maxCols).setBackground(THEME.pageBg);

  // Sidebar padding + micro-grid.
  sheet.setColumnWidth(LAYOUT.sidebarLeftPaddingCol, LAYOUT.paddingSize);

  for (
    let col = LAYOUT.sidebarMicroStartCol;
    col < LAYOUT.sidebarMicroStartCol + LAYOUT.sidebarMicroCols;
    col++
  ) {
    sheet.setColumnWidth(col, LAYOUT.paddingSize);
  }

  sheet.setColumnWidth(LAYOUT.sidebarRightPaddingCol, LAYOUT.paddingSize);
  sheet.setColumnWidth(LAYOUT.contentGutterCol, LAYOUT.paddingSize);

  // Chart columns.
  for (let col = LAYOUT.chartStartCol; col <= lastChartCol; col++) {
    sheet.setColumnWidth(col, LAYOUT.chartColWidth);
  }

  const requiredRows = LAYOUT.startRow + LAYOUT.yearBlockHeightRows * 12 + 8;
  const rowLimit = Math.max(300, requiredRows);

  for (let row = 1; row <= Math.min(rowLimit, sheet.getMaxRows()); row++) {
    sheet.setRowHeight(row, 20);
  }

  sheet.setRowHeight(1, LAYOUT.paddingSize);
  sheet.setRowHeight(2, 36);
  sheet.setRowHeight(3, 22);
  sheet.setRowHeight(4, 18);
}

function addSettingsPanel_(sheet, selectedScaleMode, selectedDollarMode) {
  sheet.setHiddenGridlines(true);
  sheet.setFrozenColumns(LAYOUT.settingsCols);

  sheet
    .getRange(1, LAYOUT.sidebarLeftPaddingCol, sheet.getMaxRows(), LAYOUT.settingsCols)
    .setBackground(THEME.sidebarBg)
    .setFontColor(THEME.sidebarText);

  sheet.setColumnWidth(LAYOUT.sidebarLeftPaddingCol, LAYOUT.paddingSize);

  for (
    let col = LAYOUT.sidebarMicroStartCol;
    col < LAYOUT.sidebarMicroStartCol + LAYOUT.sidebarMicroCols;
    col++
  ) {
    sheet.setColumnWidth(col, LAYOUT.paddingSize);
  }

  sheet.setColumnWidth(LAYOUT.sidebarRightPaddingCol, LAYOUT.paddingSize);

  sidebarRange_(sheet, 2, 1, 16)
    .merge()
    .setValue("Settings")
    .setFontSize(LAYOUT.mainTitleFontSize)
    .setFontWeight("bold")
    .setFontColor(THEME.sidebarText)
    .setBackground(THEME.sidebarBg)
    .setVerticalAlignment("middle");

  sidebarRange_(sheet, 3, 1, 5)
    .merge()
    .setValue("Scale")
    .setFontWeight("bold")
    .setFontColor(THEME.sidebarMuted)
    .setBackground(THEME.sidebarBg);

  sidebarRange_(sheet, 3, 7, 10)
    .merge()
    .setValue(selectedScaleMode)
    .setFontColor(THEME.sidebarText)
    .setBackground("#1f2937");

  const scaleRule = SpreadsheetApp.newDataValidation()
    .requireValueInList([SCALE_MODES.SHARED, SCALE_MODES.INDIVIDUAL], true)
    .setAllowInvalid(false)
    .build();

  sidebarRange_(sheet, 3, 7, 10).setDataValidation(scaleRule);

  // Give the label more width so "Dollar Mode" does not cut off.
  sidebarRange_(sheet, 4, 1, 7)
    .merge()
    .setValue("Dollar Mode")
    .setFontWeight("bold")
    .setFontColor(THEME.sidebarMuted)
    .setBackground(THEME.sidebarBg);

  sidebarRange_(sheet, 4, 8, 9)
    .merge()
    .setValue(selectedDollarMode)
    .setFontColor(THEME.sidebarText)
    .setBackground("#1f2937");

  const dollarModeRule = SpreadsheetApp.newDataValidation()
    .requireValueInList([DOLLAR_MODES.NOMINAL, DOLLAR_MODES.REAL_2024], true)
    .setAllowInvalid(false)
    .build();

  sidebarRange_(sheet, 4, 8, 9).setDataValidation(dollarModeRule);

  sidebarRange_(sheet, 6, 1, 16)
    .merge()
    .setValue("Legend")
    .setFontWeight("bold")
    .setFontColor(THEME.sidebarAccent)
    .setBackground(THEME.sidebarBg);

  sidebarRange_(sheet, 7, 1, 16)
    .merge()
    .setValue("■ To Democrats")
    .setFontColor(THEME.demBlue)
    .setBackground(THEME.sidebarBg);

  sidebarRange_(sheet, 8, 1, 16)
    .merge()
    .setValue("■ To Republicans")
    .setFontColor(THEME.repRed)
    .setBackground(THEME.sidebarBg);

  sidebarRange_(sheet, 9, 1, 16)
    .merge()
    .setValue("■ Non-Coded")
    .setFontColor(THEME.nonCodedGold)
    .setBackground(THEME.sidebarBg);

  sidebarRange_(sheet, 11, 1, 16)
    .merge()
    .setValue("Method Notes")
    .setFontWeight("bold")
    .setFontColor(THEME.sidebarAccent)
    .setBackground(THEME.sidebarBg);

  sidebarRange_(sheet, 12, 1, 16, 7)
    .merge()
    .setValue(
      "Scale: Shared uses the same axis range across cycles. Individual lets each cycle use its own range.\n\n" +
        "Non-Coded = Total Contributions − To Democrats − To Republicans.\n\n" +
        "It does not mean politically neutral.\n\n" +
        "2024 Dollars uses CPI-U annual averages to estimate inflation-adjusted values."
    )
    .setWrap(true)
    .setFontColor(THEME.sidebarMuted)
    .setBackground(THEME.sidebarBg)
    .setVerticalAlignment("top");

  sidebarRange_(sheet, 21, 1, 16)
    .merge()
    .setValue("Sources")
    .setFontWeight("bold")
    .setFontColor(THEME.sidebarAccent)
    .setBackground(THEME.sidebarBg);

  const contributionsSource = richSidebarSourceLine_(
    "Contributions Data",
    "OpenSecrets.org",
    "https://www.opensecrets.org/elections-overview/biggest-donors"
  );

  sidebarRange_(sheet, 22, 1, 16)
    .merge()
    .setRichTextValue(contributionsSource)
    .setWrap(true)
    .setBackground(THEME.sidebarBg)
    .setVerticalAlignment("top");

  const years = getSourceYearsFromWorkbook_();
  const firstYearRow = 23;

  years.slice(0, 8).forEach((year, index) => {
    const row = firstYearRow + Math.floor(index / 4);
    const unitStart = 1 + (index % 4) * 4;

    const richYear = richSidebarWholeLink_(String(year), openSecretsCycleUrl_(year));

    sidebarRange_(sheet, row, unitStart, 4)
      .merge()
      .setRichTextValue(richYear)
      .setHorizontalAlignment("center")
      .setBackground(THEME.sidebarBg);
  });

  const inflationSource = richSidebarSourceLine_(
    "Inflation CPI-U Data",
    "BLS",
    "https://www.bls.gov/regions/mid-atlantic/data/consumerpriceindexhistorical_us_table.htm"
  );

  sidebarRange_(sheet, 27, 1, 16)
    .merge()
    .setRichTextValue(inflationSource)
    .setWrap(true)
    .setBackground(THEME.sidebarBg)
    .setVerticalAlignment("top");

  sheet
    .getRange(1, LAYOUT.sidebarRightPaddingCol, 160, 1)
    .setBorder(
      false,
      false,
      false,
      true,
      false,
      false,
      "#334155",
      SpreadsheetApp.BorderStyle.SOLID_MEDIUM
    );
}

function getSourceYearsFromWorkbook_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  return ss
    .getSheets()
    .map((sheet) => {
      const match = sheet.getName().match(/^Data - (\d{4})$/);
      return match ? match[1] : null;
    })
    .filter(Boolean)
    .sort((a, b) => Number(b) - Number(a));
}

function openSecretsCycleUrl_(year) {
  return `https://www.opensecrets.org/elections-overview/biggest-donors?cycle=${year}`;
}

function getDisplayYears_(rows) {
  return [...new Set(rows.map((r) => r.year))].sort((a, b) => Number(b) - Number(a));
}

function totalsForYear_(yearRows) {
  return {
    dem: sum_(yearRows, "dem"),
    rep: sum_(yearRows, "rep"),
    nonCoded: sum_(yearRows, "nonCoded"),
  };
}

/**
 * @typedef {Object} DataSheetRef
 * @property {number} year
 * @property {string} name
 * @property {SpreadsheetApp.Sheet} sheet
 */

/**
 * @param {SpreadsheetApp.Spreadsheet} ss
 * @returns {DataSheetRef[]}
 */
function getDataSheetRefs_(ss) {
  return ss
    .getSheets()
    .map((sheet) => {
      const name = sheet.getName();
      const match = name.match(/^Data - (\d{4})$/);
      return match ? { sheet, name, year: match[1] } : null;
    })
    .filter(Boolean)
    .sort((a, b) => Number(a.year) - Number(b.year));
}

function isSidebarEdit_(e, row, startUnit, unitCount) {
  const editedRow = e.range.getRow();
  const editedCol = e.range.getColumn();

  const startCol = LAYOUT.sidebarMicroStartCol + startUnit - 1;
  const endCol = startCol + unitCount - 1;

  return editedRow === row && editedCol >= startCol && editedCol <= endCol;
}

/**
 * @param {DataSheetRef[]} dataSheetRefs
 */
function readAllOpenSecretsRows_(dataSheetRefs) {
  const allRows = [];

  for (const { sheet, year } of dataSheetRefs) {
    const values = sheet.getDataRange().getValues();
    if (values.length < 2) continue;

    const headers = values[0].map((h) => String(h).trim());
    const idx = makeHeaderIndex_(headers);

    const required = [
      "Rank",
      "Contributor",
      "Total Contributions",
      "Total Hard Money",
      "Total Outside Money",
      "To Democrats",
      "To Republicans",
      "Lean",
    ];

    const missing = required.filter((h) => idx[h] == null);
    if (missing.length) {
      throw new Error(`${sheet.getName()} is missing required columns: ${missing.join(", ")}`);
    }

    for (let r = 1; r < values.length; r++) {
      const raw = values[r];

      const rank = raw[idx["Rank"]];
      const contributor = String(raw[idx["Contributor"]] || "").trim();

      if (!rank && !contributor) continue;

      const total = parseMoney_(raw[idx["Total Contributions"]]);
      const hard = parseMoney_(raw[idx["Total Hard Money"]]);
      const outside = parseMoney_(raw[idx["Total Outside Money"]]);
      const dem = parseMoney_(raw[idx["To Democrats"]]);
      const rep = parseMoney_(raw[idx["To Republicans"]]);
      const nonCoded = total - dem - rep;
      const lean = String(raw[idx["Lean"]] || "Unknown").trim();

      const largestCodedBucket =
        dem > rep ? "Democratic-coded" : rep > dem ? "Republican-coded" : "Non-coded/zero";

      allRows.push({
        year,
        rank,
        contributor,
        total,
        hard,
        outside,
        dem,
        rep,
        nonCoded,
        lean,
        largestCodedBucket,
      });
    }
  }

  return allRows;
}

function writeChartSourceBlocks_(sheet, rows) {
  return writeChartSourceBlocksToColumns_(
    sheet,
    rows,
    CHART_SOURCE.ACTIVE.aggregateCol,
    CHART_SOURCE.ACTIVE.topDonorCol
  );
}

function writeAllCachedChartSources_(sheet, rawRows, inflationAdjustedRows) {
  const nominalBlocks = writeChartSourceBlocksToColumns_(
    sheet,
    rawRows,
    CHART_SOURCE.NOMINAL_CACHE.aggregateCol,
    CHART_SOURCE.NOMINAL_CACHE.topDonorCol
  );

  writeScaleMetadataAt_(sheet, nominalBlocks, CHART_SOURCE.NOMINAL_CACHE.scaleCol);

  const realBlocks = writeChartSourceBlocksToColumns_(
    sheet,
    inflationAdjustedRows,
    CHART_SOURCE.REAL_2024_CACHE.aggregateCol,
    CHART_SOURCE.REAL_2024_CACHE.topDonorCol
  );

  writeScaleMetadataAt_(sheet, realBlocks, CHART_SOURCE.REAL_2024_CACHE.scaleCol);
}

function getCacheSourceForDollarMode_(dollarMode) {
  return dollarMode === DOLLAR_MODES.REAL_2024
    ? CHART_SOURCE.REAL_2024_CACHE
    : CHART_SOURCE.NOMINAL_CACHE;
}

function copyCachedChartSourcesToActive_(sheet, dollarMode) {
  const source = getCacheSourceForDollarMode_(dollarMode);
  const rowCount = getChartSourceRowCount_(sheet, source.aggregateCol);

  clearActiveChartSources_(sheet, rowCount);

  const aggregateValues = sheet.getRange(1, source.aggregateCol, rowCount, 7).getValues();

  sheet.getRange(1, CHART_SOURCE.ACTIVE.aggregateCol, rowCount, 7).setValues(aggregateValues);

  const topDonorValues = sheet.getRange(1, source.topDonorCol, rowCount, 4).getValues();

  sheet.getRange(1, CHART_SOURCE.ACTIVE.topDonorCol, rowCount, 4).setValues(topDonorValues);

  const scaleValues = sheet.getRange(1, source.scaleCol, 3, 2).getValues();

  sheet.getRange(1, CHART_SOURCE.ACTIVE.scaleCol, 3, 2).setValues(scaleValues);
}

function clearActiveChartSources_(sheet, rowCount) {
  sheet.getRange(1, CHART_SOURCE.ACTIVE.aggregateCol, rowCount, 7).clearContent();

  sheet.getRange(1, CHART_SOURCE.ACTIVE.topDonorCol, rowCount, 4).clearContent();

  sheet.getRange(1, CHART_SOURCE.ACTIVE.scaleCol, 3, 2).clearContent();
}

function getChartSourceRowCount_(sheet, aggregateCol) {
  const sourceYears = getDerivedYears_(sheet);

  return Math.max(80, sourceYears.length * (TOP_DONOR_LIMIT + 6) + 10);
}

function writeChartSourceBlocksToColumns_(sheet, rows, aggregateCol, topDonorCol) {
  const years = getDisplayYears_(rows);

  const blocks = [];
  let startRow = 1;

  for (let i = 0; i < years.length; i++) {
    const year = years[i];
    const yearRows = rows.filter((r) => r.year === year);

    const currentTotals = totalsForYear_(yearRows);

    const priorYear = years[i + 1] || null;
    const priorRows = priorYear ? rows.filter((r) => r.year === priorYear) : [];

    const priorTotals = totalsForYear_(priorRows);

    const summaryValues = [
      [
        "Cycle",
        "To Democrats",
        "To Republicans",
        "Non-Coded",
        "Prior To Democrats",
        "Prior To Republicans",
        "Prior Non-Coded",
      ],
      [`${year}`, currentTotals.dem, currentTotals.rep, currentTotals.nonCoded, 0, 0, 0],
      [
        priorYear ? `${priorYear}` : "",
        0,
        0,
        0,
        priorTotals.dem,
        priorTotals.rep,
        priorTotals.nonCoded,
      ],
    ];

    const summaryRange = writeBlock_(sheet, startRow, aggregateCol, summaryValues);

    const topDonorValues = [["Contributor", "To Democrats", "To Republicans", "Non-Coded"]].concat(
      yearRows
        .slice()
        .sort((a, b) => b.total - a.total)
        .slice(0, TOP_DONOR_LIMIT)
        .map((r) => [r.contributor, r.dem, r.rep, r.nonCoded])
    );

    const topDonorRange = writeBlock_(sheet, startRow, topDonorCol, topDonorValues);

    blocks.push({
      year,
      priorYear,
      summaryRange,
      topDonorRange,
      summaryMax: Math.max(
        currentTotals.dem + currentTotals.rep + currentTotals.nonCoded,
        priorTotals.dem + priorTotals.rep + priorTotals.nonCoded
      ),
      topDonorMax: Math.max(
        0,
        ...yearRows
          .slice()
          .sort((a, b) => b.total - a.total)
          .slice(0, TOP_DONOR_LIMIT)
          .map((r) => r.dem + r.rep + r.nonCoded)
      ),
    });

    startRow += Math.max(summaryValues.length, topDonorValues.length) + 4;
  }

  return blocks;
}

function buildCharts_(sheet, blocks, scaleMode, dollarMode) {
  prepareOutputLayout_(sheet);
  addSettingsPanel_(sheet, scaleMode, dollarMode);
  addDashboardTitle_(sheet, dollarMode);

  const useSharedScales = scaleMode === SCALE_MODES.SHARED;

  const sharedSummaryMax = Math.max(...blocks.map((b) => b.summaryMax || 0));
  const sharedTopDonorMax = Math.max(...blocks.map((b) => b.topDonorMax || 0));

  const titleSuffix =
    dollarMode === DOLLAR_MODES.REAL_2024 ? ` (${INFLATION_BASE_YEAR} dollars)` : "";

  blocks.forEach((block, index) => {
    const row = LAYOUT.startRow + index * LAYOUT.yearBlockHeightRows;

    sheet
      .getRange(row, LAYOUT.chartStartCol, 1, LAYOUT.topDonorChartCols + LAYOUT.aggregateChartCols)
      .merge()
      .setValue(`${block.year} Cycle`)
      .setFontSize(16)
      .setFontWeight("bold")
      .setFontColor(THEME.titleText)
      .setBackground(THEME.pageBg)
      .setBorder(
        false,
        false,
        true,
        false,
        false,
        false,
        THEME.sectionBorder,
        SpreadsheetApp.BorderStyle.SOLID
      );

    const topDonorMax = useSharedScales ? sharedTopDonorMax : block.topDonorMax;

    const summaryMax = useSharedScales ? sharedSummaryMax : block.summaryMax;

    const topDonorHAxis = moneyAxis_("Amount", paddedAxisMax_(topDonorMax));
    const aggregateVAxis = moneyAxis_("Amount", paddedAxisMax_(summaryMax));

    const commonTitleStyle = {
      color: THEME.titleText,
      fontSize: 13,
      bold: false,
    };

    const topDonorChart = sheet
      .newChart()
      .asBarChart()
      .addRange(block.topDonorRange)
      .setNumHeaders(1)
      .setOption("useFirstColumnAsDomain", true)
      .setOption("title", `${chartTitle_(CHART_TYPES.TOP_DONORS)}${titleSuffix}`)
      .setOption("isStacked", true)
      .setOption("colors", [THEME.demBlue, THEME.repRed, THEME.nonCodedGold])
      .setOption("backgroundColor", THEME.chartBg)
      .setOption("titleTextStyle", commonTitleStyle)
      .setOption("legend", { position: "none" })
      .setOption("hAxis", topDonorHAxis)
      .setOption("vAxis", {
        showTextEvery: 1,
        textStyle: { fontSize: 7, color: THEME.titleText },
      })
      .setOption("width", LAYOUT.topDonorChartWidth)
      .setOption("height", LAYOUT.topDonorChartHeight)
      .setPosition(row + 1, LAYOUT.topDonorCol, 0, 0)
      .build();

    sheet.insertChart(topDonorChart);

    const aggregateChart = sheet
      .newChart()
      .asColumnChart()
      .addRange(block.summaryRange)
      .setNumHeaders(1)
      .setOption("useFirstColumnAsDomain", true)
      .setOption("title", `${chartTitle_(CHART_TYPES.AGGREGATE)}${titleSuffix}`)
      .setOption("isStacked", true)
      .setOption("colors", [
        THEME.demBlue,
        THEME.repRed,
        THEME.nonCodedGold,
        THEME.demBlueMuted,
        THEME.repRedMuted,
        THEME.nonCodedGoldMuted,
      ])
      .setOption("backgroundColor", THEME.chartBg)
      .setOption("titleTextStyle", commonTitleStyle)
      .setOption("legend", { position: "none" })
      .setOption("bar", { groupWidth: "92%" })
      .setOption("vAxis", aggregateVAxis)
      .setOption("hAxis", {
        textStyle: { fontSize: 9, color: THEME.titleText },
      })
      .setOption("width", LAYOUT.aggregateChartWidth)
      .setOption("height", LAYOUT.aggregateChartHeight)
      .setPosition(row + 1, LAYOUT.aggregateCol, 0, 0)
      .build();

    sheet.insertChart(aggregateChart);
  });
}

function getChartTypeFromTitle_(title) {
  if (title.startsWith(CHART_CONFIG[CHART_TYPES.AGGREGATE].title)) {
    return CHART_TYPES.AGGREGATE;
  }

  if (title.startsWith(CHART_CONFIG[CHART_TYPES.TOP_DONORS].title)) {
    return CHART_TYPES.TOP_DONORS;
  }

  return null;
}

function updateChartScalesOnly() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const graphs = ss.getSheetByName(OUTPUT_SHEET_NAME);
  const derived = ss.getSheetByName(DERIVED_SHEET_NAME);

  if (!graphs || !derived) {
    throw new Error(
      "Missing output sheet or Derived sheet. Run rebuildOpenSecretsDashboard first."
    );
  }

  const scaleMode = getScaleMode_(graphs);
  const dollarMode = getDollarMode_(graphs);

  updateChartOptionsOnly_(graphs, derived, scaleMode, dollarMode);
}

function updateChartOptionsOnly_(graphs, derived, scaleMode, dollarMode) {
  const useSharedScales = scaleMode === SCALE_MODES.SHARED;
  const scales = readScaleMetadata_(derived);

  const titleSuffix =
    dollarMode === DOLLAR_MODES.REAL_2024 ? ` (${INFLATION_BASE_YEAR} dollars)` : "";

  const charts = graphs.getCharts();

  for (const chart of charts) {
    const options = chart.getOptions();
    const title = String(options.get("title") || "");
    const chartType = getChartTypeFromTitle_(title);

    if (!chartType) continue;

    const sourceRange = getPrimaryChartRange_(chart);
    const individualMax = sourceRange ? maxStackedRowTotalFromRange_(sourceRange) : null;

    const builder = chart.modify();

    if (chartType === CHART_TYPES.AGGREGATE) {
      const maxValue = useSharedScales ? scales.summaryMax : individualMax;

      builder
        .setOption("title", `${chartTitle_(CHART_TYPES.AGGREGATE)}${titleSuffix}`)
        .setOption("vAxis", moneyAxis_("Amount", paddedAxisMax_(maxValue)));
    }

    if (chartType === CHART_TYPES.TOP_DONORS) {
      const maxValue = useSharedScales ? scales.topDonorMax : individualMax;

      builder
        .setOption("title", `${chartTitle_(CHART_TYPES.TOP_DONORS)}${titleSuffix}`)
        .setOption("hAxis", moneyAxis_("Amount", paddedAxisMax_(maxValue)));
    }

    graphs.updateChart(builder.build());
  }
}

function getPrimaryChartRange_(chart) {
  const ranges = chart.getRanges();
  return ranges && ranges.length ? ranges[0] : null;
}

function maxStackedRowTotalFromRange_(range) {
  const values = range.getValues();

  if (values.length < 2) {
    return 0;
  }

  let max = 0;

  // Skip header row.
  for (let r = 1; r < values.length; r++) {
    let total = 0;

    // Skip first/domain column.
    for (let c = 1; c < values[r].length; c++) {
      total += Number(values[r][c] || 0);
    }

    max = Math.max(max, total);
  }

  return max;
}

function paddedAxisMax_(value) {
  const n = Number(value || 0);

  if (!Number.isFinite(n) || n <= 0) {
    return 1;
  }

  return n * 1.08;
}

function updateDashboardDollarModeTextOnly_(sheet, dollarMode) {
  const contentWidthCols = LAYOUT.topDonorChartCols + LAYOUT.aggregateChartCols;

  const subtitle =
    dollarMode === DOLLAR_MODES.REAL_2024
      ? `OpenSecrets top individual federal contributors, grouped by party-coded recipient buckets. Dollar values adjusted to ${INFLATION_BASE_YEAR} dollars using CPI-U annual averages.`
      : "OpenSecrets top individual federal contributors, grouped by party-coded recipient buckets.";

  sheet
    .getRange(3, LAYOUT.chartStartCol, 1, contentWidthCols)
    .setValue(subtitle)
    .setFontSize(10)
    .setFontColor(THEME.mutedText)
    .setBackground(THEME.pageBg);
}

function getActiveChartBlocks_(sheet) {
  const startRows = getChartSourceStartRowsAt_(sheet, CHART_SOURCE.ACTIVE.aggregateCol);

  return startRows.map((row) => {
    const year = String(sheet.getRange(row + 1, CHART_SOURCE.ACTIVE.aggregateCol).getValue() || "");

    const priorYear = String(
      sheet.getRange(row + 2, CHART_SOURCE.ACTIVE.aggregateCol).getValue() || ""
    );

    const summaryRange = sheet.getRange(row, CHART_SOURCE.ACTIVE.aggregateCol, 3, 7);

    const topDonorRange = sheet.getRange(
      row,
      CHART_SOURCE.ACTIVE.topDonorCol,
      TOP_DONOR_LIMIT + 1,
      4
    );

    return {
      year,
      priorYear,
      summaryRange,
      topDonorRange,
      summaryMax: maxStackedRowTotalFromRange_(summaryRange),
      topDonorMax: maxStackedRowTotalFromRange_(topDonorRange),
    };
  });
}

function getChartSourceStartRowsAt_(sheet, aggregateCol) {
  const rowCount = getChartSourceRowCount_(sheet, aggregateCol);
  const values = sheet.getRange(1, aggregateCol, rowCount, 1).getValues();

  const rows = [];

  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === "Cycle") {
      rows.push(i + 1);
    }
  }

  return rows;
}

function readScaleMetadata_(sheet) {
  const values = sheet.getRange(2, CHART_SOURCE.ACTIVE.scaleCol, 2, 2).getValues();

  const out = {};

  for (const [key, value] of values) {
    out[key] = Number(value) || 0;
  }

  return out;
}

function writeBlock_(sheet, row, col, values) {
  const range = sheet.getRange(row, col, values.length, values[0].length);
  range.setValues(values);
  return range;
}

function makeHeaderIndex_(headers) {
  const idx = {};
  headers.forEach((h, i) => {
    idx[h] = i;
  });
  return idx;
}

function parseMoney_(value) {
  if (typeof value === "number") return value;
  if (value == null || value === "") return 0;

  const cleaned = String(value).replace(/[^0-9.-]/g, "");
  const parsed = Number(cleaned);

  return Number.isFinite(parsed) ? parsed : 0;
}

function sum_(rows, key) {
  return rows.reduce((total, row) => total + Number(row[key] || 0), 0);
}

function getOrCreateSheet_(ss, name) {
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function removeAllCharts_(sheet) {
  for (const chart of sheet.getCharts()) {
    sheet.removeChart(chart);
  }
}

function formatDerived_(sheet) {
  sheet.setFrozenRows(1);

  // Row-level money columns in the two-mode cache: E:J.
  sheet.getRange("E:J").setNumberFormat("$#,##0");

  // Active chart sources.
  sheet.getRange("N:S").setNumberFormat("$#,##0");
  sheet.getRange("V:X").setNumberFormat("$#,##0");

  // Nominal cached chart sources.
  sheet.getRange("AE:AJ").setNumberFormat("$#,##0");
  sheet.getRange("AM:AO").setNumberFormat("$#,##0");

  // 2024-dollar cached chart sources.
  sheet.getRange("AU:AZ").setNumberFormat("$#,##0");
  sheet.getRange("BC:BE").setNumberFormat("$#,##0");

  sheet.autoResizeColumns(1, Math.max(sheet.getLastColumn(), 1));
}

function sidebarRange_(sheet, row, startUnit, unitCount, numRows = 1) {
  return sheet.getRange(row, LAYOUT.sidebarMicroStartCol + startUnit - 1, numRows, unitCount);
}

function richSidebarLinkText_(text, linkStart, linkEnd, url) {
  const normalStyle = SpreadsheetApp.newTextStyle()
    .setForegroundColor(THEME.sidebarMuted)
    .setUnderline(false)
    .build();

  const linkStyle = SpreadsheetApp.newTextStyle()
    .setForegroundColor(THEME.sidebarLink)
    .setUnderline(true)
    .build();

  return SpreadsheetApp.newRichTextValue()
    .setText(text)
    .setLinkUrl(linkStart, linkEnd, url)
    .setTextStyle(0, text.length, normalStyle)
    .setTextStyle(linkStart, linkEnd, linkStyle)
    .build();
}

function richSidebarWholeLink_(text, url) {
  const linkStyle = SpreadsheetApp.newTextStyle()
    .setForegroundColor(THEME.sidebarLink)
    .setUnderline(true)
    .build();

  return SpreadsheetApp.newRichTextValue()
    .setText(text)
    .setLinkUrl(0, text.length, url)
    .setTextStyle(0, text.length, linkStyle)
    .build();
}

function richSidebarSourceLine_(label, linkText, url) {
  const text = `${label}: ${linkText}`;
  const labelEnd = label.length;
  const linkStart = text.indexOf(linkText);
  const linkEnd = linkStart + linkText.length;

  const normalStyle = SpreadsheetApp.newTextStyle()
    .setForegroundColor(THEME.sidebarMuted)
    .setUnderline(false)
    .build();

  const boldStyle = SpreadsheetApp.newTextStyle()
    .setForegroundColor(THEME.sidebarText)
    .setBold(true)
    .setUnderline(false)
    .build();

  const linkStyle = SpreadsheetApp.newTextStyle()
    .setForegroundColor(THEME.sidebarLink)
    .setUnderline(true)
    .build();

  return SpreadsheetApp.newRichTextValue()
    .setText(text)
    .setLinkUrl(linkStart, linkEnd, url)
    .setTextStyle(0, text.length, normalStyle)
    .setTextStyle(0, labelEnd, boldStyle)
    .setTextStyle(linkStart, linkEnd, linkStyle)
    .build();
}

function getSourceYearsFromWorkbook_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  return ss
    .getSheets()
    .map((sheet) => {
      const match = sheet.getName().match(/^Data - (\d{4})$/);
      return match ? match[1] : null;
    })
    .filter(Boolean)
    .sort((a, b) => Number(b) - Number(a));
}

function openSecretsCycleUrl_(year) {
  return `https://www.opensecrets.org/elections-overview/biggest-donors?cycle=${year}`;
}

function onEdit(e) {
  const sheet = e.range.getSheet();

  if (sheet.getName() !== OUTPUT_SHEET_NAME) {
    return;
  }

  if (isSidebarEdit_(e, 3, 7, 10)) {
    updateChartScalesOnly();
    return;
  }

  if (isSidebarEdit_(e, 4, 8, 9)) {
    updateDollarModeOnly();
    return;
  }
}
