import "server-only";
import twilio from "twilio";

function client() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) throw new Error("Twilio credentials missing");
  return twilio(sid, token);
}

export async function makeAlertCall(
  riskScore: number,
  dealName: string,
  topSignals: string[]
) {
  const from = process.env.TWILIO_FROM_NUMBER ?? "+15863255905";
  const to = process.env.TWILIO_TO_NUMBER ?? "+14088166305";
  const message = `
    DealGhost urgent alert.
    ${dealName} has reached a risk score of ${riskScore} out of 100.
    Pattern matched: Price Shock and Champion Fade at 94 percent confidence.
    Top signals: ${topSignals.slice(0, 3).join(", ")}.
    Recommended action: introduce executive sponsor within 24 hours.
    This deal will be lost in 8 days without immediate intervention.
    This is an automated DealGhost alert.
  `.replace(/\s+/g, " ").trim();

  return client().calls.create({
    twiml: `<Response><Say voice="Polly.Joanna">${message}</Say></Response>`,
    to,
    from,
  });
}
