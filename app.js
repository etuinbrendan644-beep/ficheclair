const rules = [
  {
    title: "Informations sur la batterie",
    check(text) {
      const mentions = /batterie|autonomie|santé de batterie/i.test(text);

      const quantified =
        /(?:batterie|capacité|santé).{0,45}(?:\b\d{1,3}\s?%|\b\d{3,5}\s?mAh|\b\d+(?:[,.]\d+)?\s?Wh)|(?:\b\d{1,3}\s?%|\b\d{3,5}\s?mAh|\b\d+(?:[,.]\d+)?\s?Wh).{0,45}(?:batterie|capacité|santé)/i.test(text);

      if (quantified) {
        return {
          level: "found",
          status: "Valeur chiffrée repérée",
          message: "Une valeur chiffrée a été détectée. Vérifiez sa fiabilité et sa méthode de mesure."
        };
      }

      if (mentions) {
        return {
          level: "warning",
          status: "Mention trop vague",
          message: "Une mention concernant la batterie existe, mais aucune valeur précise n'a été détectée."
        };
      }

      return {
        level: "missing",
        status: "Information absente",
        message: "Aucune information sur la batterie n'a été détectée."
      };
    }
  },
  {
    title: "État esthétique",
    check(text) {
      const found = /état esthétique|état général|grade|rayures?|traces d'usure|excellent état|très bon état|bon état|état correct/i.test(text);

      return {
        level: found ? "found" : "missing",
        status: found ? "Mention repérée" : "Information absente",
        message: found
          ? "Une description de l'état esthétique a été repérée. Vérifiez qu'elle correspond au produit."
          : "L'état esthétique ne semble pas précisé."
      };
    }
  },
  {
    title: "Accessoires inclus",
    check(text) {
      const specific = /chargeur|câble|boîte|écouteurs|fourni avec|inclus avec/i.test(text);
      const generic = /accessoires/i.test(text);

      return {
        level: specific ? "found" : generic ? "warning" : "missing",
        status: specific ? "Mention repérée" : generic ? "À préciser" : "Information absente",
        message: specific
          ? "Au moins un accessoire est mentionné. Vérifiez la liste complète."
          : generic
            ? "Les accessoires sont évoqués, mais leur nature n'est pas précisée."
            : "Les accessoires fournis ne sont pas mentionnés."
      };
    }
  },
  {
    title: "Tests et vérifications",
    check(text) {
      const found = /tests? effectués|tests? réalisés|testé|testée|vérifié|vérifiée|diagnostic|contrôle qualité|contrôlé/i.test(text);

      return {
        level: found ? "found" : "missing",
        status: found ? "Mention repérée" : "Information absente",
        message: found
          ? "Une mention de test ou de vérification a été repérée."
          : "Aucune mention des tests ou vérifications n'a été détectée."
      };
    }
  },
  {
    title: "Garantie",
    check(text) {
      const mentions = /garantie|garanti/i.test(text);
      const duration = /garantie.{0,35}\b\d+\s?(?:mois|ans?)\b|\b\d+\s?(?:mois|ans?)\b.{0,35}garantie/i.test(text);

      return {
        level: duration ? "found" : mentions ? "warning" : "missing",
        status: duration ? "Durée repérée" : mentions ? "Durée à préciser" : "Information absente",
        message: duration
          ? "Une durée de garantie est mentionnée. Vérifiez les conditions applicables."
          : mentions
            ? "La garantie est évoquée, mais sa durée n'a pas été détectée."
            : "Aucune information sur la garantie n'a été détectée."
      };
    }
  }
];

const input = document.getElementById("product");
const button = document.getElementById("analyze");
const results = document.getElementById("results");
const checks = document.getElementById("checks");
const summary = document.getElementById("summary");
const error = document.getElementById("error");

