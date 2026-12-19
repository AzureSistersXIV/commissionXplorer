// Global variable to store the total number of commissions.
let totalCommissions = 0;
let levelTotals = [];
const LEVELS = [
  { value: 0, label: "Regular", css: "level-0" },
  { value: 1, label: "Suggestive", css: "level-1" },
  { value: 2, label: "Nude", css: "level-2" },
  { value: 3, label: "Sexual", css: "level-3" },
  { value: 4, label: "Warning content", css: "level-4" },
];
const CATEGORIES = [
  { label: "SFW", css: "category-sfw", levels: [0] },
  { label: "Light NSFW", css: "category-light-nsfw", levels: [1, 2] },
  { label: "Very NSFW", css: "category-very-nsfw", levels: [3, 4] },
];
const CONTENT_TYPES = [
  { key: "pictures", label: "Pictures", color: "var(--content-pictures-color)" },
  { key: "videos", label: "Videos", color: "var(--content-videos-color)" },
  { key: "documents", label: "Documents", color: "var(--content-documents-color)" },
  { key: "sound", label: "Sound", color: "var(--content-sound-color)" },
  { key: "other", label: "Other", color: "var(--content-other-color)" },
];

function getCategory(levelValue) {
  return CATEGORIES.find((category) => category.levels.includes(levelValue))
    || CATEGORIES[0];
}
let sortStates = {
  artists: { order: [], type: "desc" },
};

/**
 * Main initialization
 * This event listener waits for the DOM content to be fully loaded before executing the `getStats` function.
 */
document.addEventListener("DOMContentLoaded", () => {
  createLoad();
  getStats();
});

function createLoad() {
  // Create a loader element to indicate loading state
  let loader = document.createElement("div");
  loader.classList = "spinner"; // Assign a spinner class for styling
  document.body.appendChild(loader); // Append the loader to the document body
}

/**
 * Fetches statistics from the API and generates the UI components.
 *
 * This function performs the following steps:
 * 1. Fetches data from the API endpoint.
 * 2. Parses the response as JSON.
 * 3. Calls `generatePanels` to create the main dashboard panels.
 * 4. Calls `generateArtistsPanel` to create individual artist panels.
 * 5. Handles errors using `handleError`.
 * 6. Logs a debug message when the process is complete.
 */
function getStats() {
  // Toggle the loading spinner visibility
  document.querySelector(".spinner").classList.toggle("loading");

  // Fetch statistics data from the API
  const statsEndpoint = typeof apiUrl === "function"
    ? apiUrl("stats.php")
    : "https://naslku.synology.me/commissionXplorerAPI/api/stats.php";
  fetch(statsEndpoint).then((res) => {
      if (!res.ok) throw new Error(`Stats request failed (${res.status})`);
      return res.json();
    })
    .then((stats) => {
      if (stats.error) {
        const error = document.createElement("div");
        error.classList = "panel";
        error.id = "Error";
        const message = document.createElement("div");
        message.className = "stat";
        message.textContent = stats.error;
        error.appendChild(message);
        document.body.appendChild(error);

        return;
      }

      const normalized = normalizeStats(stats, null);
      if (!normalized) {
        handleError(new Error("Malformed statistics response"));
        return;
      }
      levelTotals = normalized.levelTotals;
      totalCommissions = normalized.totalCommissions;

      // Generate the main dashboard panels
      generatePanels(normalized);

      // Add a horizontal line for visual separation
      document.body.appendChild(document.createElement("hr"));

      // Generate the artists table
      generateArtistsTable(normalized);
    })
    .catch(handleError) // Handle any errors during the fetch process
    .finally(() => {
      console.debug("Stats checked."); // Log a debug message
      // Toggle the loading spinner visibility
      document.querySelector(".spinner").classList.toggle("loading");
    });
}

/**
 * Error handling utility
 *
 * @param {Error} error - The error object containing details about the failure.
 * Logs the error message to the console.
 */
function handleError(error) {
  // Log the error message to the console
  console.error("Failed to check stats:", error.message);
  if (document.getElementById("Error")) return;
  const errorPanel = document.createElement("div");
  errorPanel.className = "panel";
  errorPanel.id = "Error";
  const message = document.createElement("div");
  message.className = "stat";
  message.textContent = "Unable to load dashboard statistics";
  errorPanel.appendChild(message);
  document.body.appendChild(errorPanel);
}

