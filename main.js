function computeModel(params) {
  // ==== Parameters (ported from R) =======================================
  // Inputs (customize as needed)
  const kind = params.kind ?? [0, 1, 0, 0, 0]; // length 5
  const karenz = params.karenz ?? [0, 1, 0, 0, 0]; // length 5
  const tz = params.tz ?? [0, 1, 0, 0, 0]; // length 5
  const weBi = params.weBi ?? 0; // 0 none, 1 travel (1 yr zero), 2 Weiterbildung (+15% from next yr)
  const tz55 = params.tz55 ?? 0; // 0 no, 1 yes (50% pay from 55–64)

  // Base constants
  const gehalt_lehre = [915, 1074, 1412]; // 3 years
  let gehalt = params.gehalt ?? 2177; // monthly; multiplied by 14 later
  const kiBe = 14355 / 2; // yearly childcare benefit
  const kv_anpassung = 0.023; // yearly wage increase
  const disc = 0.03; // discount rate

  // Career bonus kb[1..8] per R logic
  // kb[i] depends on karenz[i] + tz[i] for i=1..5, etc.
  const kb = Array(8).fill(0);
  for (let i = 0; i < 5; i++) {
    const sum = (karenz[i] ?? 0) + (tz[i] ?? 0);
    kb[i] = sum === 0 ? 0.05 : sum === 1 ? 0.03 : 0.01;
  }
  kb[5] = weBi === 0 ? 0.05 : 0.03; // kb[6]
  kb[6] = 0.05; // kb[7]
  kb[7] = tz55 === 0 ? 0.05 : 0.03; // kb[8]

  // ==== Data structures (Alter 15..64 = 50 rows) =========================
  const n = 50;
  const Alter = Array.from({ length: n }, (_, i) => 15 + i);
  const Einkommen = Array(n).fill(0); // col 2 in R
  const dis_Einkommen = Array(n).fill(0); // col 4 in R
  const kum_Einkommen = Array(n).fill(0); // col 3 in R

  // Helpers that match R's pow(i-1)
  const pow = (base, exp) => Math.pow(base, exp);

  // ==== Stage 1: 15–19 (rows 1..5) =======================================
  // Rows are 1-based in R; here p is R row index; idx = p-1 in JS.
  for (let p = 1; p <= 3; p++) {
    const idx = p - 1;
    Einkommen[idx] = gehalt_lehre[p - 1] * pow(1 + kv_anpassung, p - 1) * 14;
  }
  for (let p = 4; p <= 5; p++) {
    const idx = p - 1;
    Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
  }
  for (let p = 1; p <= 5; p++) {
    const idx = p - 1;
    dis_Einkommen[idx] = Einkommen[idx] / pow(1 + disc, p - 1);
  }

  // ==== Stage 2: 20–24 (rows 6..10) ======================================
  for (let p = 6; p <= 10; p++) {
    const idx = p - 1;
    if (kind[0] === 0) {
      Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
    } else {
      if (karenz[0] === 0) {
        Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
      } else {
        if (p < 8) {
          Einkommen[idx] = kiBe * pow(1 + 0.02, p - 1);
        } else {
          Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
        }
      }
    }
  }
  // Teilzeit 20–24 (faithful to R: checks karenz[3] (!) )
  for (let p = 6; p <= 10; p++) {
    const idx = p - 1;
    if (tz[0] === 1) {
      if (karenz[2] === 1) {
        // R uses karenz[3,]
        if (p < 13) {
          Einkommen[idx] = kiBe * pow(1 + 0.02, p - 1);
        } else {
          Einkommen[idx] = Einkommen[idx] / 2;
        }
      } else {
        Einkommen[idx] = Einkommen[idx] / 2;
      }
    }
  }
  for (let p = 6; p <= 10; p++) {
    const idx = p - 1;
    dis_Einkommen[idx] = Einkommen[idx] / pow(1 + disc, p - 1);
  }
  gehalt = gehalt * (1 + kb[0]); // career bump at 25

  // ==== Stage 3: 25–29 (rows 11..15) =====================================
  for (let p = 11; p <= 15; p++) {
    const idx = p - 1;
    if (kind[1] === 0) {
      Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
    } else {
      if (karenz[1] === 0) {
        Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
      } else {
        if (p < 13) {
          Einkommen[idx] = kiBe * pow(1 + 0.02, p - 1);
        } else {
          Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
        }
      }
    }
  }
  // Teilzeit 25–29
  for (let p = 11; p <= 15; p++) {
    const idx = p - 1;
    if (tz[1] === 1) {
      if (karenz[1] === 1) {
        if (p < 13) {
          Einkommen[idx] = kiBe * pow(1 + 0.02, p - 1);
        } else {
          Einkommen[idx] = Einkommen[idx] / 2;
        }
      } else {
        Einkommen[idx] = Einkommen[idx] / 2;
      }
    }
  }
  for (let p = 11; p <= 15; p++) {
    const idx = p - 1;
    dis_Einkommen[idx] = Einkommen[idx] / pow(1 + disc, p - 1);
  }
  gehalt = gehalt * (1 + kb[1]); // at 30

  // ==== Stage 4: 30–34 (rows 16..20) =====================================
  for (let p = 16; p <= 20; p++) {
    const idx = p - 1;
    if (kind[2] === 0) {
      Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
    } else {
      if (karenz[2] === 0) {
        Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
      } else {
        if (p < 18) {
          Einkommen[idx] = kiBe * pow(1 + 0.02, p - 1);
        } else {
          Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
        }
      }
    }
  }
  // Teilzeit 30–34
  for (let p = 16; p <= 20; p++) {
    const idx = p - 1;
    if (tz[2] === 1) {
      if (karenz[2] === 1) {
        if (p < 18) {
          Einkommen[idx] = kiBe * pow(1 + 0.02, p - 1);
        } else {
          Einkommen[idx] = Einkommen[idx] / 2;
        }
      } else {
        Einkommen[idx] = Einkommen[idx] / 2;
      }
    }
  }
  for (let p = 16; p <= 20; p++) {
    const idx = p - 1;
    dis_Einkommen[idx] = Einkommen[idx] / pow(1 + disc, p - 1);
  }
  gehalt = gehalt * (1 + kb[2]); // at 35

  // ==== Stage 5: 35–39 (rows 21..25) =====================================
  for (let p = 21; p <= 25; p++) {
    const idx = p - 1;
    if (kind[3] === 0) {
      Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
    } else {
      if (karenz[3] === 0) {
        Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
      } else {
        if (p < 23) {
          Einkommen[idx] = kiBe * pow(1 + 0.02, p - 1);
        } else {
          Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
        }
      }
    }
  }
  // Teilzeit 35–39
  for (let p = 21; p <= 25; p++) {
    const idx = p - 1;
    if (tz[3] === 1) {
      if (karenz[3] === 1) {
        if (p < 23) {
          Einkommen[idx] = kiBe * pow(1 + 0.02, p - 1);
        } else {
          Einkommen[idx] = Einkommen[idx] / 2;
        }
      } else {
        Einkommen[idx] = Einkommen[idx] / 2;
      }
    }
  }
  for (let p = 21; p <= 25; p++) {
    const idx = p - 1;
    dis_Einkommen[idx] = Einkommen[idx] / pow(1 + disc, p - 1);
  }
  gehalt = gehalt * (1 + kb[3]); // at 40

  // ==== Stage 6: 40–44 (rows 26..30) =====================================
  for (let p = 26; p <= 30; p++) {
    const idx = p - 1;
    if (kind[4] === 0) {
      Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
    } else {
      if (karenz[4] === 0) {
        Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
      } else {
        if (p < 28) {
          Einkommen[idx] = kiBe * pow(1 + 0.02, p - 1);
        } else {
          Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
        }
      }
    }
  }
  // Teilzeit 40–44
  for (let p = 26; p <= 30; p++) {
    const idx = p - 1;
    if (tz[4] === 1) {
      if (karenz[4] === 1) {
        if (p < 28) {
          Einkommen[idx] = kiBe * pow(1 + 0.02, p - 1);
        } else {
          Einkommen[idx] = Einkommen[idx] / 2;
        }
      } else {
        Einkommen[idx] = Einkommen[idx] / 2;
      }
    }
  }
  for (let p = 26; p <= 30; p++) {
    const idx = p - 1;
    dis_Einkommen[idx] = Einkommen[idx] / pow(1 + disc, p - 1);
  }
  gehalt = gehalt * (1 + kb[4]); // at 45

  // ==== Stage 7: 45–49 (rows 31..35) – Weiterbildung/Pause ===============
  if (weBi === 2) {
    gehalt = gehalt * 1.15; // Weiterbildung boost before filling incomes
  }
  for (let p = 31; p <= 35; p++) {
    const idx = p - 1;
    if (weBi === 0) {
      Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
    } else if (weBi === 1) {
      Einkommen[idx] =
        p === 31 ? 0 : gehalt * pow(1 + kv_anpassung, p - 1) * 14;
    } else if (weBi === 2) {
      Einkommen[idx] =
        p === 31 ? 0 : gehalt * pow(1 + kv_anpassung, p - 1) * 14;
    }
  }
  for (let p = 31; p <= 35; p++) {
    const idx = p - 1;
    dis_Einkommen[idx] = Einkommen[idx] / pow(1 + disc, p - 1);
  }
  gehalt = gehalt * (1 + kb[5]); // at 50

  // ==== Stage 8: 50–54 (rows 36..40) =====================================
  for (let p = 36; p <= 40; p++) {
    const idx = p - 1;
    Einkommen[idx] = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
  }
  for (let p = 36; p <= 40; p++) {
    const idx = p - 1;
    dis_Einkommen[idx] = Einkommen[idx] / pow(1 + disc, p - 1);
  }
  gehalt = gehalt * (1 + kb[6]); // at 55

  // ==== Stage 9: 55–59 (rows 41..45) – Teilzeit ab 55 (1) ================
  for (let p = 41; p <= 45; p++) {
    const idx = p - 1;
    const base = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
    Einkommen[idx] = tz55 === 0 ? base : base / 2;
  }
  for (let p = 41; p <= 45; p++) {
    const idx = p - 1;
    dis_Einkommen[idx] = Einkommen[idx] / pow(1 + disc, p - 1);
  }
  gehalt = gehalt * (1 + kb[7]); // at 60

  // ==== Stage 10: 60–64 (rows 46..50) – Teilzeit ab 55 (2) ===============
  for (let p = 46; p <= 50; p++) {
    const idx = p - 1;
    const base = gehalt * pow(1 + kv_anpassung, p - 1) * 14;
    Einkommen[idx] = tz55 === 0 ? base : base / 2;
  }
  for (let p = 46; p <= 50; p++) {
    const idx = p - 1;
    dis_Einkommen[idx] = Einkommen[idx] / pow(1 + disc, p - 1);
  }

  // ==== Cumulative discounted income =====================================
  kum_Einkommen[0] = dis_Einkommen[0];
  for (let i = 1; i < n; i++) {
    kum_Einkommen[i] = kum_Einkommen[i - 1] + dis_Einkommen[i];
  }

  return { Alter, Einkommen, dis_Einkommen, kum_Einkommen };
}

