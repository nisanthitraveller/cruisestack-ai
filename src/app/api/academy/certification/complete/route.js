import { NextResponse } from "next/server";
import Stripe from "stripe";
import nodemailer from "nodemailer";
import { readFile } from "node:fs/promises";
import path from "node:path";
import pool from "@/lib/db_mysql";
import { getAppOrigin } from "@/lib/appUrl";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const emailDir = path.join(process.cwd(), "src", "emails", "academy");
const images = [
  ["cruise-academy-logo.png", "academy-logo@cruisestack"],
  ["aerticket-logo.png", "aerticket-logo@cruisestack"],
  ["cruisestack-footer-logo.png", "footer-logo@cruisestack"],
  ["academy-signature-logo.png", "academy-signature-logo@cruisestack"],
];

function escapeHtml(value) {
  return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#039;");
}

async function recipientHtml(learningUrl) {
  let html = await readFile(
    path.join(emailDir, "cruisestack-academy-confirmation-email.html"),
    "utf8",
  );
  const values = {
    "{{academy_logo_url}}": "cid:academy-logo@cruisestack",
    "{{aerticket_logo_url}}": "cid:aerticket-logo@cruisestack",
    "{{footer_logo_url}}": "cid:footer-logo@cruisestack",
    "{{academy_signature_logo_url}}": "cid:academy-signature-logo@cruisestack",
    "{{learning_url}}": learningUrl,
    "{{evaluation_url}}": learningUrl,
  };
  for (const [key, value] of Object.entries(values)) html = html.replaceAll(key, value);
  return html;
}

export async function POST(request) {
  let connection;
  let claimed = false;
  let sessionId = "";
  try {
    sessionId = String((await request.json())?.sessionId || "").trim();
    if (!sessionId.startsWith("cs_")) {
      return NextResponse.json({ message: "Invalid checkout session" }, { status: 400 });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== "paid" || session.mode !== "payment" ||
        session.amount_total !== 9900 || session.currency !== "usd" ||
        session.metadata?.purpose !== "academy_certification") {
      return NextResponse.json({ message: "Payment has not been completed" }, { status: 402 });
    }

    const email = String(session.metadata?.academy_email || "").toLowerCase();
    const moduleSlug = String(session.metadata?.module_slug || "");
    connection = await pool.getConnection();
    const [rows] = await connection.query(
      `SELECT name, email, mobile, company, country, role, certification_email_sent_at
       FROM academy_video_viewers
       WHERE email = ? AND certification_module_slug = ?
         AND certification_checkout_session_id = ? LIMIT 1`,
      [email, moduleSlug, sessionId],
    );
    const viewer = rows[0];
    if (!viewer) {
      return NextResponse.json({ message: "Enrolment record was not found" }, { status: 404 });
    }
    if (viewer.certification_email_sent_at) {
      return NextResponse.json({ status: "success" });
    }

    const [claim] = await connection.query(
      `UPDATE academy_video_viewers
       SET certification_payment_status = 'email_sending',
           certification_enrolled_at = COALESCE(certification_enrolled_at, NOW())
       WHERE email = ? AND certification_checkout_session_id = ?
         AND certification_email_sent_at IS NULL
         AND certification_payment_status IN ('pending', 'paid')`,
      [email, sessionId],
    );
    if (!claim.affectedRows) {
      return NextResponse.json(
        { message: "Your confirmation is already being processed" },
        { status: 409 },
      );
    }
    claimed = true;

    const learningUrl = `${getAppOrigin(request)}/academy/${encodeURIComponent(moduleSlug)}?certification=success#certification`;
    const transporter = nodemailer.createTransport({
      host: process.env.AWS_SES_HOST,
      port: Number(process.env.AWS_SES_PORT),
      secure: false,
      auth: { user: process.env.AWS_SES_USER, pass: process.env.AWS_SES_PASSWORD },
    });
    const attachments = images.map(([filename, cid]) => ({
      filename, cid, path: path.join(emailDir, filename),
    }));
    await transporter.sendMail({
      from: process.env.AWS_SES_FROM,
      to: email,
      subject: "Your cruisestack.ai Academy enrolment is confirmed",
      text: `Your certification enrolment is confirmed. Start your evaluation: ${learningUrl}`,
      html: await recipientHtml(learningUrl),
      attachments,
      bcc: ["nisanth.kumar@getmycruise.com", "hello@getmycruise.com"],
    });
    await transporter.sendMail({
      from: process.env.AWS_SES_FROM,
      to: "nisanth.kumar@getmycruise.com",
      replyTo: email,
      subject: "New paid CruiseStack Academy Certification Enrolment",
      html: `<div style="font-family:Arial,sans-serif;line-height:1.5">
        <h2>Paid certification enrolment</h2>
        <p><strong>Name:</strong> ${escapeHtml(viewer.name)}</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p><strong>Mobile:</strong> ${escapeHtml(viewer.mobile)}</p>
        <p><strong>Company:</strong> ${escapeHtml(viewer.company)}</p>
        <p><strong>Country:</strong> ${escapeHtml(viewer.country)}</p>
        <p><strong>Role:</strong> ${escapeHtml(viewer.role)}</p>
        <p><strong>Module:</strong> ${escapeHtml(moduleSlug)}</p>
        <p><strong>Stripe session:</strong> ${escapeHtml(sessionId)}</p>
      </div>`,
    });
    await connection.query(
      `UPDATE academy_video_viewers
       SET certification_payment_status = 'paid', certification_email_sent_at = NOW()
       WHERE email = ? AND certification_checkout_session_id = ?`,
      [email, sessionId],
    );
    return NextResponse.json({ status: "success" });
  } catch (error) {
    if (claimed && connection) {
      await connection.query(
        `UPDATE academy_video_viewers SET certification_payment_status = 'paid'
         WHERE certification_checkout_session_id = ? AND certification_email_sent_at IS NULL`,
        [sessionId],
      ).catch(() => {});
    }
    console.error("ACADEMY CERTIFICATION COMPLETION ERROR:", error);
    return NextResponse.json(
      { message: "Unable to confirm your enrolment. Please try again." },
      { status: 500 },
    );
  } finally {
    connection?.release();
  }
}