/**
 * Generates all dashboard panels based on the provided statistics.
 *
 * @param {object} stats - The statistics object containing SFW and NSFW data.
 * The `stats` object is expected to have the following structure:
 * {
 *   sfw: { artists: { count: number }, commissions: { count: number }, thumbnails: { count: number } },
 *   nsfw: { artists: { count: number }, commissions: { count: number }, thumbnails: { count: number } }
 * }
 */
function normalizeStats(stats, levels) {
  if (Array.isArray(stats)) {
    const normalizedLevels = LEVELS.map(({ value, label, css }) => ({
      value,
      label,
      css,
      artists: { count: 0, details: [] },
      commissions: { count: 0, details: {} },
      thumbnails: { count: 0, details: {} },
      content_types: { details: {} },
    }));

    stats.forEach((entry, index) => {
      const level = normalizedLevels.find((item) => item.value === index);
      if (!level || !entry || typeof entry !== "object") return;

      level.artists = entry.artists && typeof entry.artists === "object"
        ? entry.artists
        : { count: 0, details: [] };
      level.commissions = entry.commissions && typeof entry.commissions === "object"
        ? entry.commissions
        : { count: 0, details: {} };
      level.thumbnails = entry.thumbnails && typeof entry.thumbnails === "object"
        ? entry.thumbnails
        : { count: 0, details: {} };
      level.content_types = entry.content_types && typeof entry.content_types === "object"
        ? entry.content_types
        : { details: {} };
      level.artists.details = Array.isArray(level.artists.details)
        ? [...level.artists.details]
        : [];
      level.artists.details.sort((a, b) => String(a).localeCompare(String(b)));
      level.artists.count = level.artists.details.length;
      level.commissions.count = Number.isFinite(level.commissions.count)
        ? level.commissions.count
        : Object.values(level.commissions.details || {})
            .reduce((sum, count) => sum + Number(count || 0), 0);
      level.thumbnails.count = Number.isFinite(level.thumbnails.count)
        ? level.thumbnails.count
        : Object.values(level.thumbnails.details || {})
            .reduce((sum, count) => sum + Number(count || 0), 0);
    });

    const levelTotals = normalizedLevels.map((level) => level.commissions.count);
    return {
      levels: normalizedLevels,
      levelTotals,
      totalCommissions: levelTotals.reduce((sum, count) => sum + count, 0),
    };
  }

  if (stats?.levels && typeof stats.levels === "object") {
    const entries = Array.isArray(stats.levels)
      ? stats.levels
      : Object.entries(stats.levels).map(([value, data]) => ({
          value: Number(value),
          ...data,
        }));
    if (entries.length > 0) {
      const normalizedLevels = LEVELS.map(({ value, label, css }) => {
        const entry = entries.find((item) => Number(item.value) === value);
        return {
          value,
          label,
          css,
          artists: entry?.artists || { count: 0, details: [] },
          commissions: entry?.commissions || { count: 0, details: {} },
          thumbnails: entry?.thumbnails || { count: 0, details: {} },
          content_types: entry?.content_types || { details: {} },
        };
      });
      normalizedLevels.forEach((level) => {
        level.artists.details = Array.isArray(level.artists.details)
          ? [...level.artists.details]
          : Object.keys(level.artists.details || {});
        level.artists.details.sort((a, b) => String(a).localeCompare(String(b)));
        level.artists.count = Number.isFinite(level.artists.count)
          ? level.artists.count
          : level.artists.details.length;
        level.commissions.count = Number.isFinite(level.commissions.count)
          ? level.commissions.count
          : Object.values(level.commissions.details || {}).reduce((sum, count) => sum + Number(count || 0), 0);
        level.thumbnails.count = Number.isFinite(level.thumbnails.count)
          ? level.thumbnails.count
          : Object.values(level.thumbnails.details || {}).reduce((sum, count) => sum + Number(count || 0), 0);
      });
      const levelTotals = normalizedLevels.map((level) => level.commissions.count);
      return {
        levels: normalizedLevels,
        levelTotals,
        totalCommissions: levelTotals.reduce((sum, count) => sum + count, 0),
      };
    }
  }

  if (!stats?.sfw || !stats?.nsfw) return null;

  const normalizedLevels = LEVELS.map(({ value, label, css }) => ({
    value,
    label,
    css,
    artists: { count: 0, details: [] },
    commissions: { count: 0, details: {} },
    thumbnails: { count: 0, details: {} },
    content_types: { details: {} },
  }));

  const sfwArtists = new Set(stats.sfw.artists?.details || []);
  const nsfwArtists = new Set(stats.nsfw.artists?.details || []);
  const allArtists = new Set([...sfwArtists, ...nsfwArtists]);

  const commissionDetails = {};
  [stats.sfw.commissions?.details, stats.nsfw.commissions?.details].forEach((details) => {
    if (details && typeof details === "object") {
      Object.entries(details).forEach(([artist, count]) => {
        commissionDetails[artist] = (commissionDetails[artist] || 0) + Number(count || 0);
      });
    }
  });
  const thumbnailDetails = {};
  [stats.sfw.thumbnails?.details, stats.nsfw.thumbnails?.details].forEach((details) => {
    if (details && typeof details === "object") {
      Object.entries(details).forEach(([artist, count]) => {
        thumbnailDetails[artist] = (thumbnailDetails[artist] || 0) + Number(count || 0);
      });
    }
  });

  const validLevels = levels && typeof levels === "object"
    && Object.values(levels).some((value) =>
      LEVELS.slice(1).some((level) => level.value === Number(value))
    );

  allArtists.forEach((artist) => {
    let level;
    if (validLevels) {
      level = Object.prototype.hasOwnProperty.call(levels, artist)
        ? Number(levels[artist])
        : 0;
    } else {
      level = sfwArtists.has(artist) ? 0 : 1;
    }
    if (!Number.isInteger(level) || level < 0 || level > 4) level = 0;

    const target = normalizedLevels[level];
    target.artists.details.push(artist);
    const commissions = commissionDetails[artist] || 0;
    const thumbnails = thumbnailDetails[artist] || 0;
    target.commissions.details[artist] = commissions;
    target.thumbnails.details[artist] = thumbnails;
    target.content_types.details[artist] =
      stats.sfw.content_types?.details?.[artist]
      || stats.nsfw.content_types?.details?.[artist]
      || {};
  });

  normalizedLevels.forEach((level) => {
    level.artists.details.sort((a, b) => a.localeCompare(b));
    level.artists.count = level.artists.details.length;
    level.commissions.count = Object.values(level.commissions.details)
      .reduce((sum, count) => sum + count, 0);
    level.thumbnails.count = Object.values(level.thumbnails.details)
      .reduce((sum, count) => sum + count, 0);
  });

  const levelTotals = normalizedLevels.map((level) => level.commissions.count);
  const totalCommissions = levelTotals.reduce((sum, count) => sum + count, 0);
  return { levels: normalizedLevels, levelTotals, totalCommissions };
}

