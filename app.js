const rules = [
  {
    title: "Capacité de la batterie",
    check(text) {
      const mentions = /\b(?:batterie|battery|autonomie|capacité de batterie|santé de batterie)\b/i.test(text);

      const percentage =
        /(?:\b(?:batterie|battery|capacité|santé|autonomie)\b.{0,50}\b\d{1,3}\s?%|\b\d{1,3}\s?%.{0,50}\b(?:batterie|battery|capacité|santé|autonomie)\b)/i.test(text);

      const capacity =
        /\b\d{3,5}\s?mAh\b|\b\d+(?:[,.]\d+)?\s?Wh\b/i.test(text);

      if (percentage || capacity) {
        return {
          level: "found",
          status: "Valeur chiffrée repérée",
          message: "Une valeur liée à la batterie a été détectée. Vérifiez sa source et sa fiabilité."
        };
      }

      if (mentions) {
        return {
          level: "warning",
          status: "Mention trop vague",
          message: "La batterie est mentionnée, mais aucune capacité ou santé chiffrée n'a été détectée."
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
      const description = text.replace(
        /\b(?:batterie|battery|autonomie)\b[^.!?;\n]{0,80}/gi,
        " "
      );

      const explicit =
        /\b(?:état esthétique|aspect esthétique|état général|grade\s*[abc]|rayures?|traces d'usure|micro[- ]?rayures)\b/i.test(description);

      const quality =
        /\b(?:comme neuf|excellent état|très bon état|bon état|état correct|état satisfaisant)\b/i.test(description);

      const vague = /\bétat\b/i.test(description);

      return {
        level: explicit || quality ? "found" : vague ? "warning" : "missing",
        status: explicit || quality
          ? "Description repérée"
          : vague ? "Description imprécise" : "Information absente",
        message: explicit || quality
          ? "Une description esthétique a été détectée. Vérifiez qu'elle correspond réellement à l'appareil."
          : vague
            ? "L'état est évoqué, mais sa description manque de précision."
            : "Aucune description de l'état esthétique n'a été détectée."
      };
    }
  },

  {
    title: "Tests fonctionnels",
    check(text) {
      const normalized = text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

      const componentTest =
        /\b(?:ecran|camera|batterie|connectivite|wifi|bluetooth|haut parleur|microphone|micro|boutons?|touch id|face id)\b.{0,50}\b(?:tests?|testes?|testee?s?|verifies?|verifiee?s?|controles?|controlee?s?)\b|\b(?:tests?|testes?|verifies?|controles?)\b.{0,50}\b(?:ecran|camera|batterie|connectivite|wifi|bluetooth|haut parleur|microphone|micro|boutons?|touch id|face id)\b/.test(normalized);

      const namedTest =
        /\btests?\s+(?:fonctionnels?|complets?|de\s+(?:ecran|camera|batterie|connectivite))\b/.test(normalized);

      const generic =
        /\b(?:teste|testee|testes|testees|verifie|verifiee|verifies|verifiees|controle|controlee|controles|controlees)\b/.test(normalized);

      return {
        level: componentTest || namedTest ? "found" : generic ? "warning" : "missing",
        status: componentTest || namedTest
          ? "Tests détaillés mentionnés"
          : generic ? "Mention trop générale" : "Information absente",
        message: componentTest || namedTest
          ? "Des composants ou des tests fonctionnels précis sont mentionnés. Vérifiez les contrôles réellement réalisés."
          : generic
            ? "Le produit est présenté comme testé, mais les contrôles ne sont pas détaillés."
            : "Aucune mention des tests fonctionnels n'a été détectée."
      };
    }
  },

  {
    title: "Réparations et pièces",
    check(text) {
      const normalized = text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

      const noRepair =
        /\b(?:aucun(?:e|s|es)?|pas\s+d[' ]?|pas\s+de|sans)\s+(?:reparations?|interventions?|remplacements?|pieces?(?:\s+(?:remplacees?|changees?))?|composants?(?:\s+(?:remplaces?|changes?))?)\b/.test(normalized);

      const component =
        /\b(?:ecran|batterie|camera|connecteur|composant|piece|port de charge)\b/;

      const action =
        /\b(?:remplace(?:e|es|ees)?|repare(?:e|es|ees)?|change(?:e|es|ees)?)\b/;

      const positiveRepair =
        new RegExp(`${component.source}.{0,60}${action.source}`).test(normalized) ||
        new RegExp(`${action.source}.{0,60}${component.source}`).test(normalized);

      const mentions =
        /\b(?:pieces?|composants?|reparations?|remplacement|remplace|remplacee|remplaces|remplacees|repare|reparee|repares|reparees)\b/.test(normalized);

      if (noRepair && positiveRepair) {
        return {
          level: "warning",
          status: "Contradiction détectée",
          message: "La fiche indique qu'aucune réparation n'a été effectuée, mais mentionne également une pièce remplacée ou réparée. Une vérification humaine est nécessaire."
        };
      }

      if (noRepair) {
        return {
          level: "found",
          status: "Absence déclarée",
          message: "Le vendeur indique qu'aucune réparation n'a été effectuée. Cette déclaration n'est pas vérifiée."
        };
      }

      if (positiveRepair) {
        return {
          level: "found",
          status: "Information repérée",
          message: "Une pièce remplacée ou une réparation est mentionnée. Vérifiez la nature et les détails de l'intervention."
        };
      }

      return {
        level: "warning",
        status: "À vérifier",
        message: mentions
          ? "Les réparations ou pièces sont évoquées, mais les détails sont insuffisants."
          : "Aucune information sur les réparations n'a été détectée. Vérifiez si cela s'applique au produit."
      };
    }
  },

  {
    title: "Accessoires fournis",
    check(text) {
      const normalized = text.normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

      const none =
        /\b(?:aucun(?:e|s|es)?|pas\s+d[' ]?|pas\s+de|sans)\s+(?:accessoires?|chargeur|cable|ecouteurs|adaptateur|boite)\b/.test(normalized) ||
        /\b(?:accessoires?|chargeur|cable|ecouteurs|adaptateur|boite)\b.{0,35}\b(?:non fourni|non inclus|non compris|absent)\b/.test(normalized);

      if (none) {
        return {
          level: "found",
          status: "Absence déclarée",
          message: "Le vendeur indique que ces accessoires ne sont pas fournis. Vérifiez le contenu réel du colis."
        };
      }

      const specific =
        /\b(?:chargeur|cable|boite|ecouteurs|adaptateur)\b.{0,40}\b(?:inclus|fourni|compris)\b|\b(?:inclus|fourni|compris)\b.{0,40}\b(?:chargeur|cable|boite|ecouteurs|adaptateur)\b/.test(normalized);

      const generic =
        /\baccessoires?\b|\bfourni avec\b|\binclus avec\b/.test(normalized);

      return {
        level: specific ? "found" : "warning",
        status: specific ? "Mention repérée" : "À préciser",
        message: specific
          ? "Au moins un accessoire est mentionné. Vérifiez la liste complète."
          : generic
            ? "Les accessoires sont évoqués, mais leur nature n'est pas précisée."
            : "Le contenu du colis n'est pas détaillé. Vérifiez les accessoires réellement fournis."
      };
    }
  },

  {
    title: "Garantie annoncée",
    check(text) {
      const mentions = /\bgarantie|garanti\b/i.test(text);

      const duration =
        /garantie.{0,35}\b\d+\s?(?:mois|ans?)\b|\b\d+\s?(?:mois|ans?)\b.{0,35}garantie/i.test(text);

      return {
        level: duration ? "found" : mentions ? "warning" : "missing",
        status: duration
          ? "Durée repérée"
          : mentions ? "Durée à préciser" : "Information absente",
        message: duration
          ? "Une durée de garantie est mentionnée. Vérifiez les conditions et la couverture."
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

    <button
      type="button"
      id="clearHistory"
      class="history-delete-button"
      title="Supprimer l'historique"
      aria-label="Supprimer tout l'historique"
    >
      <svg viewBox="0 0 24 24" fill="none"
           xmlns="http://www.w3.org/2000/svg"
           aria-hidden="true">
        <path d="M4 7h16M10 11v6M14 11v6"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"/>
        <path d="M5 7l1 14h12l1-14M9 7V4h6v3"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linejoin="round"/>
      </svg>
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

const dashAudits = document.getElementById("dashAudits");
const dashProducts = document.getElementById("dashProducts");
const dashFlagged = document.getElementById("dashFlagged");
const dashIssues = document.getElementById("dashIssues");
const dashboardChart = document.getElementById("dashboardChart");
const dashFlagRate = document.getElementById("dashFlagRate");
const dashRateBar = document.getElementById("dashRateBar");
const dashRateText = document.getElementById("dashRateText");
const dashProgress = document.querySelector(".quality-track[role='progressbar']");

function renderDashboard() {
  const validHistory = auditHistory.slice(0, 20).filter(item =>
    item && Number.isFinite(Number(item.total)) &&
    Number.isFinite(Number(item.flagged)) &&
    Number.isFinite(Number(item.totalIssues))
  );

  const totals = validHistory.reduce((sum, item) => {
    sum.audits += 1;
    sum.products += Math.max(0, Number(item.total));
    sum.flagged += Math.max(0, Number(item.flagged));
    sum.issues += Math.max(0, Number(item.totalIssues));
    return sum;
  }, { audits: 0, products: 0, flagged: 0, issues: 0 });

  dashAudits.textContent = String(totals.audits);
  dashProducts.textContent = String(totals.products);
  dashFlagged.textContent = String(totals.flagged);
  dashIssues.textContent = String(totals.issues);

  const rate = totals.products > 0
    ? Math.min(100, Math.round(totals.flagged / totals.products * 100))
    : 0;

  dashFlagRate.textContent = totals.products > 0 ? `${rate}%` : "—";
  dashRateBar.style.width = `${rate}%`;
  dashProgress.setAttribute("aria-valuenow", String(rate));

  dashRateText.textContent = totals.products > 0
    ? `${totals.flagged} produit(s) sur ${totals.products} présentent au moins un point à contrôler dans les imports conservés.`
    : "Importez un catalogue pour afficher vos statistiques.";

    // Comparaison des deux derniers imports CSV
  const dashboardComparison = document.getElementById("dashboardComparison");

  if (dashboardComparison) {
    if (validHistory.length < 2) {
      dashboardComparison.className =
        "comparison-result comparison-neutral";

      dashboardComparison.textContent =
        validHistory.length === 1
          ? "Effectuez un deuxième import pour comparer vos résultats."
          : "Aucune analyse disponible pour le moment.";
    } else {
      const latest = validHistory[0];
      const previous = validHistory[1];

      const latestTotal = Number(latest.total);
      const previousTotal = Number(previous.total);

      const latestRate = latestTotal > 0
        ? Math.round(Number(latest.flagged) / latestTotal * 100)
        : 0;

      const previousRate = previousTotal > 0
        ? Math.round(Number(previous.flagged) / previousTotal * 100)
        : 0;

      const difference = latestRate - previousRate;

      if (difference < 0) {
        dashboardComparison.className =
          "comparison-result comparison-better";

        dashboardComparison.textContent =
          `Amélioration : le taux de fiches à vérifier baisse de ${Math.abs(difference)} point(s), de ${previousRate}% à ${latestRate}%.`;
      } else if (difference > 0) {
        dashboardComparison.className =
          "comparison-result comparison-worse";

        dashboardComparison.textContent =
          `Attention : le taux de fiches à vérifier augmente de ${difference} point(s), de ${previousRate}% à ${latestRate}%.`;
      } else {
        dashboardComparison.className =
          "comparison-result comparison-neutral";

        dashboardComparison.textContent =
          `Stable : le taux de fiches à vérifier reste à ${latestRate}%.`;
      }
    }
  }dashboardChart.replaceChildren();

  if (validHistory.length === 0) {
    const empty = document.createElement("p");
    empty.className = "dashboard-empty";
    empty.textContent = "Aucun import enregistré. Votre activité apparaîtra ici après une première analyse CSV.";
    dashboardChart.append(empty);
    return;
  }

  validHistory.slice(0, 6).reverse().forEach(item => {
    const total = Math.max(0, Number(item.total));
    const flagged = Math.min(total, Math.max(0, Number(item.flagged)));
    const itemRate = total > 0 ? Math.round(flagged / total * 100) : 0;

    const entry = document.createElement("div");
    entry.className = "chart-entry";

    const meta = document.createElement("div");
    meta.className = "chart-meta";

    const dateLabel = document.createElement("span");
    const date = new Date(item.date);
    dateLabel.textContent = Number.isNaN(date.getTime())
      ? "Date inconnue"
      : new Intl.DateTimeFormat("fr-FR", {
          day: "2-digit",
          month: "short"
        }).format(date);

    const countLabel = document.createElement("strong");
    countLabel.className = "chart-count";
    countLabel.textContent = `${total} produit(s)`;

    meta.append(dateLabel, countLabel);

    const track = document.createElement("div");
    track.className = "chart-track";
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", `${flagged} produits à vérifier sur ${total}`);

    const bar = document.createElement("span");
    bar.style.width = `${itemRate}%`;
    track.append(bar);

    const detail = document.createElement("span");
    detail.className = "chart-detail";
    detail.textContent = `${flagged} à vérifier · ${itemRate}%`;

    entry.append(meta, track, detail);
    dashboardChart.append(entry);
  });
}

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
  renderDashboard();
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
  renderDashboard();
});

renderAuditHistory();
renderDashboard();


// Affichage et glisser-déposer du fichier CSV
const csvFileName = document.getElementById("csvFileName");
const csvUploadCard = document.querySelector(".upload-card");

if (csvFile && csvFileName && csvUploadCard) {
  const refreshCsvFileName = () => {
    const selectedFile = csvFile.files && csvFile.files[0];

    csvFileName.textContent = selectedFile
      ? `Fichier sélectionné : ${selectedFile.name}`
      : "Aucun fichier sélectionné";

    csvFileName.classList.toggle("has-file", Boolean(selectedFile));

    if (csvError) csvError.textContent = "";
  };

  csvFile.addEventListener("change", refreshCsvFileName);

  ["dragenter", "dragover"].forEach((eventName) => {
    csvUploadCard.addEventListener(eventName, (event) => {
      event.preventDefault();
      csvUploadCard.classList.add("drag-over");
    });
  });

  ["dragleave", "dragend"].forEach((eventName) => {
    csvUploadCard.addEventListener(eventName, () => {
      csvUploadCard.classList.remove("drag-over");
    });
  });

  csvUploadCard.addEventListener("drop", (event) => {
    event.preventDefault();
    csvUploadCard.classList.remove("drag-over");

    const files = event.dataTransfer && event.dataTransfer.files;

    if (!files || files.length === 0) return;

    if (!files[0].name.toLowerCase().endsWith(".csv")) {
      csvError.textContent = "Le fichier doit être au format CSV.";
      return;
    }

    csvFile.files = files;
    refreshCsvFileName();
  });
}


// FicheClair — Déblocage des analyses (prototype démo)
(() => {
  const overlay = document.createElement("div");
  overlay.id = "analysisUnlockModal";
  overlay.className = "unlock-backdrop";
  overlay.hidden = true;

  overlay.innerHTML = `
    <section class="unlock-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unlockTitle">

      <div class="unlock-icon">FC</div>

      <span class="unlock-tag">FICHECLAIR ACCESS</span>

      <h2 id="unlockTitle">Débloquer votre analyse</h2>

      <p class="unlock-description">
        Choisissez comment accéder à votre prochaine analyse.
      </p>

      <div class="unlock-options">
        <button type="button" id="unlockWatchAd" class="unlock-ad">
          <span class="unlock-option-icon">▶</span>
          <span>
            <strong>Publicité récompensée</strong>
            <small>Débloquer une analyse gratuitement</small>
          </span>
          <span class="unlock-arrow">›</span>
        </button>

        <button type="button" id="unlockPremium" class="unlock-premium">
          <span class="unlock-option-icon">♛</span>
          <span>
            <strong>Passer à Premium</strong>
            <small>Plus de liberté, sans publicité</small>
          </span>
          <span class="unlock-arrow">›</span>
        </button>
      </div>

      <p id="unlockStatus" class="unlock-status" role="status">
        Choisissez une option pour continuer.
      </p>

      <p class="unlock-demo-note">
        Version de démonstration : aucune vraie publicité
        n'est diffusée et aucun paiement n'est effectué.
      </p>

      <button type="button" id="unlockCancel" class="unlock-cancel">
        Annuler
      </button>
    </section>
  `;

  document.body.append(overlay);

  const watchButton = overlay.querySelector("#unlockWatchAd");
  const premiumButton = overlay.querySelector("#unlockPremium");
  const cancelButton = overlay.querySelector("#unlockCancel");
  const status = overlay.querySelector("#unlockStatus");

  let pendingButton = null;
  let countdownTimer = null;
  let bypassNextAnalysis = false;

  function stopCountdown() {
    if (countdownTimer !== null) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }

    watchButton.disabled = false;
    premiumButton.disabled = false;
  }

  function closeModal() {
    stopCountdown();
    overlay.hidden = true;
    pendingButton = null;
  }

  function finishDemo() {
    const button = pendingButton;

    closeModal();

    if (button) {
      bypassNextAnalysis = true;
      button.click();
    }
  }

  function openModal(button) {
    pendingButton = button;
    stopCountdown();

    status.textContent = "Choisissez une option pour continuer.";
    overlay.hidden = false;
    watchButton.focus();
  }

  watchButton.addEventListener("click", () => {
    let remaining = 20;

    watchButton.disabled = true;
    premiumButton.disabled = true;

    status.textContent =
      "Simulation publicitaire : " + remaining + " secondes restantes.";

    countdownTimer = setInterval(() => {
      remaining -= 1;

      if (remaining > 0) {
        status.textContent =
          "Simulation publicitaire : " + remaining +
          " secondes restantes.";
        return;
      }

      clearInterval(countdownTimer);
      countdownTimer = null;

      status.textContent = "Récompense de démonstration validée !";

      window.setTimeout(finishDemo, 700);
    }, 1000);
  });

  premiumButton.addEventListener("click", () => {
    status.textContent =
      "Premium arrive bientôt. Aucun abonnement ni paiement n'est activé.";
  });

  cancelButton.addEventListener("click", closeModal);

  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !overlay.hidden) {
      closeModal();
    }
  });

  document.addEventListener("click", (event) => {
    const trigger = event.target instanceof Element
      ? event.target.closest("#analyze, #analyzeCsv")
      : null;

    if (!trigger) return;

    if (bypassNextAnalysis) {
      bypassNextAnalysis = false;
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();

    openModal(trigger);
  }, true);
})();
