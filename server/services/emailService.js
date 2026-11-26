/**
 * ZeroLens AI Studio — Automated Email Service
 * 
 * Sends automated transactional emails from: support@zerolens.in
 * 
 * Supported Providers:
 * 1. Resend (Set RESEND_API_KEY in .env) — Recommended (fastest, most reliable)
 * 2. SMTP (Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS in .env)
 * 3. Graceful fallback: Logs formatted email payload to console if credentials are not yet configured.
 */

import nodemailer from 'nodemailer';

const escapeEmailText = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const FROM_EMAIL = process.env.SUPPORT_EMAIL || 'ZeroLens AI <support@zerolens.in>';

// Hostinger SMTP Transporter (smtp.hostinger.com:465)
let smtpTransporter = null;

function getSmtpTransporter() {
  const host = process.env.SMTP_HOST || 'smtp.hostinger.com';
  const port = Number(process.env.SMTP_PORT) || 465;
  const user = process.env.SMTP_USER || 'support@zerolens.in';
  const pass = process.env.SMTP_PASS || process.env.HOSTINGER_EMAIL_PASS;

  if (!pass) return null;

  if (!smtpTransporter) {
    smtpTransporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465, // true for 465 SSL, false for 587 TLS
      auth: {
        user,
        pass
      },
      tls: {
        rejectUnauthorized: false
      }
    });
  }
  return smtpTransporter;
}

/**
 * Universal email dispatcher
 */
async function sendEmail({ to, subject, html, text }) {
  if (!to) {
    console.warn('[EMAIL_SERVICE] Cannot send email: recipient "to" is missing.');
    return { success: false, error: 'Recipient missing' };
  }

  // 1. Send via Hostinger SMTP if configured
  const transporter = getSmtpTransporter();
  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from: FROM_EMAIL,
        to,
        subject,
        html,
        text: text || subject
      });
      console.log(`[EMAIL_SERVICE:Hostinger_SMTP] ✅ Delivered email to ${to} (Subject: "${subject}") — ID: ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } catch (err) {
      console.error('[EMAIL_SERVICE:Hostinger_SMTP] SMTP Error:', err.message);
    }
  }

  // 2. Send via Resend API if API Key is configured
  const resendApiKey = process.env.RESEND_API_KEY;
  if (resendApiKey) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: FROM_EMAIL,
          to: [to],
          subject,
          html,
          text: text || subject
        })
      });

      const data = await response.json();
      if (!response.ok) {
        console.error('[EMAIL_SERVICE:Resend] Error response:', data);
        return { success: false, error: data };
      }

      console.log(`[EMAIL_SERVICE:Resend] ✅ Sent email to ${to} (Subject: "${subject}") — ID: ${data.id}`);
      return { success: true, id: data.id };
    } catch (err) {
      console.error('[EMAIL_SERVICE:Resend] Network/fetch error:', err.message);
      return { success: false, error: err.message };
    }
  }

  // 3. Fallback / Dev Mode
  console.log(`[EMAIL_SERVICE:Mock] ✉️ [From: ${FROM_EMAIL}] -> [To: ${to}]`);
  console.log(`[EMAIL_SERVICE:Mock] Subject: "${subject}"`);
  console.log(`[EMAIL_SERVICE:Mock] (Add SMTP_PASS to .env to deliver live emails via smtp.hostinger.com)`);
  return { success: true, mocked: true };
}

const APP_URL = (process.env.PUBLIC_APP_URL || 'https://zerolens.in').replace(/\/+$/, '');
const LOGO_URL = `${APP_URL}/zerolens-icon-192.png`;

function renderEmailHeader({ subtitle, badgeText, badgeColor = '#c8f135', badgeBg = '#1a2110', badgeBorder = '#364718' }) {
  return `
          <!-- Solid Studio Accent Bar -->
          <tr>
            <td style="height: 3px; background-color: #c8f135; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>

          <!-- Header with Real ZeroLens Logo -->
          <tr>
            <td style="padding: 28px 32px 22px 32px; border-bottom: 1px solid #1d212e; text-align: left;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td valign="middle">
                    <table cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td width="42" valign="middle" style="padding-right: 12px;">
                          <a href="${APP_URL}" style="text-decoration: none;">
                            <img src="${LOGO_URL}" width="40" height="40" alt="ZeroLens" style="display: block; width: 40px; height: 40px; border-radius: 10px; border: 1px solid #2b3142; background-color: #141722;" />
                          </a>
                        </td>
                        <td valign="middle">
                          <div style="font-size: 20px; font-weight: 900; letter-spacing: 2.5px; text-transform: uppercase; color: #ffffff; line-height: 1.1;">
                            ZERO<span style="color: #c8f135;">LENS</span>
                          </div>
                          <div style="margin-top: 3px; font-size: 10px; font-family: 'Courier New', Courier, monospace; color: #8c93a8; text-transform: uppercase; letter-spacing: 1.2px;">
                            ${subtitle}
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display: inline-block; padding: 5px 11px; background-color: ${badgeBg}; border: 1px solid ${badgeBorder}; border-radius: 999px; font-size: 10px; font-weight: 800; color: ${badgeColor}; font-family: 'Courier New', Courier, monospace; letter-spacing: 1px; white-space: nowrap;">
                      ${badgeText}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;
}

