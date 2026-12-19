const nodemailer = require("nodemailer");
const Notification = require("../models/Notification");

let transporter = null;

const mailEnabled = () =>
  Boolean(process.env.MAIL_USER && process.env.MAIL_APP_PASSWORD);

const getTransporter = () => {
  if (!mailEnabled()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: process.env.MAIL_SERVICE || "gmail",
      auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_APP_PASSWORD },
    });
  }
  return transporter;
};

/**
 * Creates an in-app notification and (optionally) sends an email.
 * Failures in email never break the request.
 */
const notify = async ({ user, title, message, level = "info", claim, project, alertKey, email = false }) => {
  if (!user) return null;

  const userId = user._id || user;
  const doc = await Notification.create({
    user: userId,
    title,
    message,
    level,
    claim,
    project,
    alertKey,
  });

  if (email && user.email) {
    const t = getTransporter();
    if (t) {
      try {
        await t.sendMail({
          from: `"ClaimGuard SL" <${process.env.MAIL_USER}>`,
          to: user.email,
          subject: title,
          text: message || title,
        });
      } catch (err) {
        console.error("[notify] email failed:", err.message);
      }
    }
  }

  return doc;
};

module.exports = { notify, mailEnabled };
