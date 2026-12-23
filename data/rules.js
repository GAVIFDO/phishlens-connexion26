window.PhishLens = window.PhishLens || {};

window.PhishLens.RULES = {
  urgencyPhrases: [
    "urgent",
    "immediately",
    "within 2 hours",
    "within 24 hours",
    "account suspended",
    "account will be blocked",
    "final warning",
    "act now",
    "limited time",
    "expire today",
    "suspended permanently",
    "unauthorized login",
    "locked for your protection",
    "immediate action required",
    "failure to verify"
  ],
  credentialPhrases: [
    "verify your account",
    "confirm your identity",
    "enter your otp",
    "share the otp",
    "6-digit code",
    "update kyc",
    "re-verify kyc",
    "reset your password",
    "confirm password",
    "card number",
    "cvv",
    "pin number",
    "bank credentials",
    "log in below",
    "sign in to avoid"
  ],
  lurePhrases: [
    "congratulations",
    "you have won",
    "claim your prize",
    "customs fee",
    "delivery fee",
    "unclaimed parcel",
    "redelivery charge",
    "cash reward",
    "lucky draw",
    "click the link below",
    "processing fee"
  ],
  singlishPhrases: [
    { phrase: "account eka block", axis: "urgency", severity: "warn", weight: 32, detail: "Uses Romanized Sinhala account-block fear pressure to rush victim action." },
    { phrase: "otp eka ewanna", axis: "credential", severity: "danger", weight: 42, detail: "Directly asks the victim in Singlish to send their one-time password." },
    { phrase: "otp eka denna", axis: "credential", severity: "danger", weight: 42, detail: "Directly asks the victim in Singlish to hand over their OTP code." },
    { phrase: "kyc update karanna", axis: "credential", severity: "danger", weight: 36, detail: "Prompts an urgent KYC update via chat or unverified link in Singlish." },
    { phrase: "parcel eka hold", axis: "anomaly", severity: "warn", weight: 30, detail: "Uses a held-parcel pretext common in Sri Lankan Singlish delivery scams." },
    { phrase: "link eka click karanna", axis: "anomaly", severity: "warn", weight: 30, detail: "Pushes the recipient in Singlish to tap an external phishing link immediately." },
    { phrase: "card details ewanna", axis: "credential", severity: "danger", weight: 42, detail: "Directly requests payment card details in Romanized Sinhala." },
    { phrase: "prize ekak dinna", axis: "anomaly", severity: "warn", weight: 30, detail: "Uses a fake prize-winning lure in Singlish to entice clicks or payments." },
    { phrase: "bank eken katha", axis: "impersonation", severity: "danger", weight: 38, detail: "Claims to be contacting from the victim's bank via an unverified channel." }
  ],
  protectedBrands: [
    { name: "Commercial Bank", tokens: ["commercial bank", "combank", "com bank"], domains: ["combank.lk", "commercialbank.lk"] },
    { name: "Sampath Bank", tokens: ["sampath bank", "sampath", "vishwa"], domains: ["sampath.lk"] },
    { name: "Bank of Ceylon", tokens: ["bank of ceylon", "boc"], domains: ["boc.lk"] },
    { name: "Hatton National Bank", tokens: ["hnb", "hatton national"], domains: ["hnb.net"] },
    { name: "Dialog Axiata", tokens: ["dialog", "my dialog"], domains: ["dialog.lk"] },
    { name: "Sri Lanka Post", tokens: ["sri lanka post", "slpost", "sl post"], domains: ["slpost.gov.lk"] },
    { name: "Microsoft", tokens: ["microsoft", "office 365", "microsoft 365", "outlook"], domains: ["microsoft.com", "live.com", "outlook.com"] },
    { name: "PayPal", tokens: ["paypal"], domains: ["paypal.com"] },
    { name: "Google", tokens: ["google", "gmail"], domains: ["google.com", "gmail.com"] },
    { name: "Daraz", tokens: ["daraz"], domains: ["daraz.lk"] }
  ],
  suspiciousTlds: [
    "xyz", "top", "click", "tk", "gq", "ml", "cf", "pw", "buzz", "work", "support", "live", "info", "online"
  ],
  urlShorteners: [
    "bit.ly", "tinyurl.com", "t.co", "rb.gy", "is.gd", "cutt.ly", "shorturl.at", "ow.ly"
  ],
  riskyPathKeywords: [
    "login", "signin", "verify", "kyc", "otp", "update", "secure", "account", "banking", "customs", "claim", "password"
  ],
  tacticExplanations: {
    urgency: "Attackers inject artificial deadlines and threat of account lockout to trigger panic and tunnel vision, pushing victims to act before verifying the sender.",
    credential: "Requests for OTP codes, passwords, CVV, or KYC updates aim to bypass multi-factor security and capture high-value authentication secrets directly.",
    lure: "Prize claims and small unexpected parcel or processing fees exploit curiosity and loss aversion to funnel victims into fraudulent payment forms.",
    link: "Embedded links route victims away from official portals to attacker-controlled lookalike domains, URL shorteners, or raw IP credential harvesters.",
    greeting: "Impersonal generic greetings are a hallmark of mass-dispatched phishing kits that lack verified customer profile metadata.",
    singlish: "Local scammers in Sri Lanka often write in Romanized Sinhala (Singlish) to bypass English-only spam filters and build false familiarity."
  }
};