function generatePanels(stats) {
  // Generate the "Total" panel with combined statistics.
  generatePanel({
    id: "Total",
    sections: [
      createLevelToggleSection("Artistes", stats, "artists"),
      createLevelToggleSection("Commissions", stats, "commissions"),
      createContentTypeSubsection(stats.levels, "total"),
    ],
  });

  CATEGORIES.forEach((category) => {
    const levels = stats.levels.filter((level) =>
      category.levels.includes(level.value)
    );
    const artists = levels.reduce((sum, level) => sum + level.artists.count, 0);
    const commissions = levels.reduce((sum, level) => sum + level.commissions.count, 0);
    generatePanel({
      id: category.label,
      sections: [
        createStatItem("Artistes", artists),
        createStatItem("Commissions", commissions),
        createContentTypeSubsection(levels, category.css),
      ],
    });
  });
}

/**
 * Generic panel generator
 *
 * @param {object} config - Configuration object for the panel.
 * The `config` object should have the following structure:
 * {
 *   id: string, // Unique ID for the panel.
 *   sections: array // Array of HTML elements representing sections within the panel.
 * }
 */
function generatePanel(config) {
  // Create a panel container
  const panel = document.createElement("div");
  panel.className = "panel"; // Assign a class for styling
  panel.id = config.id; // Set the panel's unique ID

  // Add each section to the panel
  config.sections.forEach((section) => {
    const container = createContainer(); // Create a container for the section
    container.appendChild(section); // Append the section to the container
    panel.appendChild(container); // Append the container to the panel
  });

  // Append the panel to the document body
  document.body.appendChild(panel);
}

