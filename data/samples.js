window.PhishLens = window.PhishLens || {};

window.PhishLens.SAMPLES = {
  bankSms: {
    channel: "SMS",
    sender: "COMBANK-ALERT",
    subject: "KYC Verification Required",
    body: "URGENT: Your Commercial Bank account will be blocked within 2 hours due to incomplete KYC. Update KYC immediately at http://combank-lk-kyc-update.xyz/login/verify-otp and enter your OTP to keep your account active."
  },
  postWhatsapp: {
    channel: "WhatsApp / Chat",
    sender: "+94 71 849 2210",
    subject: "Sri Lanka Post Delivery Hold",
    body: "Sri Lanka Post Notice: Your unclaimed parcel LK892341 is held at Colombo hub. Pay a small Rs. 350 customs fee within 24 hours to avoid return. Click the link below to pay by card number and CVV: https://slpost-redelivery.click/customs-pay"
  },
  m365Email: {
    channel: "Email",
    sender: "it-helpdesk@micros0ft-verify.top",
    subject: "Final Warning: Password Expires Today",
    body: "Dear User, your Microsoft 365 password will expire today. Failure to verify your account will result in suspended permanently access to your school email. Sign in to avoid lockout: https://micros0ft-verify.top/signin/reset"
  },
  safeSchool: {
    channel: "Email",
    sender: "coordinator@anandacollege.edu.lk",
    subject: "Term Test Timetable Published",
    body: "Dear Students, the updated term test timetable for Grades 12 and 13 has been posted on the main school notice board. Please bring your student ID card to the examination hall 15 minutes before the session begins."
  },
  singlishWhatsapp: {
    channel: "WhatsApp / Chat",
    sender: "+94 77 482 1903",
    subject: "Commercial Bank Account Alert",
    body: "Hello, mama Commercial Bank eken katha karanne. Oyaage account eka block wenna yanawa. Ikmanata kyc update karanna me link eka click karanna http://combank-lk-verify.xyz/otp saha verify karanna otp eka ewanna."
  }
};

window.PhishLens.INBOX_ITEMS = [
  {
    id: "msg-1",
    channel: "SMS",
    sender: "SAMPATH-SEC",
    subject: "Vishwa Online Banking Alert",
    time: "09:14 PM",
    platformMeta: "Alphanumeric Sender ID · External SMS Gateway",
    body: "Final Warning: Unauthorized login detected on your Sampath Vishwa account. Confirm your identity within 2 hours or your account will be blocked. Verify now: http://sampath-vishwa-check.xyz/otp",
    status: "Unscanned",
    analysis: null
  },
  {
    id: "msg-2",
    channel: "Email",
    sender: "security-notice@paypa1-support.top",
    recipient: "student.user@anandacollege.edu.lk",
    returnPath: "bounce-9482@relay-mailer.top",
    subject: "Immediate Action Required: Unusual Activity",
    time: "09:05 PM",
    auth: { spf: "Fail", dkim: "None", dmarc: "Fail" },
    body: "We noticed an unusual transaction on your PayPal account. Log in below to verify your account and confirm password details immediately: https://paypa1-support.top/login/secure",
    status: "Unscanned",
    analysis: null
  },
  {
    id: "msg-3",
    channel: "WhatsApp / Chat",
    sender: "+94 76 312 9084",
    subject: "Daraz 12.12 Lucky Draw Winner",
    time: "08:52 PM",
    platformMeta: "WhatsApp External Contact · Not in Contacts",
    body: "Congratulations! You have won an iPhone 16 in the Daraz customer lucky draw. Claim your prize within 24 hours by paying a Rs. 500 processing fee at https://bit.ly/daraz-prize-claim-lk",
    status: "Unscanned",
    analysis: null
  },
  {
    id: "msg-4",
    channel: "Email",
    sender: "events@connexion26.lk",
    recipient: "team.anandians@anandacollege.edu.lk",
    returnPath: "events@connexion26.lk",
    subject: "Stage 01 Submission Portal Reminder",
    time: "08:40 PM",
    auth: { spf: "Pass", dkim: "Pass", dmarc: "Pass" },
    body: "Hello Participating Teams, please remember to verify that your GitHub repository is set to public before submitting your project ZIP and documentation through the official portal before midnight.",
    status: "Unscanned",
    analysis: null
  },
  {
    id: "msg-5",
    channel: "SMS",
    sender: "SLPOST-INFO",
    subject: "Customs Clearance Pending",
    time: "08:15 PM",
    platformMeta: "Alphanumeric Sender ID · External SMS Gateway",
    body: "Sri Lanka Post: Your parcel could not be delivered due to unpaid delivery fee. Update your address and card number here: http://192.168.45.19/slpost/customs-pay.html",
    status: "Unscanned",
    analysis: null
  }
];