// --- Plot cumulative discounted income -----------------
const chart = echarts.init(document.getElementById("chart"));
const chart2 = echarts.init(document.getElementById("chart2"));

// Saved configurations (in-memory)
const savedConfigs = [];

// Only the Economica eco palette is used
const palettes = {
  eco: [
    "#e98c25", // eco_peach
    "#A0191A", // eco_rot
    "#732C63", // eco_violett
    "#F7B820", // eco_gold
    "#233E63", // eco_blau
    "#098DB0", // eco_tuerkis
    "#58595C", // eco_dunkelgrau
    "#D3DDDE", // eco_hellgrau
  ],
};

let currentPalette = "eco";

function hexToRgba(hex, alpha) {
  const h = hex.replace("#", "");
  const bigint = parseInt(h, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function assignColorToConfig(cfg, idx) {
  const pal = palettes[currentPalette] || palettes.default;
  const color = pal[idx % pal.length];
  cfg._color = color;
  cfg._bg = hexToRgba(color, 0.75);
}

function readCurrentFilters() {
  const kind = [
    parseInt(document.getElementById("kindSelect").value),
    0,
    0,
    0,
    0,
  ];
  const karenz = [
    parseInt(document.getElementById("karenzSelect").value),
    0,
    0,
    0,
    0,
  ];
  const tz = [parseInt(document.getElementById("tzSelect").value), 0, 0, 0, 0];
  const weBi = parseInt(document.getElementById("weBiSelect").value);
  const tz55 = parseInt(document.getElementById("tz55Select").value);
  return { kind, karenz, tz, weBi, tz55 };
}
function renderSavedList() {
  const top = document.getElementById("savedConfigsTop");
  if (!top) return;

  // dispose any existing tooltip instances
  if (window._savedTooltips && window._savedTooltips.length) {
    window._savedTooltips.forEach((t) => {
      try {
        t.dispose();
      } catch (e) {}
    });
    window._savedTooltips = [];
  }

  top.innerHTML = "";
  const container = document.createElement("div");
  container.className = "config-chips row g-2";

  const mapWeBi = (v) =>
    v === 0 ? "Keine" : v === 1 ? "Reisen" : "Weiterbildung (+15%)";

  savedConfigs.forEach((cfg, idx) => {
    const chip = document.createElement("div");
    chip.className = "config-chip";
    const short = document.createElement("span");
    short.textContent = cfg.name || `K${idx + 1}`;

    // apply colors
    (function styleChipElement(chip, cfg) {
      if (cfg._bg) {
        chip.style.background = hexToRgba(cfg._color, 0.12);
        chip.style.borderColor = cfg._color || "rgba(0,0,0,0.08)";
        chip.style.color = cfg._color || "inherit";
        const del = chip.querySelector(".btn-chip-del");
        if (del) {
          del.style.borderColor = cfg._color || undefined;
          del.style.color = cfg._color || undefined;
          del.style.background = "transparent";
        }
      }
    })(chip, cfg);

    const htmlSummary = `
      <div class="small">
        <div class="tt-row"><span class="tt-label">Kind</span><span class="tt-value">${
          cfg.kind[0] ? "Ja" : "Nein"
        }</span></div>
        <div class="tt-row"><span class="tt-label">Karenz</span><span class="tt-value">${
          cfg.karenz[0] ? "Ja" : "Nein"
        }</span></div>
        <div class="tt-row"><span class="tt-label">Teilzeit (20–24)</span><span class="tt-value">${
          cfg.tz[0] ? "Ja" : "Nein"
        }</span></div>
        <div class="tt-row"><span class="tt-label">Weiterbildung</span><span class="tt-value">${mapWeBi(
          cfg.weBi
        )}</span></div>
        <div class="tt-row"><span class="tt-label">Teilzeit ab 55</span><span class="tt-value">${
          cfg.tz55 ? "Ja" : "Nein"
        }</span></div>
      </div>`;

    chip.setAttribute("title", htmlSummary);
    chip.setAttribute("data-bs-html", "true");
    chip.setAttribute("data-bs-toggle", "tooltip");
    chip.setAttribute("data-bs-placement", "top");
    chip.setAttribute("data-bs-custom-class", "custom-tooltip");

    // Clicking a chip now only refreshes visuals — no reordering
    chip.addEventListener("click", () => {
      try {
        renderSavedTable();
      } catch (e) {}
      updateChart();
    });

    const del = document.createElement("button");
    del.className = "btn btn-outline-danger btn-chip-del";
    del.innerHTML = "<i class='bi bi-x'></i>";
    del.addEventListener("click", (ev) => {
      ev.stopPropagation();
      savedConfigs.splice(idx, 1);
      renderSavedList();
      try {
        renderSavedTable();
      } catch (e) {}
      updateChart();
    });

    chip.appendChild(short);
    chip.appendChild(del);

    const col = document.createElement("div");
    col.className = "col-auto p-0";
    col.appendChild(chip);
    container.appendChild(col);
  });

  top.appendChild(container);

  // show/hide toggle button based on savedConfigs
  try {
    const toggle = document.getElementById("toggleTableBtn");
    if (toggle)
      toggle.style.display = savedConfigs.length > 0 ? "inline-flex" : "none";
  } catch (e) {}

  // init tooltips
  try {
    const triggers = container.querySelectorAll('[data-bs-toggle="tooltip"]');
    window._savedTooltips = Array.from(triggers).map(
      (el) => new bootstrap.Tooltip(el, { html: true, sanitize: false })
    );
  } catch (e) {}
}

function renderSavedTable() {
  const tableCont = document.getElementById("savedConfigsTable");
  if (!tableCont) return;
  if (savedConfigs.length === 0) {
    tableCont.innerHTML =
      "<div class='text-muted small'>Keine gespeicherten Konfigurationen.</div>";
    return;
  }

  const table = document.createElement("table");
  table.className = "table table-sm";
  const thead = document.createElement("thead");
  thead.innerHTML = `
    <tr>
      <th>Nr.</th>
      <th>Name</th>
      <th>Kind</th>
      <th>Karenz</th>
      <th>Teilzeit (20-24)</th>
      <th>Weiterbildung</th>
      <th>Teilzeit ab 55</th>
      <th></th>
    </tr>`;
  table.appendChild(thead);
  const tbody = document.createElement("tbody");

  savedConfigs.forEach((c, i) => {
    // ensure color exists for this config
    if (!c._color) assignColorToConfig(c, i);

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${i + 1}</td>
      <td><span class="config-color-dot" style="background: ${
        c._color || "#888"
      }" aria-hidden="true"></span>${c.name || "Konfiguration"}</td>
      <td>${c.kind[0] ? "Ja" : "Nein"}</td>
      <td>${c.karenz[0] ? "Ja" : "Nein"}</td>
      <td>${c.tz[0] ? "Ja" : "Nein"}</td>
      <td>${
        c.weBi === 0 ? "Keine" : c.weBi === 1 ? "Reisen" : "Weiterbildung"
      }</td>
      <td>${c.tz55 ? "Ja" : "Nein"}</td>
      <td><button class="btn btn-sm btn-outline-danger table-del">Löschen</button></td>`;

    // clicking row selects that config (move to front)
    tr.addEventListener("click", (ev) => {
      if (ev.target && ev.target.classList.contains("table-del")) return;
      // keep order unchanged, just refresh visuals
      try {
        renderSavedList();
      } catch (e) {}
      try {
        renderSavedTable();
      } catch (e) {}
      updateChart();
    });

    // delete button
    tr.querySelector(".table-del").addEventListener("click", (ev) => {
      ev.stopPropagation();
      savedConfigs.splice(i, 1);
      renderSavedList();
      renderSavedTable();
      updateChart();
    });

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  tableCont.innerHTML = "";
  tableCont.appendChild(table);
}

// Toggle table button wiring
try {
  const toggle = document.getElementById("toggleTableBtn");
  if (toggle) {
    toggle.addEventListener("click", () => {
      const tableCont = document.getElementById("savedConfigsTable");
      if (!tableCont) return;
      const isHidden = tableCont.style.display === "none";
      tableCont.style.display = isHidden ? "block" : "none";
      toggle.setAttribute("aria-pressed", isHidden ? "true" : "false");
      toggle.innerHTML = isHidden
        ? "<i class='bi bi-dash' style='font-size: 18px; line-height: 1;'></i>"
        : "<i class='bi bi-plus' style='font-size: 18px; line-height: 1;'></i>";
      if (isHidden) renderSavedTable();
    });
  }
} catch (e) {
  // ignore
}

// Wire up the Save button: read current filters, create a config, save and redraw
try {
  const saveBtn = document.getElementById("saveConfigBtn");
  if (saveBtn) {
    saveBtn.addEventListener("click", () => {
      const nameEl = document.getElementById("configName");
      const name =
        nameEl && nameEl.value.trim()
          ? nameEl.value.trim()
          : `Konfiguration ${savedConfigs.length + 1}`;
      const filters = readCurrentFilters();
      const cfg = { name, ...filters };
      assignColorToConfig(cfg, savedConfigs.length);
      savedConfigs.push(cfg);
      renderSavedList();
      try {
        renderSavedTable();
      } catch (e) {}
      updateChart();
    });
  }
} catch (e) {
  // ignore if DOM not ready
}

function updateChart() {
  // If there are no saved configs, clear chart and show placeholder
  if (savedConfigs.length === 0) {
    try {
      chart.clear();
      chart.setOption(
        {
          title: { text: "Bitte speichern Sie zuerst ein Szenario" },
        },
        true
      );
      // clear second chart
      try {
        chart2.clear();
        chart2.setOption(
          { title: { text: "Gesamtes Lebenseinkommen (diskontiert)" } },
          true
        );
      } catch (e) {}
    } catch (e) {
      // ignore if chart not yet initialized
    }
    return;
  }

  // Use the first saved config to get x-axis categories (Alter)
  const first = savedConfigs[0];
  const base = computeModel({
    kind: first.kind,
    karenz: first.karenz,
    tz: first.tz,
    weBi: first.weBi,
    tz55: first.tz55,
    gehalt: 2177,
  });

  const series = savedConfigs.map((cfg, i) => {
    const r = computeModel({
      kind: cfg.kind,
      karenz: cfg.karenz,
      tz: cfg.tz,
      weBi: cfg.weBi,
      tz55: cfg.tz55,
      gehalt: 2177,
    });
    if (!cfg._color) assignColorToConfig(cfg, i);
    return {
      type: "line",
      name: cfg.name || `Saved ${i + 1}`,
      data: r.kum_Einkommen,
      symbol: "none",
      smooth: true,
      lineStyle: { color: cfg._color },
      itemStyle: { color: cfg._color },
    };
  });

  chart.setOption(
    {
      title: { text: "Kumuliertes Einkommen (diskontiert) im Zeitverlauf" },
      legend: { show: true },
      tooltip: {
        trigger: "axis",
        valueFormatter: (v) => Math.round(v).toLocaleString("de-AT") + " €",
      },
      xAxis: {
        type: "category",
        data: base.Alter,
        name: "Alter",
        axisLabel: {
          interval: function (index, value) {
            return index % 5 === 0;
          },
        },
      },
      yAxis: {
        type: "value",
        nameRotate: 90,
        nameLocation: "middle",
        nameGap: 50,
        axisLabel: { formatter: (v) => Math.round(v / 1000) + "k" },
      },
      series,
    },
    true
  );

  // --- Update bar chart showing total cumulative income per saved config ---
  try {
    const names = savedConfigs.map(
      (c, i) => c.name || `Konfiguration ${i + 1}`
    );
    const totals = savedConfigs.map((c) => {
      const r = computeModel({
        kind: c.kind,
        karenz: c.karenz,
        tz: c.tz,
        weBi: c.weBi,
        tz55: c.tz55,
        gehalt: 2177,
      });
      return Math.round(r.kum_Einkommen[r.kum_Einkommen.length - 1]);
    });
    // Single aggregated bar series (one bar per saved config). No legend.
    chart2.setOption(
      {
        title: { text: "Gesamtes Lebenseinkommen (diskontiert)" },
        legend: { show: false },
        tooltip: {
          valueFormatter: (v) => Math.round(v).toLocaleString("de-AT") + " €",
        },
        xAxis: { type: "category", data: names },
        yAxis: {
          type: "value",
          axisLabel: { formatter: (v) => Math.round(v / 1000) + "k" },
        },
        series: [
          {
            name: "Gesamt",
            type: "bar",
            data: totals,
            itemStyle: {
              color: function (params) {
                const c = savedConfigs[params.dataIndex];
                return c && c._bg ? c._bg : undefined;
              },
            },
          },
        ],
      },
      true
    );
  } catch (e) {
    // ignore chart2 errors
  }
}

window.addEventListener("resize", () => {
  try {
    chart.resize();
  } catch (e) {}
  try {
    chart2.resize();
  } catch (e) {}
});