function generateArtistsTable(stats) {
  const artistRows = [];
  stats.levels.forEach((level) => {
    level.artists.details.forEach((artist) => {
      artistRows.push({
        artist,
        level,
        category: getCategory(level.value),
        commissions: level.commissions.details[artist] || 0,
        thumbnails: level.thumbnails.details[artist] || 0,
        contentTypes: getContentTypePercentages(level, artist),
      });
    });
  });
  artistRows.sort((a, b) => a.artist.localeCompare(b.artist));
  const artists = {
    details: artistRows,
  };
  generateTable(artists, "artists");
}

function getContentTypePercentages(level, artist) {
  const contentTypes = level.content_types?.details?.[artist] || {};
  const commissions = Number(level.commissions.details[artist] || 0);
  const thumbnails = Number(level.thumbnails.details[artist] || 0);
  return Object.fromEntries(CONTENT_TYPES.map(({ key }) => {
    const value = Number(contentTypes[key]);
    return [
      key,
      Number.isFinite(value)
        ? value
        : key === "pictures" && commissions > 0
          ? calculatePercentage(thumbnails, commissions)
          : 0,
    ];
  }));
}

function generateTable(stats, label) {
  // Create a container for the table
  const container = document.createElement("div");
  container.classList = "table-container"; // Assign a class for styling
  document.body.appendChild(container);

  // Create a div for displaying search results
  const searchResults = document.createElement("div");
  searchResults.className = "search-results"; // Assign a class for styling
  searchResults.innerHTML = "&nbsp;"; // Initialize with a non-breaking space
  container.appendChild(searchResults);

  // Create the table element
  const table = document.createElement("table");
  table.className = "table"; // Assign a class for styling
  table.id = label; // Set the table's unique ID
  container.appendChild(table);

  // Create and append the table header
  const header = document.createElement("thead");
  table.appendChild(header);

  // Create and append the header row
  const headerRow = document.createElement("tr");
  header.appendChild(headerRow);

  // Create and append the search row
  const searchRow = document.createElement("tr");
  header.appendChild(searchRow);

  // Define the column headers and add them to the table
  [
    "Artist",
    "Category",
    "Level",
    "% Total",
    "% Type",
    "# Commissions",
    "# Pictures",
    ...CONTENT_TYPES.map(({ label: typeLabel }) => `% ${typeLabel}`),
    "% Pics / Coms",
  ].forEach((header, idx) => {
    const th = document.createElement("th");
    th.textContent = header; // Set the header text
    const contentType = CONTENT_TYPES[idx - 7];
    if (contentType) th.classList.add(`content-column-${contentType.key}`);
    th.addEventListener("click", clickHeader); // Add a click event listener for sorting
    headerRow.appendChild(th);

    const tdSearch = document.createElement("td");
    if (contentType) tdSearch.classList.add(`content-column-${contentType.key}`);

    if (idx !== 1 && idx !== 2) {
      // Create an input field for searching
      const inputSearch = document.createElement("input");
      inputSearch.type = [0, 1, 2].includes(idx) ? "text" : "number"; // Set the input type
      if (![0, 1, 2].includes(idx)) {
      inputSearch.step = idx === 5 || idx === 6 ? 1 : 0.01; // Set the step value for numeric inputs
        inputSearch.min = 0; // Set the minimum value
      }
      inputSearch.placeholder = header; // Set the placeholder text
      inputSearch.className = "search"; // Assign a class for styling
      inputSearch.addEventListener("input", searchColumn); // Add an input event listener for filtering
      tdSearch.appendChild(inputSearch);
    } else if (idx === 1) {
      const selectSearch = document.createElement("select");
      ["", ...CATEGORIES.map((category) => category.label)].forEach((answer) => {
        const option = document.createElement("option");
        option.textContent = answer;
        option.value = answer;
        selectSearch.appendChild(option);
      });
      selectSearch.addEventListener("change", selectValue);
      tdSearch.appendChild(selectSearch);
    } else {
      // Create a level dropdown for filtering
      const selectSearch = document.createElement("select");
      ["", ...LEVELS.map((level) => level.label)].forEach((answer) => {
        let option = document.createElement("option");
        option.textContent = answer;
        option.value = answer; // Set the option value
        selectSearch.appendChild(option);
      });
      selectSearch.addEventListener("change", selectValue); // Add a change event listener for filtering
      tdSearch.appendChild(selectSearch);
    }

    searchRow.appendChild(tdSearch);
  });

  // Create and append the table body
  const body = document.createElement("tbody");
  table.appendChild(body);

  // Populate the table rows with artist data
  const rows = document.createDocumentFragment();
  stats.details.forEach((record, idx) => {
    const { artist, level, category, commissions, thumbnails, contentTypes } = record;
    const row = document.createElement("tr");
    row.className = idx % 2 === 0 ? "even" : "odd";
    const values = [
      artist,
      category.label,
      level.label,
      `${calculatePercentage(commissions, totalCommissions)}%`,
      `${calculatePercentage(commissions, levelTotals[level.value])}%`,
      commissions,
      thumbnails,
      ...CONTENT_TYPES.map(({ key }) => `${contentTypes[key]}%`),
      `${calculatePercentage(thumbnails, commissions)}%`,
    ];

    values.forEach((value, column) => {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      if (column === 1) cell.className = category.css;
      if (column === 2) cell.className = level.css;
      if (column >= 7 && column <= 11) {
        const contentType = CONTENT_TYPES[column - 7];
        cell.classList.add(`content-${contentType.key}`, `content-column-${contentType.key}`);
      }
      row.appendChild(cell);
    });
    rows.appendChild(row);
  });
  body.appendChild(rows);

  CONTENT_TYPES.forEach(({ key }) => {
    if (stats.details.length > 0
      && stats.details.every((record) => record.contentTypes[key] === 0)) {
      table.querySelectorAll(`.content-column-${key}`).forEach((cell) => {
        cell.style.display = "none";
      });
    }
  });

  // Hide columns based on the initial filter value
  hideColumns(table.querySelector("select").value);
}

