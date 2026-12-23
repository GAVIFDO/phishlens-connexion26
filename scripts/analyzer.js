window.PhishLens = window.PhishLens || {};

(function () {
  function extractUrls(text) {
    const regex = /(?:https?:\/\/|www\.)[^\s<>()]+/gi;
    const matches = text.match(regex) || [];
    return matches.map(function (u) {
      return u.replace(/[.,;!?)]+$/, "");
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function buildAnnotatedSegments(body, highlights) {
    const uniqueTokens = [];
    const seen = {};

    highlights.forEach(function (h) {
      const key = h.token.toLowerCase();
      if (!seen[key] && h.token.length >= 3) {
        seen[key] = true;
        uniqueTokens.push(h);
      }
    });

    const candidates = [];
    uniqueTokens.forEach(function (item) {
      const escapedToken = item.token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(escapedToken, "gi");
      let match;
      while ((match = re.exec(body)) !== null) {
        candidates.push({
          start: match.index,
          end: match.index + match[0].length,
          text: match[0],
          meta: item
        });
        if (re.lastIndex === match.index) {
          re.lastIndex += 1;
        }
      }
    });

    candidates.sort(function (a, b) {
      if (a.start !== b.start) {
        return a.start - b.start;
      }
      const sevRankA = a.meta.severity === "danger" ? 2 : 1;
      const sevRankB = b.meta.severity === "danger" ? 2 : 1;
      if (sevRankA !== sevRankB) {
        return sevRankB - sevRankA;
      }
      return (b.end - b.start) - (a.end - a.start);
    });

    const chosen = [];
    let cursor = 0;
    candidates.forEach(function (cand) {
      if (cand.start >= cursor) {
        chosen.push(cand);
        cursor = cand.end;
      }
    });

    const resolvedHighlights = [];
    let html = "";
    let lastIdx = 0;

    chosen.forEach(function (seg) {
      if (seg.start > lastIdx) {
        html += escapeHtml(body.slice(lastIdx, seg.start));
      }
      const hlIdx = resolvedHighlights.length;
      resolvedHighlights.push({
        token: seg.text,
        label: seg.meta.label,
        category: seg.meta.category,
        severity: seg.meta.severity,
        tactic: seg.meta.tactic
      });
      const cls = seg.meta.severity === "danger" ? "hl-token hl-danger" : "hl-token hl-warn";
      html += '<span role="button" tabindex="0" class="' + cls + '" data-hl-index="' + hlIdx + '" title="' + escapeHtml(seg.meta.label) + ' — Click to inspect tactic">' + escapeHtml(seg.text) + '</span>';
      lastIdx = seg.end;
    });

    if (lastIdx < body.length) {
      html += escapeHtml(body.slice(lastIdx));
    }

    return {
      html: html,
      resolvedHighlights: resolvedHighlights
    };
  }

  function buildRedactedHtml(body, suspiciousUrls) {
    const sensitiveRequestRegex = /\b(enter\s+your\s+otp|share\s+(the\s+)?otp|otp\s+eka\s+(ewanna|denna)|6-digit\s+code|card\s+number|card\s+details\s+ewanna|credit\s+card|debit\s+card|cvv|pin\s+number|bank\s+credentials|confirm\s+password|reset\s+your\s+password|update\s+kyc|re-verify\s+kyc|kyc\s+update\s+karanna|sign\s+in\s+to\s+avoid|log\s+in\s+below|pay\s+by\s+card)\b/i;
    let redactionCount = 0;

    function maskUrlsInText(text) {
      let current = text;
      const tokens = [];
      suspiciousUrls.forEach(function (u) {
        const idx = current.indexOf(u);
        if (idx !== -1) {
          const placeholder = "__PHISHLENS_URL_" + tokens.length + "__";
          tokens.push(u);
          current = current.split(u).join(placeholder);
          redactionCount += 1;
        }
      });
      return { text: current, tokens: tokens };
    }

    function restoreUrlMasks(escapedStr) {
      let out = escapedStr;
      for (let i = 0; i < 32; i += 1) {
        const key = "__PHISHLENS_URL_" + i + "__";
        if (out.includes(key)) {
          out = out.split(key).join('<span class="redact-pill redact-link">[REDACTED: SUSPICIOUS LINK]</span>');
        }
      }
      return out;
    }

    const lines = body.split(/\r?\n/);
    const renderedLines = lines.map(function (line) {
      if (!line.trim()) {
        return "";
      }

      const urlMasked = maskUrlsInText(line);
      const sentences = urlMasked.text.match(/[^.!?]+[.!?]*(\s+|$)/g) || [urlMasked.text];

      if (lines.length > 1 && sentences.length === 1 && sensitiveRequestRegex.test(line)) {
        redactionCount += 1;
        const hasUrlMask = /__PHISHLENS_URL_\d+__/.test(urlMasked.text);
        return hasUrlMask
          ? '<span class="redact-pill">[REDACTED: OTP / CARD REQUEST LINE]</span> <span class="redact-pill redact-link">[REDACTED: SUSPICIOUS LINK]</span>'
          : '<span class="redact-pill">[REDACTED: OTP / CARD REQUEST LINE]</span>';
      }

      return sentences.map(function (segment) {
        const hasUrlToken = /__PHISHLENS_URL_\d+__/.test(segment);
        const hasSensitive = sensitiveRequestRegex.test(segment);

        if (hasSensitive) {
          redactionCount += 1;
          const trailingSpace = (segment.match(/\s+$/) || [""])[0];
          if (hasUrlToken) {
            return '<span class="redact-pill">[REDACTED: OTP / CREDENTIAL REQUEST]</span> <span class="redact-pill redact-link">[REDACTED: SUSPICIOUS LINK]</span>' + escapeHtml(trailingSpace);
          }
          return '<span class="redact-pill">[REDACTED: OTP / CREDENTIAL REQUEST]</span>' + escapeHtml(trailingSpace);
        }

        return restoreUrlMasks(escapeHtml(segment));
      }).join("");
    });

    return {
      html: renderedLines.join("\n"),
      redactionCount: redactionCount
    };
  }

  function analyzeMessage(payload) {
    const rules = window.PhishLens.RULES;
    const channel = payload.channel || "Email";
    const sender = (payload.sender || "").trim();
    const subject = (payload.subject || "").trim();
    const body = (payload.body || "").trim();
    const combined = (subject + "\n" + body).toLowerCase();

    let urgencyScore = 0;
    let credentialScore = 0;
    let linkScore = 0;
    let impersonationScore = 0;
    let anomalyScore = 0;

    const indicators = [];
    const highlights = [];

    rules.urgencyPhrases.forEach(function (phrase) {
      if (combined.includes(phrase)) {
        urgencyScore += 28;
        highlights.push({
          token: phrase,
          label: "Urgency / Fear Trigger",
          category: "Urgency & Coercion",
          severity: "warn",
          tactic: rules.tacticExplanations.urgency
        });
      }
    });
    if (urgencyScore > 0) {
      indicators.push({
        category: "Social Engineering Urgency",
        detail: "Uses time pressure or account lockout threats to force rushed action.",
        severity: "warn"
      });
    }

    rules.credentialPhrases.forEach(function (phrase) {
      if (combined.includes(phrase)) {
        credentialScore += 34;
        highlights.push({
          token: phrase,
          label: "Credential / OTP Harvesting",
          category: "Credential Trap",
          severity: "danger",
          tactic: rules.tacticExplanations.credential
        });
      }
    });
    if (credentialScore > 0) {
      indicators.push({
        category: "Credential or OTP Harvesting",
        detail: "Requests sensitive authentication data such as OTP codes, passwords, KYC, or card numbers.",
        severity: "danger"
      });
    }

    rules.lurePhrases.forEach(function (phrase) {
      if (combined.includes(phrase)) {
        anomalyScore += 26;
        highlights.push({
          token: phrase,
          label: "Financial / Reward Lure",
          category: "Psychological Bait",
          severity: "warn",
          tactic: rules.tacticExplanations.lure
        });
      }
    });
    if (anomalyScore > 0) {
      indicators.push({
        category: "Reward or Fee Lure",
        detail: "Uses prize claims or small customs/delivery fees to entice clicks or card entry.",
        severity: "warn"
      });
    }

    const singlishMatches = [];
    (rules.singlishPhrases || []).forEach(function (entry) {
      if (combined.includes(entry.phrase)) {
        singlishMatches.push(entry);
        if (entry.axis === "urgency") {
          urgencyScore += entry.weight;
        } else if (entry.axis === "credential") {
          credentialScore += entry.weight;
        } else if (entry.axis === "impersonation") {
          impersonationScore += entry.weight;
        } else {
          anomalyScore += entry.weight;
        }
        highlights.push({
          token: entry.phrase,
          label: "Local Singlish Scam Cue",
          category: "Local Singlish Scam Cue",
          severity: entry.severity,
          tactic: entry.detail + " " + rules.tacticExplanations.singlish
        });
      }
    });
    if (singlishMatches.length > 0) {
      const matchedList = singlishMatches.map(function (m) { return "'" + m.phrase + "'"; }).join(", ");
      indicators.push({
        category: "Local Singlish Scam Cue",
        detail: "Detected Romanized Sinhala phishing phrase(s): " + matchedList + ".",
        severity: singlishMatches.some(function (m) { return m.severity === "danger"; }) ? "danger" : "warn"
      });
    }

    const urls = extractUrls(body);
    const suspiciousUrls = [];
    let worstUrl = null;
    urls.forEach(function (u) {
      const report = window.PhishLens.urlInspector.inspectUrl(u);
      if (report) {
        if (!worstUrl || report.score > worstUrl.score) {
          worstUrl = report;
        }
        if (report.score >= 28) {
          suspiciousUrls.push(u);
          const reasonList = report.findings.map(function (f) { return f.category; }).slice(0, 3).join(", ");
          highlights.push({
            token: u,
            label: "Suspicious Link (" + report.score + "/100)",
            category: "Malicious / Deceptive URL",
            severity: "danger",
            tactic: rules.tacticExplanations.link + " Detected URL risk flags: " + reasonList + "."
          });
        }
      }
    });

    if (worstUrl) {
      linkScore = worstUrl.score;
      if (worstUrl.score >= 28) {
        indicators.push({
          category: "Suspicious Embedded Link",
          detail: "Link '" + worstUrl.raw + "' scored " + worstUrl.score + "/100 (" + worstUrl.findings[0].category + ").",
          severity: worstUrl.score >= 60 ? "danger" : "warn"
        });
      }
    }

    const senderLower = sender.toLowerCase();
    rules.protectedBrands.forEach(function (brand) {
      const mentions = brand.tokens.some(function (t) {
        return combined.includes(t);
      });
      if (!mentions) {
        return;
      }

      const senderMatchesOfficial = brand.domains.some(function (d) {
        return senderLower.includes(d);
      });

      const linkIsForeign = worstUrl && !brand.domains.some(function (d) {
        return worstUrl.host === d || worstUrl.host.endsWith("." + d);
      });

      if ((sender && !senderMatchesOfficial && sender.includes("@")) || linkIsForeign) {
        impersonationScore += 45;
        indicators.push({
          category: "Brand Impersonation (" + brand.name + ")",
          detail: "Message references " + brand.name + " but sender or destination link does not match official domains (" + brand.domains.join(", ") + ").",
          severity: "danger"
        });
      } else if (sender && channel === "WhatsApp / Chat" && /^\+?\d[\d\s-]+$/.test(sender)) {
        impersonationScore += 32;
        indicators.push({
          category: "Unverified Personal Number",
          detail: "Claims to represent " + brand.name + " from a personal mobile number (" + sender + ").",
          severity: "warn"
        });
      }
    });

    if (/[A-Z]{6,}/.test(subject + " " + body) || (body.match(/!/g) || []).length >= 3) {
      anomalyScore += 18;
    }

    const greetingMatch = body.match(/\bdear (user|customer|member)\b/i);
    if (greetingMatch) {
      anomalyScore += 16;
      highlights.push({
        token: greetingMatch[0],
        label: "Generic Phishing Greeting",
        category: "Mass Template Anomaly",
        severity: "warn",
        tactic: rules.tacticExplanations.greeting
      });
      indicators.push({
        category: "Generic Greeting",
        detail: "Uses an impersonal greeting ('Dear User/Customer') typical of mass phishing blasts.",
        severity: "warn"
      });
    }

    urgencyScore = Math.min(100, urgencyScore);
    credentialScore = Math.min(100, credentialScore);
    linkScore = Math.min(100, linkScore);
    impersonationScore = Math.min(100, impersonationScore);
    anomalyScore = Math.min(100, anomalyScore);

    const weightedScore = Math.round(
      urgencyScore * 0.18 +
      credentialScore * 0.25 +
      linkScore * 0.27 +
      impersonationScore * 0.20 +
      anomalyScore * 0.10
    );

    const boostedScore = Math.min(
      100,
      Math.max(
        weightedScore,
        linkScore >= 75 && credentialScore >= 30 ? 88 : weightedScore,
        impersonationScore >= 45 && linkScore >= 50 ? 84 : weightedScore,
        singlishMatches.length >= 2 && credentialScore >= 30 ? 74 : weightedScore,
        singlishMatches.length === 1 && credentialScore >= 34 ? 42 : weightedScore,
        impersonationScore >= 35 && credentialScore >= 35 ? 72 : weightedScore
      )
    );

    let verdict = "Safe";
    let headline = "Low phishing risk detected";
    let summary = "No strong social engineering or malicious link patterns were found in this " + channel.toLowerCase() + ".";

    if (boostedScore >= 60) {
      verdict = "High Risk Phishing";
      headline = "Likely phishing attack detected";
      summary = "Multiple high-confidence indicators point to a credential harvesting or impersonation attempt.";
    } else if (boostedScore >= 28) {
      verdict = "Suspicious";
      headline = "Proceed with caution";
      summary = "This message contains warning signs commonly seen in social engineering scams. Verify before acting.";
    }

    if (indicators.length === 0) {
      indicators.push({
        category: "No Malicious Patterns",
        detail: "No urgent threats, OTP requests, or lookalike URLs were detected.",
        severity: "safe"
      });
    }

    const defenses = [];
    if (credentialScore > 0) {
      defenses.push("Never enter your OTP, PIN, password, or CVV via a link received over SMS, email, or chat.");
    }
    if (linkScore >= 28) {
      defenses.push("Do not click the embedded URL. Open a new browser tab and type the official website address manually.");
    }
    if (impersonationScore > 0) {
      defenses.push("Contact the organization directly using the official hotline printed on your card or official portal.");
    }
    if (boostedScore < 28) {
      defenses.push("Still verify unexpected attachments or requests through a trusted secondary channel if anything feels unusual.");
    } else {
      defenses.push("Quarantine or delete the message and report the sender to your institution or Sri Lanka CERT.");
    }

    if (boostedScore >= 28) {
      urls.forEach(function (u) {
        if (!suspiciousUrls.includes(u)) {
          suspiciousUrls.push(u);
        }
      });
    }

    const annotated = buildAnnotatedSegments(body, highlights);
    const redacted = buildRedactedHtml(body, suspiciousUrls);

    return {
      score: boostedScore,
      verdict: verdict,
      headline: headline,
      summary: summary,
      channel: channel,
      signals: [
        { name: "Link & Domain Risk", shortName: "Link Risk", score: linkScore },
        { name: "Credential / OTP Harvesting", shortName: "Credential Harvesting", score: credentialScore },
        { name: "Brand Impersonation", shortName: "Brand Impersonation", score: impersonationScore },
        { name: "Urgency & Pressure", shortName: "Urgency", score: urgencyScore },
        { name: "Lure & Structural Anomalies", shortName: "Structural Anomalies", score: anomalyScore }
      ],
      indicators: indicators,
      defenses: defenses,
      annotatedHtml: annotated.html,
      highlights: annotated.resolvedHighlights,
      redactedHtml: redacted.html,
      redactionCount: redacted.redactionCount
    };
  }

  window.PhishLens.analyzer = {
    analyzeMessage: analyzeMessage,
    extractUrls: extractUrls,
    escapeHtml: escapeHtml
  };
})();
