window.PhishLens = window.PhishLens || {};

(function () {
  const STORAGE_KEY = "phishlens_gemini_key";

  function getApiKey() {
    return localStorage.getItem(STORAGE_KEY) || "";
  }

  function setApiKey(key) {
    if (key && key.trim()) {
      localStorage.setItem(STORAGE_KEY, key.trim());
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  async function requestSemanticReview(payload, localReport) {
    const apiKey = getApiKey();
    if (!apiKey) {
      return null;
    }

    const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" + encodeURIComponent(apiKey);
    const prompt = [
      "You are a concise cybersecurity analyst reviewing a message for phishing.",
      "Channel: " + payload.channel,
      "Sender: " + (payload.sender || "Unknown"),
      "Subject: " + (payload.subject || "None"),
      "Message: " + payload.body,
      "Local heuristic risk score: " + localReport.score + "/100.",
      "In 2 short sentences, explain the attacker's likely intent and whether the user should trust or block this message."
    ].join("\n");

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      });

      if (!response.ok) {
        return "Live Gemini API returned status " + response.status + ". Showing local AI heuristic assessment.";
      }

      const data = await response.json();
      const text = data &&
        data.candidates &&
        data.candidates[0] &&
        data.candidates[0].content &&
        data.candidates[0].content.parts &&
        data.candidates[0].content.parts[0] &&
        data.candidates[0].content.parts[0].text;

      return text ? text.trim() : null;
    } catch (err) {
      return "Unable to reach Gemini API from this network. Showing local AI heuristic assessment.";
    }
  }

  window.PhishLens.geminiClient = {
    getApiKey: getApiKey,
    setApiKey: setApiKey,
    requestSemanticReview: requestSemanticReview
  };
})();