/**
 * Handles column search input events.
 * Filters table rows based on the input value in the search field.
 *
 * @param {Event} event - Input event from the search field.
 */
function searchColumn(event) {
  const td = event.currentTarget.parentElement; // Get the parent <td> of the input field.
  const col = Array.from(td.parentElement.children).findIndex(function (el) {
    return el === td; // Find the column index of the input field.
  });
  const searchValue = event.currentTarget.value.trim().toLowerCase(); // Normalize the search value.

  td.closest("table")
    .querySelectorAll(`tbody tr`) // Select all rows in the table body.
    .forEach((row) => {
      const fieldValue = [0, 3, 4, 7].includes(col)
        ? row
            .querySelector(`td:nth-child(${col + 1})`) // Get the cell in the current column.
            .textContent.trim()
            .substring(0, searchValue.length)
            .toLowerCase() // Normalize the cell value.
        : row
            .querySelector(`td:nth-child(${col + 1})`)
            .textContent.trim()
            .toLowerCase();

      let colArray;

      if (row.dataset.hidden !== undefined) {
        colArray = JSON.parse(row.dataset.hidden); // Parse the hidden column array if it exists.
      } else {
        colArray = []; // Initialize an empty array if it doesn't exist.
      }

      if (!fieldValue.includes(searchValue) && searchValue !== "") {
        if (!colArray.includes(col)) colArray.push(col); // Add the column index to the hidden array if it doesn't match.
      } else {
        const index = colArray.indexOf(col);
        if (index > -1) {
          colArray.splice(index, 1); // Remove the column index if it matches.
        }
      }

      row.dataset.hidden = JSON.stringify(colArray); // Update the hidden column array in the dataset.
    });

  hideRow(); // Hide rows based on the updated hidden column array.

  // Update the search results display.
  if (document.querySelectorAll("table tbody tr[hidden]").length > 0) {
    document.querySelector(".search-results").innerHTML = `Search results: ${
      document.querySelectorAll("table tbody tr").length -
      document.querySelectorAll("table tbody tr[hidden]").length
    } results`; // Display the number of matching results.
  } else {
    document.querySelector(".search-results").innerHTML = "&nbsp;"; // Clear the search results display.
  }
}

/**
 * Handles dropdown selection events for filtering.
 * Filters table rows based on the selected value in the dropdown.
 *
 * @param {Event} event - Change event from the dropdown.
 */