/**
 * 1. Welcome Email (Triggered upon new user signup / first login)
 */
export async function sendWelcomeEmail({ email, name, shortsBalance = 60 }) {
  const displayName = escapeEmailText(name ? String(name).split(' ')[0] : 'Creator');
  const safeBalance = Number(shortsBalance) || 0;
  const subject = `Welcome to ZeroLens Studio (${safeBalance} Free Shorts Ready)`;
  const text = `Welcome to ZeroLens Studio, ${displayName}! Your account is ready with ${safeBalance} Shorts credited. Launch the studio at ${APP_URL}`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>Welcome to ZeroLens Studio</title>
</head>
<body style="margin: 0; padding: 0; background-color: #07080c; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: #ffffff; -webkit-font-smoothing: antialiased;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #07080c; padding: 32px 14px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px; background-color: #0f121a; border: 1px solid #202534; border-radius: 20px; overflow: hidden;">
          ${renderEmailHeader({
            subtitle: 'AI Cinema & Reel Studio',
            badgeText: 'STUDIO READY',
          })}

          <!-- Hero Section -->
          <tr>
            <td style="padding: 32px 32px 24px 32px; text-align: left;">
              <h1 style="margin: 0 0 12px 0; font-size: 24px; font-weight: 800; color: #ffffff; line-height: 1.25; letter-spacing: -0.4px;">
                Welcome to ZeroLens, ${displayName}.
              </h1>
              <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.65; color: #a3aac0;">
                Your workspace is live. We've credited complimentary Shorts to your wallet so you can start directing, generating, and editing right away.
              </p>

              <!-- Shorts Balance Card -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #141923; border: 1px solid #324216; border-radius: 16px; margin-bottom: 26px;">
                <tr>
                  <td style="padding: 22px 20px; text-align: center;">
                    <div style="font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.8px; color: #c8f135; font-family: 'Courier New', Courier, monospace; margin-bottom: 8px;">
                      Welcome Shorts Balance
                    </div>
                    <div style="font-size: 36px; font-weight: 900; color: #ffffff; letter-spacing: -1px; line-height: 1.1;">
                      ${safeBalance.toLocaleString()} <span style="font-size: 17px; color: #c8f135; font-weight: 700;">Shorts</span>
                    </div>
                    <div style="font-size: 11.5px; color: #8c93a8; margin-top: 8px;">
                      Ready across Video, Image, Voice &amp; AI Reel Editor
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Capabilities List -->
              <div style="font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.5px; color: #7e859c; margin-bottom: 12px;">
                What you can create right now
              </div>

              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 28px;">
                <tr>
                  <td style="padding: 13px 14px; background-color: #141822; border: 1px solid #202636; border-radius: 12px;">
                    <table width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td width="34" valign="top">
                          <div style="width: 26px; height: 26px; line-height: 26px; text-align: center; border-radius: 8px; background-color: #1d2611; border: 1px solid #3c5019; color: #c8f135; font-family: 'Courier New', Courier, monospace; font-size: 11px; font-weight: 800;">01</div>
                        </td>
                        <td valign="top">
                          <div style="font-size: 13px; font-weight: 800; color: #ffffff;">Studio Generator</div>
                          <div style="font-size: 12px; color: #8e96ac; line-height: 1.45; margin-top: 2px;">Direct 1080p cinematic clips with MAGI-2, Seedance 2.5, Keyframes, and Multi-Ref.</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr><td height="8" style="font-size: 0; line-height: 0;">&nbsp;</td></tr>
                <tr>
                  <td style="padding: 13px 14px; background-color: #141822; border: 1px solid #202636; border-radius: 12px;">
                    <table width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td width="34" valign="top">
                          <div style="width: 26px; height: 26px; line-height: 26px; text-align: center; border-radius: 8px; background-color: #11222b; border: 1px solid #1d495c; color: #38bdf8; font-family: 'Courier New', Courier, monospace; font-size: 11px; font-weight: 800;">02</div>
                        </td>
                        <td valign="top">
                          <div style="font-size: 13px; font-weight: 800; color: #ffffff;">AI Reel Editor &amp; Teleprompter</div>
                          <div style="font-size: 12px; color: #8e96ac; line-height: 1.45; margin-top: 2px;">Shoot with a synced mobile teleprompter and auto-edit raw takes into finished reels.</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr><td height="8" style="font-size: 0; line-height: 0;">&nbsp;</td></tr>
                <tr>
                  <td style="padding: 13px 14px; background-color: #141822; border: 1px solid #202636; border-radius: 12px;">
                    <table width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td width="34" valign="top">
                          <div style="width: 26px; height: 26px; line-height: 26px; text-align: center; border-radius: 8px; background-color: #21182e; border: 1px solid #442f66; color: #c084fc; font-family: 'Courier New', Courier, monospace; font-size: 11px; font-weight: 800;">03</div>
                        </td>
                        <td valign="top">
                          <div style="font-size: 13px; font-weight: 800; color: #ffffff;">UGC, Voice &amp; Avatar Studio</div>
                          <div style="font-size: 12px; color: #8e96ac; line-height: 1.45; margin-top: 2px;">Produce product commercials, studio voiceovers, and consistent brand characters.</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Centered Bulletproof CTA Button -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 22px;">
                <tr>
                  <td align="center">
                    <table cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="center" bgcolor="#c8f135" style="border-radius: 12px; background-color: #c8f135;">
                          <a href="${APP_URL}" style="display: inline-block; padding: 14px 34px; font-size: 13px; font-weight: 900; color: #090b0e; text-decoration: none; text-transform: uppercase; letter-spacing: 1px;">
                            Launch ZeroLens Studio &rarr;
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <p style="margin: 0; font-size: 12px; color: #70778e; line-height: 1.6; text-align: center;">
                Questions or team seats? Reply to <a href="mailto:support@zerolens.in" style="color: #c8f135; text-decoration: none; font-weight: 700;">support@zerolens.in</a>.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; background-color: #0b0d14; border-top: 1px solid #1b1f2c; text-align: center; font-size: 11px; color: #5f667c; line-height: 1.6;">
              <span style="font-weight: 800; color: #8c93a8;">ZEROLENS AI STUDIO</span> &middot; Bangalore, India<br/>
              <a href="mailto:support@zerolens.in" style="color: #8c93a8; text-decoration: none;">support@zerolens.in</a> &middot; <a href="${APP_URL}" style="color: #8c93a8; text-decoration: none;">zerolens.in</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  return sendEmail({ to: email, subject, html, text });
}

