(function () {
  const HISTORY_KEY = "phishlens_scan_history";
  const SCAN_DELAY_MS = 350;

  let scanHistory = loadHistory();
  let inboxItems = JSON.parse(JSON.stringify(window.PhishLens.INBOX_ITEMS));
  let selectedInboxId = null;
  let currentMessageReport = null;
  let currentHighlightMode = "highlights";
  let messageScanSeq = 0;
  let urlScanSeq = 0;
  const trainingRounds = window.PhishLens.TRAINING_ROUNDS || [];
  let trainingIndex = 0;
  let trainingResults = [];
  let trainingAnsweredCurrent = false;

  function loadHistory() {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
    } catch (err) {
      return [];
    }
  }

  function saveHistory() {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(scanHistory));
    renderHistory();
    renderStats();
  }

  function recordScan(type, preview, score, verdict) {
    scanHistory.unshift({
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      type: type,
      preview: preview.length > 68 ? preview.slice(0, 68) + "..." : preview,
      score: score,
      verdict: verdict
    });
    if (scanHistory.length > 50) {
      scanHistory = scanHistory.slice(0, 50);
    }
    saveHistory();
  }

  function escapeHtml(str) {
    return window.PhishLens.analyzer.escapeHtml(str);
  }

  function badgeClass(verdict) {
    if (verdict === "High Risk Phishing" || verdict === "Quarantined") {
      return "verdict-badge badge-danger";
    }
    if (verdict === "Suspicious") {
      return "verdict-badge badge-warn";
    }
    if (verdict === "Safe") {
      return "verdict-badge badge-safe";
    }
    return "verdict-badge badge-neutral";
  }

  function barColor(score) {
    if (score >= 60) {
      return "#ef4444";
    }
    if (score >= 28) {
      return "#f59e0b";
    }
    return "#10b981";
  }

  function restartScanBar(loaderEl) {
    const bar = loaderEl.querySelector(".scan-progress-bar");
    if (!bar) {
      return;
    }
    bar.style.animation = "none";
    void bar.offsetWidth;
    bar.style.animation = "";
  }

  function renderStats() {
    const total = scanHistory.length;
    const high = scanHistory.filter(function (i) { return i.verdict === "High Risk Phishing"; }).length;
    const susp = scanHistory.filter(function (i) { return i.verdict === "Suspicious"; }).length;
    const safe = scanHistory.filter(function (i) { return i.verdict === "Safe"; }).length;

    document.getElementById("statTotalScans").textContent = total;
    document.getElementById("statHighRisk").textContent = high;
    document.getElementById("statSuspicious").textContent = susp;
    document.getElementById("statSafe").textContent = safe;
    document.getElementById("historyCountBadge").textContent = total;
  }

  function updateEngineStatus() {
    const hasKey = Boolean(window.PhishLens.geminiClient.getApiKey());
    const pill = document.getElementById("engineStatusPill");
    const pillText = document.getElementById("engineStatusText");
    const meta = document.getElementById("heroTelemetryMeta");

    if (hasKey) {
      pill.classList.add("mode-live");
      pillText.textContent = "Hybrid Local + Gemini Live";
      meta.textContent = "5-Axis NLP + Zero-Trust URL Anatomy + Live Gemini Semantic Check";
    } else {
      pill.classList.remove("mode-live");
      pillText.textContent = "Hybrid Local AI Ready";
      meta.textContent = "5-Axis NLP Scoring · URL Anatomy · Offline-Ready";
    }
  }

  function switchTab(tabName) {
    document.querySelectorAll(".nav-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach(function (panel) {
      panel.classList.toggle("active", panel.id === "tab-" + tabName);
    });
  }

  function renderThreatRadar(signals, overallScore) {
    const svg = document.getElementById("threatRadarSvg");
    const cx = 155;
    const cy = 118;
    const maxR = 62;
    const color = barColor(overallScore);

    function polarPoint(index, radius) {
      const angle = ((-90 + index * 72) * Math.PI) / 180;
      return {
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius
      };
    }

    let svgMarkup = "";

    [0.25, 0.5, 0.75, 1].forEach(function (ratio) {
      const r = maxR * ratio;
      const pts = [];
      for (let i = 0; i < 5; i += 1) {
        const p = polarPoint(i, r);
        pts.push(p.x.toFixed(1) + "," + p.y.toFixed(1));
      }
      svgMarkup += '<polygon class="radar-ring" points="' + pts.join(" ") + '"></polygon>';
    });

    for (let i = 0; i < 5; i += 1) {
      const outer = polarPoint(i, maxR);
      svgMarkup += '<line class="radar-axis" x1="' + cx + '" y1="' + cy + '" x2="' + outer.x.toFixed(1) + '" y2="' + outer.y.toFixed(1) + '"></line>';
    }

    const dataPoints = signals.map(function (sig, i) {
      const r = sig.score > 0 ? Math.max(5, (sig.score / 100) * maxR) : 3;
      return polarPoint(i, r);
    });

    const polyPoints = dataPoints.map(function (p) {
      return p.x.toFixed(1) + "," + p.y.toFixed(1);
    }).join(" ");

    svgMarkup += '<polygon class="radar-poly" points="' + polyPoints + '" fill="' + color + '" fill-opacity="0.22" stroke="' + color + '" stroke-width="2"></polygon>';

    dataPoints.forEach(function (p, i) {
      svgMarkup += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3.4" fill="' + color + '"><title>' + escapeHtml(signals[i].name + ": " + signals[i].score + "%") + '</title></circle>';
    });

    const labelConfigs = [
      { x: 155, y: 38, anchor: "middle", lines: ["Link Risk"] },
      { x: 224, y: 92, anchor: "start", lines: ["Credential", "Harvesting"] },
      { x: 198, y: 183, anchor: "start", lines: ["Brand", "Impersonation"] },
      { x: 112, y: 186, anchor: "end", lines: ["Urgency"] },
      { x: 86, y: 92, anchor: "end", lines: ["Structural", "Anomalies"] }
    ];

    labelConfigs.forEach(function (cfg) {
      svgMarkup += '<text class="radar-label" x="' + cfg.x + '" y="' + cfg.y + '" text-anchor="' + cfg.anchor + '">';
      cfg.lines.forEach(function (line, lineIdx) {
        const dy = lineIdx === 0 ? "0" : "11";
        svgMarkup += '<tspan x="' + cfg.x + '" dy="' + dy + '">' + line + '</tspan>';
      });
      svgMarkup += "</text>";
    });

    svg.innerHTML = svgMarkup;
  }

  function clearTacticCallout() {
    document.getElementById("tacticCallout").classList.add("hidden");
    document.querySelectorAll("#annotatedMessage .hl-token.active-token").forEach(function (el) {
      el.classList.remove("active-token");
    });
  }

  function showTacticCallout(index, targetEl) {
    if (!currentMessageReport || !currentMessageReport.highlights[index]) {
      return;
    }
    const meta = currentMessageReport.highlights[index];
    document.querySelectorAll("#annotatedMessage .hl-token.active-token").forEach(function (el) {
      el.classList.remove("active-token");
    });
    if (targetEl) {
      targetEl.classList.add("active-token");
    }

    const catBadge = document.getElementById("tacticCategoryBadge");
    catBadge.textContent = meta.category;
    catBadge.className = "verdict-badge " + (meta.severity === "danger" ? "badge-danger" : "badge-warn");
    catBadge.style.marginBottom = "0";

    document.getElementById("tacticTokenChip").textContent = meta.token;
    document.getElementById("tacticExplanation").textContent = meta.tactic;
    document.getElementById("tacticCallout").classList.remove("hidden");
  }

  function renderHighlightBox() {
    if (!currentMessageReport) {
      return;
    }
    const box = document.getElementById("annotatedMessage");
    const hint = document.getElementById("highlightHint");
    const hlBtn = document.getElementById("toggleHighlightsBtn");
    const redBtn = document.getElementById("toggleRedactedBtn");

    clearTacticCallout();

    if (currentHighlightMode === "highlights") {
      hlBtn.classList.add("active");
      redBtn.classList.remove("active");
      box.innerHTML = currentMessageReport.annotatedHtml;
      hint.textContent = currentMessageReport.highlights.length > 0
        ? "Click any highlighted phrase to inspect why attackers use that tactic."
        : "No threat phrases or malicious links detected in this message.";
    } else {
      hlBtn.classList.remove("active");
      redBtn.classList.add("active");
      box.innerHTML = currentMessageReport.redactedHtml;
      hint.textContent = currentMessageReport.redactionCount > 0
        ? "Safe Redacted View active: " + currentMessageReport.redactionCount + " suspicious link or OTP/card request segment(s) masked."
        : "Safe Redacted View active: no suspicious links or OTP/card requests required masking.";
    }
  }

  function renderMessageReport(payload, report) {
    currentMessageReport = report;
    currentHighlightMode = "highlights";

    const resultContent = document.getElementById("messageResultContent");
    const gauge = document.getElementById("gaugeProgress");
    const circumference = 314;

    gauge.style.strokeDashoffset = circumference;
    gauge.style.stroke = barColor(report.score);
    document.getElementById("riskScoreValue").textContent = report.score;

    const badge = document.getElementById("verdictBadge");
    badge.textContent = report.verdict;
    badge.className = badgeClass(report.verdict);
    document.getElementById("verdictHeadline").textContent = report.headline;
    document.getElementById("verdictSummary").textContent = report.summary;

    renderThreatRadar(report.signals, report.score);

    const barsWrap = document.getElementById("signalBars");
    barsWrap.innerHTML = "";
    report.signals.forEach(function (sig) {
      const row = document.createElement("div");
      row.className = "signal-row";

      const top = document.createElement("div");
      top.className = "signal-row-top";
      const nameEl = document.createElement("span");
      nameEl.textContent = sig.name;
      const valEl = document.createElement("strong");
      valEl.textContent = sig.score + "%";
      top.appendChild(nameEl);
      top.appendChild(valEl);

      const track = document.createElement("div");
      track.className = "bar-track";
      const fill = document.createElement("div");
      fill.className = "bar-fill";
      fill.style.width = "0%";
      fill.style.backgroundColor = barColor(sig.score);
      fill.dataset.targetWidth = sig.score + "%";
      track.appendChild(fill);

      row.appendChild(top);
      row.appendChild(track);
      barsWrap.appendChild(row);
    });

    renderHighlightBox();

    const indList = document.getElementById("indicatorsList");
    indList.innerHTML = "";
    report.indicators.forEach(function (ind) {
      const li = document.createElement("li");
      const catSpan = document.createElement("span");
      catSpan.className = "indicator-cat";
      catSpan.textContent = ind.category + ":";
      li.appendChild(catSpan);
      li.appendChild(document.createTextNode(ind.detail));
      indList.appendChild(li);
    });

    const defList = document.getElementById("defenseList");
    defList.innerHTML = "";
    report.defenses.forEach(function (d) {
      const li = document.createElement("li");
      li.textContent = d;
      defList.appendChild(li);
    });

    resultContent.classList.remove("hidden");

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        gauge.style.strokeDashoffset = circumference - (report.score / 100) * circumference;
        barsWrap.querySelectorAll(".bar-fill").forEach(function (bar) {
          bar.style.width = bar.dataset.targetWidth || "0%";
        });
      });
    });

    recordScan(payload.channel, payload.subject || payload.body, report.score, report.verdict);
  }

  function runMessageScan() {
    const channel = document.getElementById("channelSelect").value;
    const sender = document.getElementById("senderInput").value;
    const subject = document.getElementById("subjectInput").value;
    const body = document.getElementById("messageInput").value.trim();

    if (!body) {
      alert("Please paste a message or select one of the quick test samples first.");
      return;
    }

    messageScanSeq += 1;
    const seq = messageScanSeq;

    const emptyEl = document.getElementById("messageEmptyState");
    const loaderEl = document.getElementById("messageScanLoader");
    const resultEl = document.getElementById("messageResultContent");

    emptyEl.classList.add("hidden");
    resultEl.classList.add("hidden");
    loaderEl.classList.remove("hidden");
    restartScanBar(loaderEl);

    const payload = { channel: channel, sender: sender, subject: subject, body: body };

    setTimeout(async function () {
      if (seq !== messageScanSeq) {
        return;
      }

      const report = window.PhishLens.analyzer.analyzeMessage(payload);
      loaderEl.classList.add("hidden");
      renderMessageReport(payload, report);

      const llmBlock = document.getElementById("llmInsightBlock");
      const llmText = document.getElementById("llmInsightText");
      const aiModeTag = document.getElementById("aiModeTag");

      if (window.PhishLens.geminiClient.getApiKey()) {
        llmBlock.classList.remove("hidden");
        llmText.textContent = "Querying Gemini API for semantic verification...";
        aiModeTag.textContent = "Hybrid Mode: Local NLP + Live Gemini API";
        const insight = await window.PhishLens.geminiClient.requestSemanticReview(payload, report);
        if (seq === messageScanSeq) {
          llmText.textContent = insight || "No additional commentary returned.";
        }
      } else {
        llmBlock.classList.add("hidden");
        aiModeTag.textContent = "Local NLP + Heuristic Engine (Offline Ready)";
      }
    }, SCAN_DELAY_MS);
  }

  function renderSafetyCheckIcon(status) {
    if (status === "safe") {
      return '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    }
    if (status === "warn") {
      return '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="8" x2="12" y2="13"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
    }
    return '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
  }

  function renderUrlReport(report) {
    document.getElementById("urlResultContent").classList.remove("hidden");

    const badge = document.getElementById("urlVerdictBadge");
    badge.textContent = report.verdict;
    badge.className = badgeClass(report.verdict);
    document.getElementById("urlScoreVal").textContent = report.score;
    document.getElementById("urlVerdictTitle").textContent = report.host || report.raw;

    const checklistEl = document.getElementById("urlSafetyChecklist");
    checklistEl.innerHTML = "";
    (report.safetyChecks || []).forEach(function (chk) {
      const item = document.createElement("div");
      item.className = "safety-check-item";

      const top = document.createElement("div");
      top.className = "safety-check-top";
      const iconWrap = document.createElement("span");
      iconWrap.className = "safety-check-icon check-" + chk.status;
      iconWrap.innerHTML = renderSafetyCheckIcon(chk.status);
      const labelEl = document.createElement("span");
      labelEl.textContent = chk.label;
      top.appendChild(iconWrap);
      top.appendChild(labelEl);

      const detailEl = document.createElement("div");
      detailEl.className = "safety-check-detail";
      detailEl.textContent = chk.detail;

      item.appendChild(top);
      item.appendChild(detailEl);
      checklistEl.appendChild(item);
    });

    const spoofCard = document.getElementById("brandSpoofCard");
    if (report.brandSpoof) {
      spoofCard.classList.remove("hidden");
      document.getElementById("spoofBrandBadge").textContent = "Impersonates " + report.brandSpoof.brandName;

      const suspHostEl = document.getElementById("spoofSuspiciousHost");
      suspHostEl.innerHTML = "";
      report.brandSpoof.suspiciousSpans.forEach(function (sp) {
        const span = document.createElement("span");
        span.className = sp.type === "mismatch" ? "diff-char-mismatch" : "diff-char-match";
        span.textContent = sp.text;
        suspHostEl.appendChild(span);
      });

      const offDomainEl = document.getElementById("spoofOfficialDomain");
      offDomainEl.innerHTML = "";
      report.brandSpoof.officialSpans.forEach(function (sp) {
        const span = document.createElement("span");
        span.className = sp.type === "target" ? "diff-char-target" : "diff-char-match";
        span.textContent = sp.text;
        offDomainEl.appendChild(span);
      });

      const notesEl = document.getElementById("spoofDiffNotes");
      notesEl.innerHTML = "";
      report.brandSpoof.notes.forEach(function (note) {
        const chip = document.createElement("span");
        chip.className = "spoof-note-chip";
        chip.textContent = note;
        notesEl.appendChild(chip);
      });
    } else {
      spoofCard.classList.add("hidden");
    }

    const grid = document.getElementById("urlAnatomyGrid");
    grid.innerHTML = "";
    report.anatomy.forEach(function (seg) {
      const card = document.createElement("div");
      card.className = "anatomy-card";
      const riskLabel = seg.risk === "danger" ? "High Risk" : (seg.risk === "warn" ? "Caution" : "Normal");
      const riskCls = seg.risk === "danger" ? "badge-danger" : (seg.risk === "warn" ? "badge-warn" : "badge-safe");

      const lbl = document.createElement("div");
      lbl.className = "anatomy-label";
      lbl.textContent = seg.label;

      const val = document.createElement("div");
      val.className = "anatomy-val";
      val.textContent = seg.value;

      const st = document.createElement("span");
      st.className = "verdict-badge " + riskCls;
      st.style.marginBottom = "0";
      st.textContent = riskLabel;

      card.appendChild(lbl);
      card.appendChild(val);
      card.appendChild(st);
      grid.appendChild(card);
    });

    const list = document.getElementById("urlFindingsList");
    list.innerHTML = "";
    report.findings.forEach(function (f) {
      const li = document.createElement("li");
      const cat = document.createElement("span");
      cat.className = "indicator-cat";
      cat.textContent = f.category + ":";
      li.appendChild(cat);
      li.appendChild(document.createTextNode(f.detail));
      list.appendChild(li);
    });

    recordScan("URL", report.raw, report.score, report.verdict);
  }

  function runUrlScan() {
    const input = document.getElementById("urlInput").value.trim();
    if (!input) {
      alert("Please enter a URL or choose a sample URL.");
      return;
    }

    urlScanSeq += 1;
    const seq = urlScanSeq;

    const loaderEl = document.getElementById("urlScanLoader");
    const resultEl = document.getElementById("urlResultContent");

    resultEl.classList.add("hidden");
    loaderEl.classList.remove("hidden");
    restartScanBar(loaderEl);

    setTimeout(function () {
      if (seq !== urlScanSeq) {
        return;
      }
      const report = window.PhishLens.urlInspector.inspectUrl(input);
      loaderEl.classList.add("hidden");
      if (!report) {
        return;
      }
      renderUrlReport(report);
    }, SCAN_DELAY_MS);
  }

  function channelTagClass(channel) {
    if (channel === "SMS") {
      return "channel-tag tag-sms";
    }
    if (channel === "WhatsApp / Chat") {
      return "channel-tag tag-wa";
    }
    return "channel-tag tag-email";
  }

  function formatBodyWithUrlSpans(body) {
    const urls = window.PhishLens.analyzer.extractUrls(body);
    if (urls.length === 0) {
      return escapeHtml(body);
    }

    const candidates = [];
    urls.forEach(function (u) {
      const idx = body.indexOf(u);
      if (idx !== -1) {
        candidates.push({ start: idx, end: idx + u.length, text: u });
      }
    });
    candidates.sort(function (a, b) { return a.start - b.start; });

    let out = "";
    let cursor = 0;
    candidates.forEach(function (c) {
      if (c.start >= cursor) {
        out += escapeHtml(body.slice(cursor, c.start));
        out += '<span class="inbox-url-inline">' + escapeHtml(c.text) + "</span>";
        cursor = c.end;
      }
    });
    out += escapeHtml(body.slice(cursor));
    return out;
  }

  function authPillClass(val) {
    const lower = (val || "").toLowerCase();
    if (lower === "pass") {
      return "auth-pill auth-pass";
    }
    if (lower === "fail") {
      return "auth-pill auth-fail";
    }
    return "auth-pill auth-none";
  }

  function sendInboxItemToDeepScanner(item) {
    if (!item) {
      return;
    }
    document.getElementById("channelSelect").value = item.channel;
    document.getElementById("senderInput").value = item.sender;
    document.getElementById("subjectInput").value = item.subject;
    document.getElementById("messageInput").value = item.body;
    switchTab("scanner");
    window.scrollTo({ top: 0, behavior: "smooth" });
    runMessageScan();
  }

  function renderInbox() {
    const list = document.getElementById("inboxList");
    list.innerHTML = "";
    inboxItems.forEach(function (item) {
      const card = document.createElement("div");
      card.className = "inbox-item" + (item.id === selectedInboxId ? " selected" : "");

      const top = document.createElement("div");
      top.className = "inbox-item-top";

      const chTag = document.createElement("span");
      chTag.className = channelTagClass(item.channel);
      chTag.textContent = item.channel;

      const stBadge = document.createElement("span");
      stBadge.className = badgeClass(item.status);
      stBadge.style.marginBottom = "0";
      stBadge.textContent = item.status;

      top.appendChild(chTag);
      top.appendChild(stBadge);

      const subj = document.createElement("strong");
      subj.textContent = item.subject;

      const meta = document.createElement("p");
      meta.className = "muted mono-text";
      meta.style.marginTop = "2px";
      meta.textContent = item.sender + " · " + item.time;

      const footer = document.createElement("div");
      footer.style.marginTop = "8px";
      footer.style.display = "flex";
      footer.style.justifyContent = "space-between";
      footer.style.alignItems = "center";
      footer.style.gap = "8px";

      const snippet = document.createElement("span");
      snippet.className = "muted";
      snippet.style.fontSize = "0.78rem";
      snippet.style.flex = "1";
      snippet.style.minWidth = "0";
      snippet.style.overflow = "hidden";
      snippet.style.textOverflow = "ellipsis";
      snippet.style.whiteSpace = "nowrap";
      snippet.textContent = item.body;

      const deepBtn = document.createElement("button");
      deepBtn.type = "button";
      deepBtn.className = "btn-accent-outline btn-sm";
      deepBtn.style.padding = "4px 9px";
      deepBtn.style.fontSize = "0.72rem";
      deepBtn.style.flexShrink = "0";
      deepBtn.textContent = "Send to Deep Scanner";
      deepBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        selectInboxItem(item.id);
        sendInboxItemToDeepScanner(item);
      });

      footer.appendChild(snippet);
      footer.appendChild(deepBtn);

      card.appendChild(top);
      card.appendChild(subj);
      card.appendChild(meta);
      card.appendChild(footer);

      card.addEventListener("click", function () {
        selectInboxItem(item.id);
      });
      list.appendChild(card);
    });
  }

  function renderInboxStructuredBody(item) {
    const container = document.getElementById("detailStructuredView");
    container.innerHTML = "";

    if (item.channel === "Email") {
      const headerBlock = document.createElement("div");
      headerBlock.className = "email-header-block";

      const rows = [
        { k: "From", v: item.sender },
        { k: "To", v: item.recipient || "user@workspace.lk" },
        { k: "Return-Path", v: item.returnPath || item.sender },
        { k: "Received", v: item.time }
      ];

      rows.forEach(function (r) {
        const row = document.createElement("div");
        row.className = "email-header-row";
        const keyEl = document.createElement("span");
        keyEl.className = "email-header-key";
        keyEl.textContent = r.k;
        const valEl = document.createElement("span");
        valEl.className = "email-header-val";
        valEl.textContent = r.v;
        row.appendChild(keyEl);
        row.appendChild(valEl);
        headerBlock.appendChild(row);
      });

      const auth = item.auth || { spf: "None", dkim: "None", dmarc: "None" };
      const authStrip = document.createElement("div");
      authStrip.className = "email-auth-strip";

      [
        { name: "SPF", status: auth.spf },
        { name: "DKIM", status: auth.dkim },
        { name: "DMARC", status: auth.dmarc }
      ].forEach(function (proto) {
        const pill = document.createElement("span");
        pill.className = authPillClass(proto.status);
        pill.textContent = proto.name + ": " + proto.status.toUpperCase();
        authStrip.appendChild(pill);
      });

      headerBlock.appendChild(authStrip);
      container.appendChild(headerBlock);

      const bodyDiv = document.createElement("div");
      bodyDiv.className = "inbox-msg-body";
      bodyDiv.innerHTML = formatBodyWithUrlSpans(item.body);
      container.appendChild(bodyDiv);
      return;
    }

    const isWa = item.channel === "WhatsApp / Chat";
    const stage = document.createElement("div");
    stage.className = "chat-bubble-stage " + (isWa ? "wa-stage" : "sms-stage");

    const topbar = document.createElement("div");
    topbar.className = "chat-stage-topbar";

    const contactMeta = document.createElement("div");
    contactMeta.className = "chat-contact-meta";

    const avatar = document.createElement("div");
    avatar.className = "chat-avatar";
    const cleanAlpha = item.sender.replace(/[^a-zA-Z0-9]/g, "");
    avatar.textContent = (cleanAlpha.slice(0, 2) || "ID").toUpperCase();

    const infoWrap = document.createElement("div");
    const senderTitle = document.createElement("div");
    senderTitle.className = "chat-sender-name";
    senderTitle.textContent = item.sender;
    const senderSub = document.createElement("div");
    senderSub.className = "chat-sender-sub";
    senderSub.textContent = item.platformMeta || (isWa ? "External WhatsApp Contact" : "External SMS Gateway");
    infoWrap.appendChild(senderTitle);
    infoWrap.appendChild(senderSub);

    contactMeta.appendChild(avatar);
    contactMeta.appendChild(infoWrap);

    const chBadge = document.createElement("span");
    chBadge.className = channelTagClass(item.channel);
    chBadge.textContent = isWa ? "WhatsApp" : "SMS";

    topbar.appendChild(contactMeta);
    topbar.appendChild(chBadge);
    stage.appendChild(topbar);

    const bubble = document.createElement("div");
    bubble.className = "chat-bubble " + (isWa ? "wa-bubble" : "sms-bubble");
    bubble.innerHTML = formatBodyWithUrlSpans(item.body);

    const timeRow = document.createElement("div");
    timeRow.className = "chat-bubble-time";
    timeRow.textContent = item.time + (isWa ? " · Incoming" : " · Carrier SMS");
    bubble.appendChild(timeRow);

    stage.appendChild(bubble);
    container.appendChild(stage);
  }

  function selectInboxItem(id) {
    selectedInboxId = id;
    renderInbox();
    const item = inboxItems.find(function (m) { return m.id === id; });
    if (!item) {
      return;
    }

    document.getElementById("inboxDetailEmpty").classList.add("hidden");
    document.getElementById("inboxDetailView").classList.remove("hidden");

    const chTag = document.getElementById("detailChannel");
    chTag.textContent = item.channel;
    chTag.className = channelTagClass(item.channel);

    document.getElementById("detailSubject").textContent = item.subject;
    document.getElementById("detailSender").textContent = "From: " + item.sender + " (" + item.time + ")";

    const statusBadge = document.getElementById("detailStatusBadge");
    statusBadge.textContent = item.status;
    statusBadge.className = badgeClass(item.status);
    statusBadge.style.marginBottom = "0";

    renderInboxStructuredBody(item);

    const summaryBox = document.getElementById("detailScanSummary");
    if (item.analysis) {
      summaryBox.classList.remove("hidden");
      summaryBox.innerHTML = "";
      const headStrong = document.createElement("strong");
      headStrong.textContent = "AI Risk Score: " + item.analysis.score + "/100 (" + item.analysis.verdict + ")";
      summaryBox.appendChild(headStrong);
      item.analysis.indicators.forEach(function (ind) {
        const line = document.createElement("div");
        line.style.marginTop = "4px";
        line.textContent = "• " + ind.category + ": " + ind.detail;
        summaryBox.appendChild(line);
      });
    } else {
      summaryBox.classList.add("hidden");
    }
  }

  function scanInboxItem(item) {
    const report = window.PhishLens.analyzer.analyzeMessage(item);
    item.analysis = report;
    item.status = report.verdict;
    recordScan(item.channel + " (Inbox)", item.subject, report.score, report.verdict);
  }

  function renderHistory() {
    const tbody = document.getElementById("historyTableBody");
    if (scanHistory.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="muted center-cell">No scans recorded yet. Run a message or URL scan to populate the log.</td></tr>';
      return;
    }

    tbody.innerHTML = "";
    scanHistory.forEach(function (entry) {
      const tr = document.createElement("tr");

      const tdTime = document.createElement("td");
      tdTime.className = "mono-text";
      tdTime.textContent = entry.time;

      const tdType = document.createElement("td");
      tdType.textContent = entry.type;

      const tdPreview = document.createElement("td");
      tdPreview.textContent = entry.preview;

      const tdScore = document.createElement("td");
      const scoreStrong = document.createElement("strong");
      scoreStrong.className = "mono-text";
      scoreStrong.textContent = entry.score + "/100";
      tdScore.appendChild(scoreStrong);

      const tdVerdict = document.createElement("td");
      const vBadge = document.createElement("span");
      vBadge.className = badgeClass(entry.verdict);
      vBadge.style.marginBottom = "0";
      vBadge.textContent = entry.verdict;
      tdVerdict.appendChild(vBadge);

      tr.appendChild(tdTime);
      tr.appendChild(tdType);
      tr.appendChild(tdPreview);
      tr.appendChild(tdScore);
      tr.appendChild(tdVerdict);
      tbody.appendChild(tr);
    });
  }

  function renderTrainingProgress() {
    const track = document.getElementById("trainingProgressTrack");
    track.innerHTML = "";
    trainingRounds.forEach(function (round, idx) {
      const seg = document.createElement("div");
      let cls = "training-step-seg";
      if (trainingResults[idx]) {
        cls += trainingResults[idx].correct ? " seg-correct" : " seg-wrong";
      } else if (idx === trainingIndex && trainingIndex < trainingRounds.length) {
        cls += " seg-active";
      }
      seg.className = cls;
      track.appendChild(seg);
    });
  }

  function updateTrainingHud() {
    const correctCount = trainingResults.filter(function (r) { return r && r.correct; }).length;
    const total = trainingRounds.length;
    document.getElementById("trainingScoreVal").textContent = correctCount + " / " + total;
    const roundDisplay = Math.min(trainingIndex + 1, total);
    document.getElementById("trainingRoundLabel").textContent =
      trainingIndex >= total ? "Completed" : "Round " + roundDisplay + " of " + total;
    renderTrainingProgress();
  }

  function renderTrainingRound() {
    const roundView = document.getElementById("trainingRoundView");
    const completeView = document.getElementById("trainingCompleteView");
    const total = trainingRounds.length;

    updateTrainingHud();

    if (trainingIndex >= total) {
      roundView.classList.add("hidden");
      completeView.classList.remove("hidden");
      const correctCount = trainingResults.filter(function (r) { return r && r.correct; }).length;
      const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;
      const badge = document.getElementById("trainFinalTierBadge");
      let tier = "Keep Practicing";
      let badgeCls = "verdict-badge badge-warn";
      let summary = "Review the PhishLens AI indicators below and replay to sharpen your threat detection instincts.";
      if (correctCount === total) {
        tier = "SOC Analyst Tier";
        badgeCls = "verdict-badge badge-safe";
        summary = "Perfect score. You caught every Sri Lankan and global phishing cue without a single false positive.";
      } else if (correctCount >= 3) {
        tier = "Threat Aware";
        badgeCls = "verdict-badge badge-safe";
        summary = "Solid awareness. Check any missed indicators below to spot subtle domain and sender tricks faster.";
      }
      badge.className = badgeCls;
      badge.textContent = tier;
      document.getElementById("trainFinalHeading").textContent = "Spot the Phish Complete";
      document.getElementById("trainFinalSummary").textContent = summary;
      document.getElementById("trainFinalScoreNum").textContent = correctCount + " / " + total;
      document.getElementById("trainFinalAccuracy").textContent = accuracy + "% Accuracy";

      const list = document.getElementById("trainSummaryList");
      list.innerHTML = "";
      trainingRounds.forEach(function (round, idx) {
        const res = trainingResults[idx];
        const row = document.createElement("div");
        row.className = "training-summary-item";

        const left = document.createElement("div");
        left.className = "training-summary-item-left";
        const num = document.createElement("span");
        num.className = "mono-text muted";
        num.textContent = "#" + (idx + 1);
        const ch = document.createElement("span");
        ch.className = channelTagClass(round.channel);
        ch.textContent = round.channel;
        const subj = document.createElement("strong");
        subj.textContent = round.subject;
        left.appendChild(num);
        left.appendChild(ch);
        left.appendChild(subj);

        const right = document.createElement("div");
        right.style.display = "flex";
        right.style.alignItems = "center";
        right.style.gap = "8px";
        const aiTag = document.createElement("span");
        aiTag.className = "mono-text muted";
        aiTag.textContent = "AI " + res.aiScore + "/100";
        const outcome = document.createElement("span");
        outcome.className = "verdict-badge " + (res.correct ? "badge-safe" : "badge-danger");
        outcome.style.marginBottom = "0";
        outcome.textContent = res.correct ? "Correct" : "Missed (" + (round.answer === "phishing" ? "Phishing" : "Safe") + ")";
        right.appendChild(aiTag);
        right.appendChild(outcome);

        row.appendChild(left);
        row.appendChild(right);
        list.appendChild(row);
      });
      return;
    }

    roundView.classList.remove("hidden");
    completeView.classList.add("hidden");
    trainingAnsweredCurrent = false;

    const round = trainingRounds[trainingIndex];
    const chTag = document.getElementById("trainChannelTag");
    chTag.textContent = round.channel;
    chTag.className = channelTagClass(round.channel);
    document.getElementById("trainSubject").textContent = round.subject;
    document.getElementById("trainSender").textContent = "From: " + round.sender;

    const authStrip = document.getElementById("trainAuthStrip");
    authStrip.innerHTML = "";
    if (round.channel === "Email" && round.auth) {
      authStrip.classList.remove("hidden");
      [
        { name: "SPF", status: round.auth.spf },
        { name: "DKIM", status: round.auth.dkim },
        { name: "DMARC", status: round.auth.dmarc }
      ].forEach(function (proto) {
        const pill = document.createElement("span");
        pill.className = authPillClass(proto.status);
        pill.textContent = proto.name + ": " + proto.status.toUpperCase();
        authStrip.appendChild(pill);
      });
    } else {
      authStrip.classList.add("hidden");
    }

    const bodyEl = document.getElementById("trainMessageBody");
    bodyEl.innerHTML = formatBodyWithUrlSpans(round.body);

    document.getElementById("trainPhishBtn").disabled = false;
    document.getElementById("trainSafeBtn").disabled = false;
    document.getElementById("trainingFeedbackBox").classList.add("hidden");
    document.getElementById("trainNextBtn").textContent =
      trainingIndex === total - 1 ? "View Final Score" : "Next Round";
  }

  function submitTrainingAnswer(choice) {
    if (trainingAnsweredCurrent || trainingIndex >= trainingRounds.length) {
      return;
    }
    trainingAnsweredCurrent = true;

    const round = trainingRounds[trainingIndex];
    const report = window.PhishLens.analyzer.analyzeMessage(round);
    const isCorrect = choice === round.answer;

    trainingResults[trainingIndex] = {
      choice: choice,
      correct: isCorrect,
      aiScore: report.score,
      verdict: report.verdict
    };

    document.getElementById("trainPhishBtn").disabled = true;
    document.getElementById("trainSafeBtn").disabled = true;
    document.getElementById("trainMessageBody").innerHTML = report.annotatedHtml;

    const fbBox = document.getElementById("trainingFeedbackBox");
    fbBox.classList.remove("hidden", "feedback-correct", "feedback-wrong");
    fbBox.classList.add(isCorrect ? "feedback-correct" : "feedback-wrong");

    const fbBadge = document.getElementById("trainFeedbackBadge");
    fbBadge.className = "verdict-badge " + (isCorrect ? "badge-safe" : "badge-danger");
    fbBadge.style.marginBottom = "0";
    fbBadge.textContent = isCorrect
      ? "Correct — " + (round.answer === "phishing" ? "Phishing Threat" : "Legitimate")
      : "Incorrect — Actually " + (round.answer === "phishing" ? "Phishing Threat" : "Legitimate");

    document.getElementById("trainAiScoreTag").textContent =
      "PhishLens AI: " + report.score + "/100 (" + report.verdict + ")";
    document.getElementById("trainFeedbackTip").textContent = round.tip;

    const indList = document.getElementById("trainFeedbackIndicators");
    indList.innerHTML = "";
    report.indicators.forEach(function (ind) {
      const li = document.createElement("li");
      const cat = document.createElement("span");
      cat.className = "indicator-cat";
      cat.textContent = ind.category + ":";
      li.appendChild(cat);
      li.appendChild(document.createTextNode(ind.detail));
      indList.appendChild(li);
    });

    updateTrainingHud();
  }

  function resetTraining() {
    trainingIndex = 0;
    trainingResults = [];
    trainingAnsweredCurrent = false;
    renderTrainingRound();
  }

  function bindEvents() {
    document.querySelectorAll(".nav-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.dataset.tab);
      });
    });

    document.querySelectorAll("[data-sample]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const s = window.PhishLens.SAMPLES[btn.dataset.sample];
        if (!s) {
          return;
        }
        document.getElementById("channelSelect").value = s.channel;
        document.getElementById("senderInput").value = s.sender;
        document.getElementById("subjectInput").value = s.subject;
        document.getElementById("messageInput").value = s.body;
        runMessageScan();
      });
    });

    document.querySelectorAll("[data-url]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.getElementById("urlInput").value = btn.dataset.url;
        runUrlScan();
      });
    });

    document.getElementById("scanMessageBtn").addEventListener("click", runMessageScan);
    document.getElementById("clearMessageBtn").addEventListener("click", function () {
      messageScanSeq += 1;
      currentMessageReport = null;
      document.getElementById("senderInput").value = "";
      document.getElementById("subjectInput").value = "";
      document.getElementById("messageInput").value = "";
      document.getElementById("messageScanLoader").classList.add("hidden");
      document.getElementById("messageResultContent").classList.add("hidden");
      document.getElementById("messageEmptyState").classList.remove("hidden");
      clearTacticCallout();
    });

    document.getElementById("toggleHighlightsBtn").addEventListener("click", function () {
      currentHighlightMode = "highlights";
      renderHighlightBox();
    });

    document.getElementById("toggleRedactedBtn").addEventListener("click", function () {
      currentHighlightMode = "redacted";
      renderHighlightBox();
    });

    document.getElementById("annotatedMessage").addEventListener("click", function (e) {
      const tokenEl = e.target.closest(".hl-token");
      if (!tokenEl) {
        return;
      }
      const idx = parseInt(tokenEl.dataset.hlIndex, 10);
      if (!isNaN(idx)) {
        showTacticCallout(idx, tokenEl);
      }
    });

    document.getElementById("annotatedMessage").addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") {
        return;
      }
      const tokenEl = e.target.closest(".hl-token");
      if (!tokenEl) {
        return;
      }
      e.preventDefault();
      const idx = parseInt(tokenEl.dataset.hlIndex, 10);
      if (!isNaN(idx)) {
        showTacticCallout(idx, tokenEl);
      }
    });

    document.getElementById("tacticCloseBtn").addEventListener("click", clearTacticCallout);

    document.getElementById("scanUrlBtn").addEventListener("click", runUrlScan);
    document.getElementById("urlInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        runUrlScan();
      }
    });

    document.getElementById("scanAllInboxBtn").addEventListener("click", function () {
      inboxItems.forEach(function (item) {
        scanInboxItem(item);
      });
      renderInbox();
      if (selectedInboxId) {
        selectInboxItem(selectedInboxId);
      }
    });

    document.getElementById("detailScanBtn").addEventListener("click", function () {
      const item = inboxItems.find(function (m) { return m.id === selectedInboxId; });
      if (!item) {
        return;
      }
      scanInboxItem(item);
      selectInboxItem(item.id);
    });

    document.getElementById("detailDeepScanBtn").addEventListener("click", function () {
      const item = inboxItems.find(function (m) { return m.id === selectedInboxId; });
      if (!item) {
        return;
      }
      sendInboxItemToDeepScanner(item);
    });

    document.getElementById("detailQuarantineBtn").addEventListener("click", function () {
      const item = inboxItems.find(function (m) { return m.id === selectedInboxId; });
      if (!item) {
        return;
      }
      item.status = "Quarantined";
      selectInboxItem(item.id);
    });

    document.getElementById("detailMarkSafeBtn").addEventListener("click", function () {
      const item = inboxItems.find(function (m) { return m.id === selectedInboxId; });
      if (!item) {
        return;
      }
      item.status = "Safe";
      selectInboxItem(item.id);
    });

    document.getElementById("printReportBtn").addEventListener("click", function () {
      document.getElementById("printReportTimestamp").textContent = "Generated: " + new Date().toLocaleString();
      window.print();
    });

    document.getElementById("exportLogBtn").addEventListener("click", function () {
      const blob = new Blob([JSON.stringify(scanHistory, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "phishlens-scan-report.json";
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("clearLogBtn").addEventListener("click", function () {
      scanHistory = [];
      saveHistory();
    });

    const archModal = document.getElementById("archModal");
    document.getElementById("openArchBtn").addEventListener("click", function () {
      archModal.classList.remove("hidden");
    });
    document.getElementById("closeArchBtn").addEventListener("click", function () {
      archModal.classList.add("hidden");
    });
    document.getElementById("doneArchBtn").addEventListener("click", function () {
      archModal.classList.add("hidden");
    });
    archModal.addEventListener("click", function (e) {
      if (e.target === archModal) {
        archModal.classList.add("hidden");
      }
    });

    const modal = document.getElementById("settingsModal");
    document.getElementById("openSettingsBtn").addEventListener("click", function () {
      document.getElementById("apiKeyInput").value = window.PhishLens.geminiClient.getApiKey();
      modal.classList.remove("hidden");
    });
    document.getElementById("closeSettingsBtn").addEventListener("click", function () {
      modal.classList.add("hidden");
    });
    modal.addEventListener("click", function (e) {
      if (e.target === modal) {
        modal.classList.add("hidden");
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        archModal.classList.add("hidden");
        modal.classList.add("hidden");
      }
    });
    document.getElementById("saveSettingsBtn").addEventListener("click", function () {
      window.PhishLens.geminiClient.setApiKey(document.getElementById("apiKeyInput").value);
      updateEngineStatus();
      modal.classList.add("hidden");
    });
    document.getElementById("clearApiKeyBtn").addEventListener("click", function () {
      window.PhishLens.geminiClient.setApiKey("");
      document.getElementById("apiKeyInput").value = "";
      updateEngineStatus();
      modal.classList.add("hidden");
    });

    document.getElementById("trainPhishBtn").addEventListener("click", function () {
      submitTrainingAnswer("phishing");
    });
    document.getElementById("trainSafeBtn").addEventListener("click", function () {
      submitTrainingAnswer("safe");
    });
    document.getElementById("trainNextBtn").addEventListener("click", function () {
      trainingIndex += 1;
      renderTrainingRound();
    });
    document.getElementById("trainRestartBtn").addEventListener("click", resetTraining);
    document.getElementById("trainResetTopBtn").addEventListener("click", resetTraining);
  }

  bindEvents();
  updateEngineStatus();
  renderInbox();
  renderHistory();
  renderStats();
  renderTrainingRound();
})();