function selectValue(event) {
  const td = event.currentTarget.parentElement; // Get the parent <td> of the dropdown.
  const col = Array.from(td.parentElement.children).findIndex(function (el) {
    return el === td; // Find the column index of the dropdown.
  });
  const searchValue = event.currentTarget.value; // Get the selected value.

  td.closest("table")
    .querySelectorAll(`tbody tr`) // Select all rows in the table body.
    .forEach((row) => {
      const fieldValue = row.querySelector(
        `td:nth-child(${col + 1})`
      ).textContent; // Get the cell value in the current column.
      let colArray;

      if (row.dataset.hidden !== undefined) {
        colArray = JSON.parse(row.dataset.hidden); // Parse the hidden column array if it exists.
      } else {
        colArray = []; // Initialize an empty array if it doesn't exist.
      }

      if (!fieldValue.includes(searchValue) && searchValue !== "") {
        if (!colArray.includes(col)) colArray.push(col); // Add the column index to the hidden array if it doesn't match.
      } else {
        const index = colArray.indexOf(col);
        if (index > -1) {
          colArray.splice(index, 1); // Remove the column index if it matches.
        }
      }

      row.dataset.hidden = JSON.stringify(colArray); // Update the hidden column array in the dataset.
    });

  hideColumns(searchValue);

  hideRow(); // Hide rows based on the updated hidden column array.

  // Update the search results display.
  if (document.querySelectorAll("table tbody tr[hidden]").length > 0) {
    document.querySelector(".search-results").innerHTML = `Search results: ${
      document.querySelectorAll("table tbody tr").length -
      document.querySelectorAll("table tbody tr[hidden]").length
    } results`; // Display the number of matching results.
  } else {
    document.querySelector(".search-results").innerHTML = "&nbsp;"; // Clear the search results display.
  }
}

/**
 * Toggles row visibility based on search filters.
 */
function hideRow() {
  document.querySelectorAll("table tbody tr").forEach((row) => {
    if (row.dataset.hidden !== undefined) {
      const colArray = JSON.parse(row.dataset.hidden); // Parse the hidden column array.
      if (colArray.length > 0) {
        row.setAttribute("hidden", "hidden"); // Hide the row if the array is not empty.
      } else {
        row.removeAttribute("hidden"); // Show the row if the array is empty.
      }
    }
  });
}

function hideColumns(searchValue) {
  if (searchValue !== "") {
    Array.from(
      document.querySelectorAll(
        "table tr th:nth-child(4), table tr td:nth-child(4)"
      )
    ).forEach((element) => {
      element.style = "display: none";
    });
    Array.from(
      document.querySelectorAll(
        "table tr th:nth-child(5), table tr td:nth-child(5)"
      )
    ).forEach((element) => {
      element.style = "";
    });
  } else {
    Array.from(
      document.querySelectorAll(
        "table tr th:nth-child(4), table tr td:nth-child(4)"
      )
    ).forEach((element) => {
      element.style = "";
    });
    Array.from(
      document.querySelectorAll(
        "table tr th:nth-child(5), table tr td:nth-child(5)"
      )
    ).forEach((element) => {
      element.style = "display: none";
    });
  }
}

/**
 * Handles column header clicks for sorting.
 * @param {Event} event - Click event from header.
 */
function clickHeader(event) {
  const table = event.currentTarget.closest("table");
  const tableId = table.id;
  const th = event.currentTarget;
  const colIndex = Array.from(th.parentElement.children).indexOf(th);

  if (colIndex !== 1) {
    // Update sorting state
    const state = sortStates[tableId];
    const existingIndex = state.order.findIndex(
      (item) => item.column === colIndex
    );

    if (existingIndex === -1) {
      // New column sorting
      state.order.push({ column: colIndex, direction: "asc" });
      th.classList.toggle("asc");
    } else {
      // Update existing column sorting
      const currentDirection = state.order[existingIndex].direction;
      if (currentDirection === "asc") {
        state.order[existingIndex].direction = "desc";
        th.classList.toggle("asc");
        th.classList.toggle("desc");
      } else {
        // Remove column from sorting
        state.order.splice(existingIndex, 1);
        th.classList.toggle("desc");
        delete th.dataset.position;
      }
    }
  }

  // Update UI and sort table
  updateSortIndicators(table);
  sortTable(table);
}

/**
 * Updates visual indicators for sorted columns.
 * @param {HTMLTableElement} table - Target table to update.
 */
function updateSortIndicators(table) {
  const state = sortStates[table.id];
  const headers = table.querySelectorAll("th");

  headers.forEach((header, index) => {
    const sortIndex = state.order.findIndex((item) => item.column === index);
    if (sortIndex > -1) {
      header.dataset.position = sortIndex + 1;
    } else {
      delete header.dataset.position;
    }
  });
}

/**
 * Sorts table rows based on current sortStates.
 * @param {HTMLTableElement} table - Table to sort.
 */
