window.PhishLens = window.PhishLens || {};

(function () {
  function levenshtein(a, b) {
    const matrix = [];
    for (let i = 0; i <= b.length; i += 1) {
      matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j += 1) {
      matrix[0][j] = j;
    }
    for (let i = 1; i <= b.length; i += 1) {
      for (let j = 1; j <= a.length; j += 1) {
        const cost = a[j - 1] === b[i - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost
        );
      }
    }
    return matrix[b.length][a.length];
  }

  function normalizeLookalikes(text) {
    return text
      .toLowerCase()
      .replace(/0/g, "o")
      .replace(/1/g, "l")
      .replace(/3/g, "e")
      .replace(/5/g, "s")
      .replace(/@/g, "a");
  }

  function isLookalikeCharPair(a, b) {
    if (a === b) {
      return false;
    }
    if ((a === "1" && (b === "l" || b === "i")) || (b === "1" && (a === "l" || a === "i"))) {
      return true;
    }
    return normalizeLookalikes(a) === normalizeLookalikes(b);
  }

  function splitDomainParts(domainStr, isOfficial) {
    const parts = domainStr.split(".");
    if (parts.length < 2) {
      return { body: domainStr, tld: "" };
    }
    if (isOfficial && parts.length >= 3 && (parts[parts.length - 2] === "gov" || parts[parts.length - 2] === "edu" || parts[parts.length - 2] === "ac" || parts[parts.length - 2] === "co")) {
      return {
        body: parts.slice(0, -2).join("."),
        tld: parts.slice(-2).join(".")
      };
    }
    return {
      body: parts.slice(0, -1).join("."),
      tld: parts[parts.length - 1]
    };
  }

  function alignDomainBodies(suspBody, offBody) {
    const normSusp = normalizeLookalikes(suspBody);
    const exactMatchIdx = normSusp.indexOf(offBody);
    if (exactMatchIdx !== -1) {
      const suspTokens = [];
      const offTokens = [];
      const substitutions = [];
      const extraParts = [];

      if (exactMatchIdx > 0) {
        const prefix = suspBody.slice(0, exactMatchIdx);
        extraParts.push(prefix);
        for (let p = 0; p < prefix.length; p += 1) {
          suspTokens.push({ ch: prefix[p], type: "mismatch" });
        }
      }

      for (let k = 0; k < offBody.length; k += 1) {
        const sc = suspBody[exactMatchIdx + k];
        const oc = offBody[k];
        if (sc === oc) {
          suspTokens.push({ ch: sc, type: "match" });
          offTokens.push({ ch: oc, type: "match" });
        } else {
          suspTokens.push({ ch: sc, type: "mismatch" });
          offTokens.push({ ch: oc, type: "target" });
          substitutions.push({ from: oc, to: sc });
        }
      }

      const suffixStart = exactMatchIdx + offBody.length;
      if (suffixStart < suspBody.length) {
        const suffix = suspBody.slice(suffixStart);
        extraParts.push(suffix);
        for (let s = 0; s < suffix.length; s += 1) {
          suspTokens.push({ ch: suffix[s], type: "mismatch" });
        }
      }

      return {
        suspTokens: suspTokens,
        offTokens: offTokens,
        substitutions: substitutions,
        extraText: extraParts.join(" ")
      };
    }

    const m = suspBody.length;
    const n = offBody.length;
    const dp = [];
    for (let i = 0; i <= m; i += 1) {
      dp[i] = [];
      for (let j = 0; j <= n; j += 1) {
        dp[i][j] = 0;
      }
    }
    for (let i = 1; i <= m; i += 1) {
      dp[i][0] = i;
    }
    for (let j = 1; j <= n; j += 1) {
      dp[0][j] = j;
    }

    for (let i = 1; i <= m; i += 1) {
      for (let j = 1; j <= n; j += 1) {
        const sc = suspBody[i - 1];
        const oc = offBody[j - 1];
        let subCost = 1.6;
        if (sc === oc) {
          subCost = 0;
        } else if (sc === "." || oc === ".") {
          subCost = 3.5;
        } else if (isLookalikeCharPair(sc, oc)) {
          subCost = 1.1;
        }
        const matchSub = dp[i - 1][j - 1] + subCost;
        const delSusp = dp[i - 1][j] + 1;
        const insOff = dp[i][j - 1] + 1;
        dp[i][j] = Math.min(matchSub, delSusp, insOff);
      }
    }

    const suspTokens = [];
    const offTokens = [];
    const substitutions = [];
    const insertedChars = [];

    let i = m;
    let j = n;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0) {
        const sc = suspBody[i - 1];
        const oc = offBody[j - 1];
        let subCost = 1.6;
        if (sc === oc) {
          subCost = 0;
        } else if (sc === "." || oc === ".") {
          subCost = 3.5;
        } else if (isLookalikeCharPair(sc, oc)) {
          subCost = 1.1;
        }
        if (Math.abs(dp[i][j] - (dp[i - 1][j - 1] + subCost)) < 0.001) {
          if (sc === oc) {
            suspTokens.unshift({ ch: sc, type: "match" });
            offTokens.unshift({ ch: oc, type: "match" });
          } else {
            suspTokens.unshift({ ch: sc, type: "mismatch" });
            offTokens.unshift({ ch: oc, type: "target" });
            substitutions.unshift({ from: oc, to: sc });
          }
          i -= 1;
          j -= 1;
          continue;
        }
      }
      if (i > 0 && Math.abs(dp[i][j] - (dp[i - 1][j] + 1)) < 0.001) {
        suspTokens.unshift({ ch: suspBody[i - 1], type: "mismatch" });
        insertedChars.unshift(suspBody[i - 1]);
        i -= 1;
      } else {
        offTokens.unshift({ ch: offBody[j - 1], type: "target" });
        j -= 1;
      }
    }

    return {
      suspTokens: suspTokens,
      offTokens: offTokens,
      substitutions: substitutions,
      extraText: insertedChars.join("")
    };
  }

  function mergeTokenSpans(tokens) {
    const spans = [];
    tokens.forEach(function (t) {
      if (spans.length > 0 && spans[spans.length - 1].type === t.type) {
        spans[spans.length - 1].text += t.ch;
      } else {
        spans.push({ text: t.ch, type: t.type });
      }
    });
    return spans;
  }

  function selectBestOfficialDomain(host, rootDomain, brand) {
    const normalizedHost = normalizeLookalikes(host);
    const targetBase = normalizeLookalikes(rootDomain.split(".")[0]);
    let bestDomain = brand.domains[0];
    let bestScore = 999;

    brand.domains.forEach(function (d) {
      const offBase = d.split(".")[0];
      let score = levenshtein(targetBase, offBase);
      if (host.includes(offBase) || normalizedHost.includes(offBase)) {
        score -= 10;
      }
      if (score < bestScore) {
        bestScore = score;
        bestDomain = d;
      }
    });

    return bestDomain;
  }

  function buildBrandSpoofDiff(host, rootDomain, brand) {
    const officialDomain = selectBestOfficialDomain(host, rootDomain, brand);
    const suspParts = splitDomainParts(host, false);
    const offParts = splitDomainParts(officialDomain, true);
    const aligned = alignDomainBodies(suspParts.body, offParts.body);

    const suspAll = aligned.suspTokens.slice();
    const offAll = aligned.offTokens.slice();
    const notes = [];

    aligned.substitutions.forEach(function (sub) {
      notes.push("Character spoof: '" + sub.to + "' mimics '" + sub.from + "'");
    });

    if (aligned.extraText) {
      const cleanExtra = aligned.extraText.replace(/^[-.]+|[-.]+$/g, "");
      if (cleanExtra) {
        notes.push("Added decoy segment: '" + aligned.extraText + "'");
      }
    }

    if (suspParts.tld || offParts.tld) {
      suspAll.push({ ch: ".", type: "match" });
      offAll.push({ ch: ".", type: "match" });

      const tldMatches = suspParts.tld === offParts.tld;
      for (let i = 0; i < suspParts.tld.length; i += 1) {
        suspAll.push({ ch: suspParts.tld[i], type: tldMatches ? "match" : "mismatch" });
      }
      for (let j = 0; j < offParts.tld.length; j += 1) {
        offAll.push({ ch: offParts.tld[j], type: tldMatches ? "match" : "target" });
      }

      if (!tldMatches) {
        notes.push("TLD mismatch: '." + suspParts.tld + "' vs '." + offParts.tld + "'");
      }
    }

    return {
      brandName: brand.name,
      suspiciousHost: host,
      officialDomain: officialDomain,
      suspiciousSpans: mergeTokenSpans(suspAll),
      officialSpans: mergeTokenSpans(offAll),
      notes: notes.slice(0, 4)
    };
  }

  function inspectUrl(rawInput) {
    const rules = window.PhishLens.RULES;
    const trimmed = (rawInput || "").trim();
    if (!trimmed) {
      return null;
    }

    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : "http://" + trimmed;
    let parsed;
    try {
      parsed = new URL(withProtocol);
    } catch (err) {
      return {
        raw: trimmed,
        valid: false,
        score: 75,
        verdict: "Suspicious",
        findings: [{ category: "Malformed URL", detail: "The link structure is invalid or obfuscated.", severity: "warn" }],
        anatomy: [],
        brandSpoof: null,
        safetyChecks: [
          { label: "HTTPS Encryption", status: "danger", detail: "Malformed URL" },
          { label: "Domain Format", status: "danger", detail: "Invalid Host" },
          { label: "TLD Reputation", status: "warn", detail: "Unparsed" },
          { label: "Redirect / Shortener", status: "warn", detail: "Unparsed" },
          { label: "Brand Match", status: "warn", detail: "Unverified" }
        ]
      };
    }

    const protocol = parsed.protocol.replace(":", "").toLowerCase();
    const host = parsed.hostname.toLowerCase();
    const pathAndQuery = (parsed.pathname + parsed.search).toLowerCase();
    const hostParts = host.split(".");
    const tld = hostParts.length > 1 ? hostParts[hostParts.length - 1] : "";
    const rootDomain = hostParts.length >= 2 ? hostParts.slice(-2).join(".") : host;
    const subdomain = hostParts.length > 2 ? hostParts.slice(0, -2).join(".") : "None";

    let score = 0;
    const findings = [];

    const isIpAddress = /^(\d{1,3}\.){3}\d{1,3}$/.test(host);
    if (isIpAddress) {
      score += 40;
      findings.push({
        category: "Raw IP Host",
        detail: "Uses a numeric IP address (" + host + ") instead of a registered domain name.",
        severity: "danger"
      });
    }

    if (protocol !== "https") {
      score += 18;
      findings.push({
        category: "Unencrypted Protocol",
        detail: "Uses HTTP instead of HTTPS, leaving submitted credentials exposed.",
        severity: "warn"
      });
    }

    const hasEmbeddedAt = trimmed.includes("@");
    if (hasEmbeddedAt) {
      score += 32;
      findings.push({
        category: "Embedded @ Redirect",
        detail: "Contains an '@' symbol used to mask the true destination host.",
        severity: "danger"
      });
    }

    const hasSuspiciousTld = rules.suspiciousTlds.includes(tld);
    if (hasSuspiciousTld) {
      score += 24;
      findings.push({
        category: "High-Risk TLD",
        detail: "The '." + tld + "' top-level domain is heavily abused in disposable phishing campaigns.",
        severity: "danger"
      });
    }

    const isShortener = rules.urlShorteners.includes(rootDomain);
    if (isShortener) {
      score += 22;
      findings.push({
        category: "Shortened Link",
        detail: "Uses URL shortener (" + rootDomain + ") which conceals the final landing page.",
        severity: "warn"
      });
    }

    const hasDeepSubdomains = hostParts.length >= 4 && !isIpAddress;
    if (hasDeepSubdomains) {
      score += 14;
      findings.push({
        category: "Excessive Subdomains",
        detail: "Deep subdomain chain (" + subdomain + ") is commonly used to mimic trusted portals.",
        severity: "warn"
      });
    }

    const hasManyHyphens = (host.match(/-/g) || []).length >= 2;
    if (hasManyHyphens) {
      score += 14;
      findings.push({
        category: "Hyphenated Domain",
        detail: "Multiple hyphens in host '" + host + "' suggest a synthetic lookalike domain.",
        severity: "warn"
      });
    }

    let brandSpoof = null;
    let verifiedBrand = null;
    const normalizedHost = normalizeLookalikes(host);

    if (!isIpAddress) {
      for (let i = 0; i < rules.protectedBrands.length; i += 1) {
        const brand = rules.protectedBrands[i];
        const isOfficial = brand.domains.some(function (d) {
          return host === d || host.endsWith("." + d);
        });
        if (isOfficial) {
          verifiedBrand = brand;
          continue;
        }

        const mentionsBrand = brand.tokens.some(function (t) {
          const cleanTok = t.replace(/\s+/g, "");
          if (cleanTok.length >= 4) {
            return host.includes(cleanTok) || normalizedHost.includes(cleanTok);
          }
          const boundRe = new RegExp("(^|[.-])" + cleanTok + "([.-]|$)");
          return boundRe.test(host) || boundRe.test(normalizedHost);
        });

        const hostLabels = host.split(/[.-]/).filter(function (lbl) {
          return lbl.length >= 4;
        });

        const closeTyposquat = brand.domains.some(function (d) {
          const officialBase = d.split(".")[0];
          const targetBase = rootDomain.split(".")[0];
          if (officialBase.length < 5) {
            return false;
          }
          const rootDist = levenshtein(normalizeLookalikes(targetBase), officialBase);
          if (rootDist > 0 && rootDist <= 2) {
            return true;
          }
          return hostLabels.some(function (lbl) {
            const lblDist = levenshtein(normalizeLookalikes(lbl), officialBase);
            return lblDist >= 0 && lblDist <= 1;
          });
        });

        if (mentionsBrand || closeTyposquat) {
          score += 36;
          brandSpoof = buildBrandSpoofDiff(host, rootDomain, brand);
          findings.push({
            category: "Brand Impersonation / Typosquatting",
            detail: "Host '" + host + "' mimics " + brand.name + " without belonging to its official domain (" + brand.domains.join(", ") + ").",
            severity: "danger"
          });
          break;
        }
      }
    }

    const matchedKeywords = rules.riskyPathKeywords.filter(function (kw) {
      return pathAndQuery.includes(kw);
    });
    if (matchedKeywords.length > 0 && score >= 15) {
      score += Math.min(20, matchedKeywords.length * 7);
      findings.push({
        category: "Sensitive Action Path",
        detail: "Path targets credential or payment flow: " + matchedKeywords.join(", ") + ".",
        severity: "warn"
      });
    }

    score = Math.min(100, score);
    let verdict = "Safe";
    if (score >= 60) {
      verdict = "High Risk Phishing";
    } else if (score >= 28) {
      verdict = "Suspicious";
    }

    if (findings.length === 0) {
      findings.push({
        category: "Clean Structure",
        detail: "Uses HTTPS and shows no lookalike brand spoofing or high-risk domain traits.",
        severity: "safe"
      });
    }

    const anatomy = [
      { label: "Protocol", value: protocol.toUpperCase(), risk: protocol === "https" ? "safe" : "warn" },
      { label: "Subdomain", value: subdomain, risk: hostParts.length >= 4 ? "warn" : "safe" },
      { label: "Root Domain", value: isIpAddress ? host + " (IP)" : rootDomain, risk: isIpAddress || score >= 60 ? "danger" : "safe" },
      { label: "TLD", value: tld ? "." + tld : "None", risk: hasSuspiciousTld ? "danger" : "safe" },
      { label: "Path & Query", value: pathAndQuery || "/", risk: matchedKeywords.length > 0 && score >= 28 ? "warn" : "safe" }
    ];

    let formatStatus = "safe";
    let formatDetail = "Standard Hostname";
    if (isIpAddress) {
      formatStatus = "danger";
      formatDetail = "Raw IP Address";
    } else if (hasDeepSubdomains || hasManyHyphens) {
      formatStatus = "warn";
      formatDetail = hasDeepSubdomains ? "Deep Subdomains" : "Multi-Hyphen Host";
    }

    const safetyChecks = [
      {
        label: "HTTPS Encryption",
        status: protocol === "https" ? "safe" : "warn",
        detail: protocol === "https" ? "Encrypted (TLS)" : "Unencrypted HTTP"
      },
      {
        label: "Domain Format",
        status: formatStatus,
        detail: formatDetail
      },
      {
        label: "TLD Reputation",
        status: isIpAddress ? "warn" : (hasSuspiciousTld ? "danger" : "safe"),
        detail: isIpAddress ? "No TLD (IP Host)" : (hasSuspiciousTld ? "High-Risk (." + tld + ")" : "Standard (." + tld + ")")
      },
      {
        label: "Redirect / Shortener",
        status: (hasEmbeddedAt || isShortener) ? "danger" : "safe",
        detail: hasEmbeddedAt ? "Embedded @ Redirect" : (isShortener ? "Shortener (" + rootDomain + ")" : "Direct Destination")
      },
      {
        label: "Brand Match",
        status: brandSpoof ? "danger" : "safe",
        detail: brandSpoof ? "Spoofs " + brandSpoof.brandName : (verifiedBrand ? "Official " + verifiedBrand.name : "No Spoof Found")
      }
    ];

    return {
      raw: trimmed,
      valid: true,
      host: host,
      score: score,
      verdict: verdict,
      findings: findings,
      anatomy: anatomy,
      brandSpoof: brandSpoof,
      safetyChecks: safetyChecks
    };
  }

  window.PhishLens.urlInspector = {
    inspectUrl: inspectUrl
  };
})();
