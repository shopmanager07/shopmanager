const functions = require("firebase-functions");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");

admin.initializeApp();
const db = admin.firestore();

// Set your Gmail/SMTP credentials (use environment variables for security)
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "your-email@gmail.com",
    pass: "your-app-password" // Use App Password if 2FA is enabled
  }
});

exports.sendConfirmationEmail = functions.firestore
  .document("subscriptions/{subId}")
  .onCreate(async (snap, context) => {
    const data = snap.data();

    const mailOptions = {
      from: '"Shop Manager" <your-email@gmail.com>',
      to: data.email || "fallback@example.com", // Use provided or fallback
      subject: `✅ Subscription Confirmed: ${data.plan}`,
      text: `Thank you for subscribing to the ${data.plan} plan!\n\nAmount: ₹${data.amount}\nPayment ID: ${data.paymentId}`
    };

    try {
      await transporter.sendMail(mailOptions);
      console.log("Confirmation email sent to:", mailOptions.to);
    } catch (error) {
      console.error("Email sending failed:", error);
    }
  });