function sortTable(table) {
  const state = sortStates[table.id];
  const tbody = table.querySelector("tbody");
  const rows = Array.from(tbody.querySelectorAll("tr"));
  const headers = table.querySelectorAll("th");

  rows.sort((a, b) => {
    if (Object.entries(state.order).length > 0) {
      for (const sort of state.order) {
        const colIndex = sort.column;
        const direction = sort.direction === "asc" ? 1 : -1;
        const aCell = a.cells[colIndex];
        const bCell = b.cells[colIndex];
        const aValue = parseValue(aCell.textContent, [0, 1, 2].includes(colIndex));
        const bValue = parseValue(bCell.textContent, [0, 1, 2].includes(colIndex));

        if (aValue !== bValue) {
          return aValue > bValue ? direction : -direction;
        }
      }
    } else {
      const aCell = a.cells[0];
      const bCell = b.cells[0];
      const aValue = parseValue(aCell.textContent, true);
      const bValue = parseValue(bCell.textContent, true);

      if (aValue !== bValue) {
        return aValue > bValue ? 1 : -1;
      }
    }
    return 0;
  });

  // Replace all rows in one DOM operation
  const sortedRows = document.createDocumentFragment();
  rows.forEach((row, idx) => {
    row.classList = idx % 2 === 0 ? "even" : "odd"; // Add alternating row classes
    sortedRows.appendChild(row);
  });
  tbody.replaceChildren(sortedRows);
}

/**
 * Parses cell content for sorting (numeric or string).
 * @param {string} content - Cell text content.
 * @param {boolean} isString - Whether to treat as string.
 * @returns {number|string} - Parsed value for comparison.
 */
function parseValue(content, isString) {
  const numericValue = Number(content.replace(/[^0-9.-]/g, ""));
  if (!isNaN(numericValue) && !isString) {
    return numericValue;
  } else {
    return content.toLowerCase();
  }
}

/**
 * Creates toggleable statistic section
 *
 * @param {string} label - The label for the section (e.g., "Artistes", "Commissions").
 * @param {object} stats - The statistics object containing SFW and NSFW data.
 * @param {string} type - The type of data ("artists" or "commissions").
 * @returns {HTMLElement} - The generated section element.
 */
function createLevelToggleSection(label, stats, type) {
  const total = stats.levels.reduce((sum, level) => sum + level[type].count, 0);
  const entries = stats.levels.map((level) => ({
    label: `${level.label}: ${calculatePercentage(level[type].count, total)}%`,
    css: level.css,
  }));

  const section = createStatSection(
    `checkbox-${label}`,
    `${label}: ${total}`,
    `ratio-${type.toLowerCase()}`,
    0,
    entries
  );
  const chart = section.querySelector(".pie-chart");
  let start = 0;
  const stops = stats.levels.map((level) => {
    const percentage = calculatePercentage(level[type].count, total);
    const end = start + percentage;
    const stop = `var(--level-${level.value}-color) ${start}% ${end}%`;
    start = end;
    return stop;
  });
  chart.style.background = `conic-gradient(${stops.join(", ")})`;
  return section;
}

/**
 * Creates image ratio subsection
 *
 * @param {object} data - The data object containing statistics for SFW or NSFW.
 * @param {string} type - The type of data ("sfw" or "nsfw").
 * @returns {HTMLElement} - The generated subsection element.
 */
function createImageSubsection(data, type) {
  const images = data.thumbnails.count;
  const others = data.commissions.count - images;
  const percentage = calculatePercentage(images, data.commissions.count);

  return createStatSection(
    `checkbox-images-${type}`,
    `Pictures: ${images} - Others: ${others}`,
    `ratio-images-${type}`,
    percentage,
    [
      { label: `pictures: ${percentage}%`, css: "level-0" },
      { label: `others: ${calculatePercentage(others, data.commissions.count)}%`, css: "level-4" },
    ]
  );
}

function createCategoryImageSubsection(images, commissions, category) {
  const others = commissions - images;
  const percentage = calculatePercentage(images, commissions);

  return createStatSection(
    `checkbox-images-${category.css}`,
    `Pictures: ${images} - Others: ${others}`,
    `ratio-images-${category.css}`,
    percentage,
    [
      { label: `pictures: ${percentage}%`, css: "category-light-nsfw" },
      { label: `others: ${calculatePercentage(others, commissions)}%`, css: "category-sfw" },
    ]
  );
}

/**
 * Creates image ratio section for Total panel
 *
 * @param {object} stats - The statistics object containing SFW and NSFW data.
 * @returns {HTMLElement} - The generated section element.
 */