button.addEventListener("click", () => {
  const description = input.value.trim();

  error.textContent = "";

  if (description.length < 20) {
    error.textContent = "Ajoute une description d'au moins 20 caractères.";
    return;
  }

  checks.replaceChildren();

  let counts = { found: 0, warning: 0, missing: 0 };

  rules.forEach(rule => {
    const result = rule.check(description);
    counts[result.level]++;

    const card = document.createElement("div");
    card.className = "check";

    const title = document.createElement("strong");
    title.textContent = rule.title;

    const status = document.createElement("span");
    status.className = `status ${result.level}`;
    status.textContent = result.status;

    const message = document.createElement("p");
    message.textContent = result.message;

    card.append(title, status, message);
    checks.append(card);
  });

  summary.textContent =
    `${counts.found} information(s) repérée(s), ` +
    `${counts.warning} à préciser et ${counts.missing} absente(s), ` +
    `sur ${rules.length} catégories examinées.`;

  results.hidden = false;
  results.scrollIntoView({ behavior: "smooth" });
});
// FicheClair 0.3 — Analyse de catalogue

const csvFile = document.getElementById("csvFile");
const analyzeCsv = document.getElementById("analyzeCsv");
const csvResults = document.getElementById("csvResults");
const csvRows = document.getElementById("csvRows");
const csvSummary = document.getElementById("csvSummary");
const csvError = document.getElementById("csvError");
const downloadReport = document.getElementById("downloadReport");

let lastReport = [];

function parseCSV(text, delimiter) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);

      if (row.some(v => v.trim())) rows.push(row);

      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (quoted) throw new Error("Guillemets CSV non terminés.");

  row.push(field);
  if (row.some(v => v.trim())) rows.push(row);

  return rows;
}