export async function sendPaymentSuccessEmail({
  email,
  name,
  planName = 'Top-Up',
  amountPaid = 0,
  creditsAdded = 0,
  newBalance = 0,
  transactionId = 'N/A'
}) {
  const displayName = escapeEmailText(name ? String(name).split(' ')[0] : 'Creator');
  const safePlan = escapeEmailText(planName);
  const safeTxId = escapeEmailText(transactionId);
  const safeAdded = Number(creditsAdded) || 0;
  const safeBalance = Number(newBalance) || 0;
  const safeAmount = Number(amountPaid) || 0;
  const subject = `Payment Confirmed: ${safeAdded.toLocaleString()} Shorts Added to ZeroLens`;
  const text = `Thank you, ${displayName}! Payment of INR ${safeAmount.toLocaleString()} for ${planName} succeeded. +${safeAdded.toLocaleString()} Shorts added (new balance: ${safeBalance.toLocaleString()}). Ref: ${transactionId}`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>Payment Receipt — ZeroLens Studio</title>
</head>
<body style="margin: 0; padding: 0; background-color: #07080c; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: #ffffff; -webkit-font-smoothing: antialiased;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #07080c; padding: 32px 14px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px; background-color: #0f121a; border: 1px solid #202534; border-radius: 20px; overflow: hidden;">
          ${renderEmailHeader({
            subtitle: 'Official Payment Receipt',
            badgeText: 'PAID',
            badgeColor: '#34d399',
            badgeBg: '#0e241d',
            badgeBorder: '#1d4f3d',
          })}

          <!-- Body Content -->
          <tr>
            <td style="padding: 32px 32px 24px 32px; text-align: left;">
              <h1 style="margin: 0 0 10px 0; font-size: 23px; font-weight: 800; color: #ffffff; line-height: 1.3; letter-spacing: -0.3px;">
                Thank you for your purchase, ${displayName}.
              </h1>
              <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.65; color: #a3aac0;">
                Your payment succeeded and <strong style="color: #ffffff;">${safeAdded.toLocaleString()} Shorts</strong> have been added to your wallet.
              </p>

              <!-- Receipt Table Card -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #141822; border: 1px solid #202636; border-radius: 14px; margin-bottom: 26px;">
                <tr>
                  <td style="padding: 13px 18px; border-bottom: 1px solid #1e2332; color: #8c93a8; font-size: 12.5px;">Plan / Package</td>
                  <td style="padding: 13px 18px; border-bottom: 1px solid #1e2332; color: #ffffff; font-weight: 700; text-align: right; font-size: 13px;">${safePlan}</td>
                </tr>
                <tr>
                  <td style="padding: 13px 18px; border-bottom: 1px solid #1e2332; color: #8c93a8; font-size: 12.5px;">Amount Paid</td>
                  <td style="padding: 13px 18px; border-bottom: 1px solid #1e2332; color: #ffffff; font-weight: 700; text-align: right; font-size: 13px;">&#8377;${safeAmount.toLocaleString()}</td>
                </tr>
                <tr>
                  <td style="padding: 13px 18px; border-bottom: 1px solid #1e2332; color: #8c93a8; font-size: 12.5px;">Shorts Credited</td>
                  <td style="padding: 13px 18px; border-bottom: 1px solid #1e2332; color: #c8f135; font-weight: 900; font-family: 'Courier New', Courier, monospace; text-align: right; font-size: 14px;">+${safeAdded.toLocaleString()} Shorts</td>
                </tr>
                <tr>
                  <td style="padding: 13px 18px; border-bottom: 1px solid #1e2332; color: #8c93a8; font-size: 12.5px;">Updated Wallet Balance</td>
                  <td style="padding: 13px 18px; border-bottom: 1px solid #1e2332; color: #ffffff; font-weight: 800; font-family: 'Courier New', Courier, monospace; text-align: right; font-size: 13.5px;">${safeBalance.toLocaleString()} Shorts</td>
                </tr>
                <tr>
                  <td style="padding: 13px 18px; color: #8c93a8; font-size: 12.5px;">Reference ID</td>
                  <td style="padding: 13px 18px; color: #788096; font-family: 'Courier New', Courier, monospace; font-size: 11px; text-align: right;">${safeTxId}</td>
                </tr>
              </table>

              <!-- Centered CTA -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 22px;">
                <tr>
                  <td align="center">
                    <table cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="center" bgcolor="#c8f135" style="border-radius: 12px; background-color: #c8f135;">
                          <a href="${APP_URL}" style="display: inline-block; padding: 14px 34px; font-size: 13px; font-weight: 900; color: #090b0e; text-decoration: none; text-transform: uppercase; letter-spacing: 1px;">
                            Open Studio &amp; Generate &rarr;
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <p style="margin: 0; font-size: 12px; color: #70778e; line-height: 1.6; text-align: center;">
                For GST invoice queries, contact <a href="mailto:support@zerolens.in" style="color: #c8f135; text-decoration: none; font-weight: 700;">support@zerolens.in</a>.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; background-color: #0b0d14; border-top: 1px solid #1b1f2c; text-align: center; font-size: 11px; color: #5f667c; line-height: 1.6;">
              <span style="font-weight: 800; color: #8c93a8;">ZEROLENS AI STUDIO</span> &middot; Bangalore, India<br/>
              <a href="mailto:support@zerolens.in" style="color: #8c93a8; text-decoration: none;">support@zerolens.in</a> &middot; <a href="${APP_URL}" style="color: #8c93a8; text-decoration: none;">zerolens.in</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  return sendEmail({ to: email, subject, html, text });
}

export default {
  sendEmail,
  sendWelcomeEmail,
  sendPaymentSuccessEmail
};