function createLevelImageRatioSection(stats) {
  const totalImages = stats.levels.reduce((sum, level) => sum + level.thumbnails.count, 0);
  const totalCommissions = stats.levelTotals.reduce((sum, count) => sum + count, 0);
  const others = totalCommissions - totalImages;
  const percentage = calculatePercentage(totalImages, totalCommissions);

  return createStatSection(
    "checkbox-images-total",
    `Images: ${totalImages} - Others: ${others}`,
    "ratio-images",
    percentage,
    [
      { label: `pictures: ${percentage}%`, css: "level-0" },
      { label: `others: ${Math.round((100 - percentage + Number.EPSILON) * 100) / 100}%`, css: "level-4" },
    ]
  );
}

function aggregateContentTypes(levels) {
  const totals = Object.fromEntries(CONTENT_TYPES.map(({ key }) => [key, 0]));
  let totalCommissions = 0;

  levels.forEach((level) => {
    level.artists.details.forEach((artist) => {
      const commissions = Number(level.commissions.details[artist] || 0);
      const percentages = getContentTypePercentages(level, artist);
      totalCommissions += commissions;
      CONTENT_TYPES.forEach(({ key }) => {
        totals[key] += commissions * percentages[key] / 100;
      });
    });
  });

  return {
    totals,
    percentages: Object.fromEntries(CONTENT_TYPES.map(({ key }) => [
      key,
      calculatePercentage(totals[key], totalCommissions),
    ])),
  };
}

function createContentTypeSubsection(levels, id) {
  const { totals, percentages } = aggregateContentTypes(levels);
  const entries = CONTENT_TYPES.map(({ key, label }) => ({
    label: `${label}: ${percentages[key]}% (${Math.round(totals[key])})`,
    css: `content-${key}`,
  }));
  const section = createStatSection(
    `checkbox-content-types-${id}`,
    "Content types",
    `ratio-content-types-${id}`,
    0,
    entries
  );

  let start = 0;
  const stops = CONTENT_TYPES.map(({ key }) => {
    const end = start + percentages[key];
    const stop = `var(--content-${key}-color) ${start}% ${end}%`;
    start = end;
    return stop;
  });
  section.querySelector(".pie-chart").style.background =
    `conic-gradient(${stops.join(", ")})`;
  return section;
}

function createStatSection(inputId, labelText, chartId, percentage, valuesText) {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.id = inputId;

  const label = document.createElement("label");
  label.className = "stat";
  label.htmlFor = inputId;
  label.textContent = labelText;

  const chart = document.createElement("div");
  chart.className = "pie-chart";
  chart.id = chartId;
  chart.style.setProperty("--ratio-var", `${percentage}%`);

  if (Array.isArray(valuesText) && valuesText.every((value) => typeof value === "object")) {
    chart.style.setProperty("--level-count", valuesText.length);
  }

  const values = document.createElement("div");
  values.className = "values";
  (Array.isArray(valuesText) ? valuesText : []).forEach((value) => {
    const item = document.createElement("div");
    item.className = value.css;
    item.textContent = value.label;
    values.appendChild(item);
  });

  const details = document.createElement("div");
  details.className = "stat-container";
  details.append(chart, values);

  const section = document.createElement("div");
  section.append(input, label, details);
  return section;
}

/**
 * Utility function to create a container element.
 *
 * @returns {HTMLElement} - A div element with the class "container".
 */
function createContainer() {
  const container = document.createElement("div");
  container.className = "container";
  return container;
}

/**
 * Utility function to create a statistic item.
 *
 * @param {string} label - The label for the statistic (e.g., "Artistes").
 * @param {number} value - The value of the statistic.
 * @returns {HTMLElement} - A div element representing the statistic.
 */
function createStatItem(label, value) {
  const element = document.createElement("div");
  element.className = "stat";
  element.textContent = `${label}: ${value}`;
  return element;
}

/**
 * Calculates the percentage of a numerator relative to a denominator.
 *
 * @param {number} numerator - The numerator value.
 * @param {number} denominator - The denominator value.
 * @returns {number} - The calculated percentage.
 * Returns 0 if the denominator is 0 to avoid division by zero.
 */
function calculatePercentage(numerator, denominator) {
  return denominator === 0
    ? 0
    : Math.round((numerator / denominator) * 10000) / 100; // Return 0 if denominator is 0, otherwise calculate percentage.
}