function normalizeHeader(value) {
  return value.trim().replace(/^\uFEFF/, "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

analyzeCsv.addEventListener("click", async () => {
  csvError.textContent = "";
  csvResults.hidden = true;
  lastReport = [];

  const file = csvFile.files[0];

  if (!file) {
    csvError.textContent = "Sélectionne un fichier CSV.";
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    csvError.textContent = "Maximum 2 Mo.";
    return;
  }

  try {
    const text = await file.text();
    const firstLine = text.split(/\r?\n/)[0];

    const delimiters = [",", ";", "\t"];
    const delimiter = delimiters.sort(
      (a, b) =>
        firstLine.split(b).length - firstLine.split(a).length
    )[0];

    const rows = parseCSV(text, delimiter);

    if (rows.length < 2) {
      throw new Error("Aucun produit trouvé.");
    }

    const headers = rows[0].map(normalizeHeader);

    const titleIndex = headers.findIndex(
      h => ["title", "titre", "nom", "product"].includes(h)
    );

    const descriptionIndex = headers.findIndex(
      h => ["description", "description produit", "desc"].includes(h)
    );

    if (titleIndex === -1 || descriptionIndex === -1) {
      throw new Error("Le CSV doit contenir les colonnes title et description.");
    }

    const products = rows.slice(1).filter(
      row => (row[descriptionIndex] || "").trim().length >= 20
    );

    if (!products.length) {
      throw new Error("Aucune description exploitable.");
    }

    if (products.length > 500) {
      throw new Error("Maximum 500 produits par analyse.");
    }

    products.forEach((product, index) => {
      const title = product[titleIndex]?.trim() || `Produit ${index + 1}`;
      const description = product[descriptionIndex];

      const results = rules.map(rule => ({
        title: rule.title,
        ...rule.check(description)
      }));

      const found = results.filter(r => r.level === "found").length;
      const warning = results.filter(r => r.level === "warning").length;
      const missing = results.filter(r => r.level === "missing").length;

      lastReport.push({
        title,
        found,
        warning,
        missing,
        issues: results
          .filter(r => r.level !== "found")
          .map(r => `${r.title}: ${r.status}`)
          .join(" | ")
      });
    });

    lastReport.sort(
      (a, b) =>
        (b.missing * 2 + b.warning) -
        (a.missing * 2 + a.warning)
    );

    csvRows.replaceChildren();

    lastReport.forEach(product => {
      const tr = document.createElement("tr");

      const values = [
        product.title,
        product.warning,
        product.missing,
        product.warning + product.missing > 0
          ? "À vérifier"
          : "Aucun signalement",
        product.issues || "Aucun problème détecté"
      ];

      values.forEach(value => {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      });

      csvRows.append(tr);
    });

    const flagged = lastReport.filter(
      p => p.warning + p.missing > 0
    ).length;

    csvSummary.textContent =
      `${lastReport.length} produits analysés, ${flagged} à vérifier.`;


    const totalIssues = lastReport.reduce(
      (total, product) => total + product.warning + product.missing, 0
    );

    document.getElementById("statTotal").textContent =
      String(lastReport.length);

    document.getElementById("statFlagged").textContent =
      `${flagged} (${Math.round(flagged / lastReport.length * 100)}%)`;

    document.getElementById("statIssues").textContent =
      String(totalIssues);

    document.getElementById("csvStats").hidden = false;

    saveAuditHistory({
      total: lastReport.length,
      flagged,
      totalIssues
    });

    csvResults.hidden = false;

  } catch (error) {
    csvError.textContent = error.message;
  }
});

downloadReport.addEventListener("click", () => {
  if (!lastReport.length) return;

  const escapeCSV = value => {
    let text = String(value ?? "");

    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;

    return `"${text.replace(/"/g, '""')}"`;
  };

  const headers = [
    "Produit",
    "Mentions repérées",
    "À préciser",
    "Absentes",
    "Points à vérifier"
  ];

  const lines = [
    headers.map(escapeCSV).join(";"),
    ...lastReport.map(product =>
      [
        product.title,
        product.found,
        product.warning,
        product.missing,
        product.issues
      ].map(escapeCSV).join(";")
    )
  ];

  const blob = new Blob(
    ["\uFEFF" + lines.join("\r\n")],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "ficheclair-rapport.csv";
  link.click();

  URL.revokeObjectURL(url);
});


// FicheClair 0.6 - Historique local des analyses

const historyKey = "ficheclair.auditHistory.v1";

function readAuditHistory() {
  try {
    const data = JSON.parse(localStorage.getItem(historyKey) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

let auditHistory = readAuditHistory();

const historyPanel = document.createElement("section");
historyPanel.className = "panel history-panel";
historyPanel.innerHTML = `
  <div class="history-heading">
    <div>
      <h3>Historique des analyses</h3>
      <p>Retrouvez vos 20 dernières analyses.</p>
    </div>
    <button type="button" id="clearHistory" class="secondary-button">
      Vider
    </button>
  </div>
  <div id="historyList" class="history-list"></div>
  <p id="historyNotice" class="history-notice">
    Historique enregistré uniquement dans ce navigateur.
  </p>
`;

const historyList = historyPanel.querySelector("#historyList");
const historyNotice = historyPanel.querySelector("#historyNotice");
const clearHistory = historyPanel.querySelector("#clearHistory");

const reportSection = document.getElementById("csvResults").closest("section");
reportSection.insertAdjacentElement("afterend", historyPanel);

function renderAuditHistory() {
  historyList.replaceChildren();

  if (auditHistory.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "Aucune analyse enregistrée pour le moment.";
    historyList.append(empty);
    return;
  }

  auditHistory.forEach(item => {
    const entry = document.createElement("article");
    entry.className = "history-item";

    const date = document.createElement("strong");
    const parsedDate = new Date(item.date);

    date.textContent = Number.isNaN(parsedDate.getTime())
      ? "Date inconnue"
      : new Intl.DateTimeFormat("fr-FR", {
          dateStyle: "medium",
          timeStyle: "short"
        }).format(parsedDate);

    const details = document.createElement("p");
    details.textContent =
      `${item.total} produits · ${item.flagged} à vérifier · ` +
      `${item.totalIssues} signalements`;

    entry.append(date, details);
    historyList.append(entry);
  });
}

function saveAuditHistory(summary) {
  auditHistory.unshift({
    date: new Date().toISOString(),
    total: summary.total,
    flagged: summary.flagged,
    totalIssues: summary.totalIssues
  });

  auditHistory = auditHistory.slice(0, 20);

  try {
    localStorage.setItem(historyKey, JSON.stringify(auditHistory));
    historyNotice.textContent =
      "Analyse enregistrée dans ce navigateur.";
  } catch {
    historyNotice.textContent =
      "Impossible d'enregistrer l'historique sur cet appareil.";
  }

  renderAuditHistory();
}

clearHistory.addEventListener("click", () => {
  if (!window.confirm("Effacer tout l'historique des analyses ?")) return;

  auditHistory = [];

  try {
    localStorage.removeItem(historyKey);
    historyNotice.textContent = "Historique effacé.";
  } catch {
    historyNotice.textContent = "Impossible d'effacer l'historique.";
  }

  renderAuditHistory();
});

renderAuditHistory();
