export interface TranscriptRecord {
  id: string;
  company: string;
  callType: string;
  date: string;
  durationMin: number;
  rep: string;
  contact: string;
  contactTitle: string;
  outcome: "WON" | "LOST" | "OPEN";
  body: string;
}

const t = (r: TranscriptRecord): TranscriptRecord => r;

export const transcripts: TranscriptRecord[] = [
  // ─────────────────────────────────────────────────────────────────────────
  // LOST 1
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_lost_1",
    company: "Northwind Telemetry",
    callType: "Discovery + Pricing",
    date: "2026-02-04",
    durationMin: 42,
    rep: "Marcus Chen",
    contact: "Derek Olsen",
    contactTitle: "Director of Sales",
    outcome: "LOST",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Northwind Telemetry — Discovery + Pricing
Date: February 4, 2026
Duration: 42 minutes
Rep: Marcus Chen
Contact: Derek Olsen, Director of Sales

[00:00] Marcus: Derek, thanks for making time. I know you're heads-down on Q1.
[00:08] Derek: Yeah, brief window today. Forty minutes max — I've got a board prep at noon.
[00:22] Marcus: Got it. Quick framing — Vertex helps mid-market sales teams catch deals that are about to slip. Curious what made you take the meeting.
[00:41] Derek: Honestly, we lost two big ones last quarter we didn't see coming. Leadership wants a "post-mortem tool."
[01:05] Marcus: That's exactly the wedge. Who else needs to see this besides you?
[01:14] Derek: Just me for now. If it's interesting I'll loop in our VP, but he's pretty hands-off until contract stage.
[01:33] Marcus: Okay. Walk me through a typical lost deal — what does the rep do today when one stalls?
[01:50] Derek: Honestly? They notice three weeks too late. By then the champion's gone cold.
[02:30] Marcus: Right. Our system flags that in the call itself. Let me show you...
[10:15] Derek: Yeah this looks slick. What's pricing?
[10:22] Marcus: For a team your size, we're looking at $48K annual, paid up front, includes onboarding.
[10:35] Derek: Forty-eight? Hm. That's a lot heavier than I budgeted. Our number was closer to twenty.
[10:50] Marcus: I hear that a lot — happy to walk through ROI. Most teams see two saves in the first quarter.
[11:20] Derek: I get it, but the number is the number. We don't have flex.
[14:00] Marcus: Could we discuss tier options? A monthly start?
[14:15] Derek: Maybe. Send me what you've got and I'll look.
[18:40] Derek: One more thing — we've been talking to Relay. They came in at twenty-two, similar feature set.
[18:55] Marcus: Relay does call recording, not signal extraction. Different category.
[19:10] Derek: Yeah, their AI demo was honestly impressive though. The whole team perked up.
[22:00] Marcus: Who on your side has been driving the Relay eval?
[22:08] Derek: My ops manager. She liked it.
[28:30] Marcus: Could we get your VP on the next call? Helpful for him to see the deal-save use case.
[28:45] Derek: He won't join until we're picking a winner. That's just how he operates.
[33:15] Derek: Look, I need to bounce in five. Send me pricing options, and I'll circle back next week.
[34:00] Marcus: Will do — I'll have the deck and ROI model in your inbox by EOD. Should we lock a follow-up now?
[34:18] Derek: Let me look at my calendar and get back to you.
[36:20] Marcus: Sounds good. Anything else you need before the board prep?
[36:32] Derek: Nope, all set. Talk soon.
[37:00] Marcus: Thanks Derek.

[INTERNAL NOTE — follow-up email sent Feb 5. No response.]
[INTERNAL NOTE — follow-up email sent Feb 12. No response.]
[INTERNAL NOTE — Derek's LinkedIn shows new initiative with Relay logo Feb 28.]

OUTCOME: LOST
`,
  }),

  // ─────────────────────────────────────────────────────────────────────────
  // LOST 2
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_lost_2",
    company: "Apex Vendor Cloud",
    callType: "Demo",
    date: "2025-12-09",
    durationMin: 38,
    rep: "Marcus Chen",
    contact: "Priya Natarajan",
    contactTitle: "VP of Sales",
    outcome: "LOST",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Apex Vendor Cloud — Demo
Date: December 9, 2025
Duration: 38 minutes
Rep: Marcus Chen
Contact: Priya Natarajan, VP of Sales

[00:00] Marcus: Priya, good to see you. Did you get the prep doc I sent?
[00:10] Priya: I skimmed it. Honestly today is more of a "show me what it does" call.
[00:25] Marcus: Totally fair. Want me to jump into the demo?
[00:33] Priya: Please.
[01:15] Marcus: This is the live signal panel. Every call uploaded gets parsed in under thirty seconds...
[06:40] Priya: Wait — how does this differ from Relay? We've been using them six months.
[06:55] Marcus: Relay is call recording with summarization. We do predictive signals against your historical loss data.
[07:30] Priya: The Relay AI summaries are pretty good though. My team likes them.
[08:00] Marcus: Sure. The question is whether you'd want both layers or replace.
[08:18] Priya: Replace, ideally. We're tightening tools this year.
[12:45] Marcus: Let me show you the loss-pattern matcher...
[15:30] Priya: This is cool. What's the price tag?
[15:42] Marcus: $48K annual for your seat count.
[15:50] Priya: Mm. Relay's at $26K and we're already deployed. That's a steep delta.
[16:10] Marcus: Understood. The delta closes if Vertex prevents even one loss in a quarter.
[16:30] Priya: Maybe. But "prevents" is hard to measure.
[20:00] Marcus: Who's the right person to bring into this conversation? CFO? CRO?
[20:15] Priya: It's just me on this until we have a real proposal.
[24:30] Marcus: Would your CRO want to see the pattern memory feature? It tends to land with revenue leaders.
[24:42] Priya: He trusts me to drive the eval. Don't loop him in yet.
[28:00] Marcus: Got it. How would you like to move forward?
[28:10] Priya: Send pricing options and one-pager. I'll review with my ops lead and circle back.
[31:00] Marcus: Want to put time on the calendar now for that follow-up?
[31:12] Priya: I don't want to commit before I've reviewed. Let me come back to you.
[33:00] Priya: Honestly, I'll be straight — the price is going to be hard. And we're pretty bought in on Relay.
[33:30] Marcus: Appreciate the directness. What would have to be true for this to be worth the delta?
[33:50] Priya: A real performance guarantee. Money back if no save in 90 days. That kind of thing.
[34:20] Marcus: Noted. Let me see what we can structure.
[36:00] Marcus: Thanks Priya — I'll send materials today.
[36:15] Priya: Thanks.

[INTERNAL NOTE — pricing options sent Dec 10.]
[INTERNAL NOTE — soft follow-up Dec 17. No response.]
[INTERNAL NOTE — Priya posted Relay case study Jan 8.]

OUTCOME: LOST
`,
  }),

  // ─────────────────────────────────────────────────────────────────────────
  // LOST 3
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_lost_3",
    company: "Marlowe Industrial",
    callType: "Second Call — Technical",
    date: "2026-01-21",
    durationMin: 47,
    rep: "Marcus Chen",
    contact: "Jordan Reeves",
    contactTitle: "RevOps Director",
    outcome: "LOST",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Marlowe Industrial — Technical Deep Dive
Date: January 21, 2026
Duration: 47 minutes
Rep: Marcus Chen
Contact: Jordan Reeves, RevOps Director

[00:00] Marcus: Jordan, good to reconnect. How was the team's review of the demo?
[00:14] Jordan: Mixed. Some folks loved the signal extraction. Others thought it was overlap with what we have.
[00:40] Marcus: Where's the overlap?
[00:50] Jordan: We've got Relay deployed across the team. It does call notes and a "sentiment trend" thing.
[01:30] Marcus: Got it. Different layer though — Relay is descriptive, Vertex is predictive against your own loss memory.
[01:55] Jordan: Right, that distinction lands with me. Not sure it lands with my CFO.
[02:30] Marcus: Speaking of CFO — could we get her on a call? The savings story is sharper at her level.
[02:50] Jordan: She's not joining vendor calls right now. Budget freeze posture through Q2.
[06:00] Marcus: Walk me through how a deal-loss postmortem looks for your team today.
[06:18] Jordan: We don't really do them. Reps move on.
[09:30] Marcus: That's where Vertex pays back fastest. Let me show you the pattern memory...
[15:40] Jordan: The pattern view is genuinely cool. Question — how does pricing work?
[15:55] Marcus: $48K annual for your team count.
[16:05] Jordan: Yeah, that's well above where we need to be. We modeled around $30K total.
[16:30] Marcus: Can we look at a phased deployment? Start with the AE team only.
[16:50] Jordan: Maybe. Send a phased option. But honestly the price is the price for us.
[22:00] Marcus: How does your evaluation process work from here? Who else weighs in?
[22:15] Jordan: I run it. I bring a recommendation to leadership. They approve or don't.
[22:35] Marcus: Helpful if I could meet whoever signs.
[22:45] Jordan: We'll cross that when there's a recommendation.
[27:00] Marcus: Okay. What's your timeline?
[27:08] Jordan: Fluid. Probably end of Q1.
[33:00] Marcus: I'd love to send the SOC 2 packet and security details — you'd mentioned that mattered.
[33:15] Jordan: Yeah, send it.
[39:00] Marcus: One more thing — we promised the integration walkthrough today. Want me to schedule that?
[39:18] Jordan: Hold on that until I'm further along internally.
[42:00] Marcus: Got it. I'll send the phased pricing and SOC 2 packet today. When's a good time to follow up?
[42:18] Jordan: Give me two weeks.
[44:30] Marcus: Thanks Jordan.

[INTERNAL NOTE — SOC 2 packet sent Jan 21.]
[INTERNAL NOTE — phased pricing sent Jan 23.]
[INTERNAL NOTE — follow-up Feb 4. No response.]
[INTERNAL NOTE — follow-up Feb 11. No response.]

OUTCOME: LOST
`,
  }),

  // ─────────────────────────────────────────────────────────────────────────
  // LOST 4
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_lost_4",
    company: "Oakcrest Capital",
    callType: "Pricing + Stakeholder",
    date: "2025-11-18",
    durationMin: 36,
    rep: "Marcus Chen",
    contact: "Andre Bouchard",
    contactTitle: "Sales Director",
    outcome: "LOST",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Oakcrest Capital — Pricing + Stakeholder
Date: November 18, 2025
Duration: 36 minutes
Rep: Marcus Chen
Contact: Andre Bouchard, Sales Director

[00:00] Marcus: Andre, ready to talk numbers?
[00:08] Andre: Yes — though I'll be honest, my procurement team is going to push back hard.
[00:25] Marcus: Always expected. Let me show what's on the table. $48K annual, includes onboarding.
[00:50] Andre: Forty-eight. Yeah, procurement will laugh at that.
[01:10] Marcus: What's their benchmark?
[01:20] Andre: They want everything tools-side under $25K per line item.
[03:00] Marcus: That's a tight ceiling. Let's see what we can do — can I get your CRO into the conversation? Pricing flexes with executive context.
[03:18] Andre: He's not getting on a vendor call. He delegates this fully to me.
[06:30] Andre: I'll be transparent — we also have a quote from Relay. Same procurement cap, they came in at $23K.
[07:00] Marcus: How would you compare them on the predictive side?
[07:12] Andre: Their AI is more polished honestly. Demo was clean.
[10:00] Marcus: Did Relay's eval reach the signal-loss matching use case?
[10:15] Andre: Not exactly, but their summary feature does enough of it.
[14:30] Marcus: What if we structured a 6-month proof of value, smaller commit?
[14:45] Andre: Send it. I'll route through procurement.
[18:00] Marcus: When do you need to decide?
[18:10] Andre: End of November. Hard cutoff.
[22:00] Marcus: Walk me through the sentiment internally. Is there appetite for the predictive layer specifically?
[22:18] Andre: Honestly mixed. Some reps are skeptical it'll work on our data.
[26:00] Andre: I'll be blunt — I think Relay is the safer bet here. Cheaper and we know what we're getting.
[27:00] Marcus: Understood. What would change your mind?
[27:15] Andre: Probably nothing at this price. Unless you're at twenty-five.
[28:30] Marcus: Let me see what I can do and come back with options. Can we lock a call Thursday?
[28:50] Andre: Just send it over. I'll review.
[33:00] Marcus: Will do.
[34:30] Marcus: Anything else open for you?
[34:40] Andre: Nope.
[35:30] Marcus: Thanks Andre.

[INTERNAL NOTE — POV option sent Nov 19.]
[INTERNAL NOTE — Andre OOO Nov 24. Follow-up Nov 30. No response.]
[INTERNAL NOTE — Oakcrest signed Relay Dec 4.]

OUTCOME: LOST
`,
  }),

  // ─────────────────────────────────────────────────────────────────────────
  // LOST 5
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_lost_5",
    company: "Cinder Studios",
    callType: "Discovery",
    date: "2025-10-02",
    durationMin: 35,
    rep: "Marcus Chen",
    contact: "Wes Tanaka",
    contactTitle: "VP Revenue",
    outcome: "LOST",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Cinder Studios — Discovery
Date: October 2, 2025
Duration: 35 minutes
Rep: Marcus Chen
Contact: Wes Tanaka, VP Revenue

[00:00] Marcus: Wes, thanks for the time. Tell me about your sales motion.
[00:14] Wes: Mid-market SaaS, 12 AEs, 6-month cycles. Standard.
[00:35] Marcus: What's driving you to look at tools right now?
[00:45] Wes: Honestly, I'm not driving it. My ops manager brought you in.
[01:10] Marcus: Got it. Who's the decision maker?
[01:18] Wes: Me. But she'll do the legwork.
[04:00] Marcus: Let me show you what Vertex does...
[12:00] Wes: It's neat. Feels a little futuristic. Not sure it solves a problem I'm actively losing sleep over.
[12:40] Marcus: What does keep you up?
[12:50] Wes: Pipeline gen, not deal saves. We have more leads than we close, but I'm not sure call-level signals fix that.
[16:00] Marcus: Fair. Vertex is sharper if your concern is conversion to close on existing pipeline.
[16:20] Wes: Yeah, that's not my top three right now.
[20:00] Marcus: What if I showed you the cost-of-loss view? It maps to revenue at risk.
[20:18] Wes: Sure, briefly.
[22:30] Marcus: This is your team's churn pattern, simulated...
[24:00] Wes: Yeah I see it. But I don't know if I trust the signal accuracy yet.
[26:00] Marcus: Want to bring others into a follow-up? CRO, head of CS?
[26:12] Wes: Not at this stage. I'd be wasting their time.
[28:00] Marcus: What would a good next step look like?
[28:10] Wes: Send me a short summary. If it grabs me I'll come back.
[30:00] Marcus: Should we put a follow-up call on the calendar?
[30:10] Wes: I'd rather see the summary first.
[32:00] Marcus: Got it. What's pricing tolerance for tools in your category?
[32:10] Wes: Under twenty-five.
[32:20] Marcus: We're at forty-eight, so we'd need to find creative scope.
[32:35] Wes: Yeah, that's a stretch.
[34:30] Marcus: Thanks Wes, summary inbound today.

[INTERNAL NOTE — summary sent Oct 2.]
[INTERNAL NOTE — Oct 16 follow-up. "Not the right time."]

OUTCOME: LOST
`,
  }),

  // ─────────────────────────────────────────────────────────────────────────
  // LOST 6
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_lost_6",
    company: "Granite & Sons",
    callType: "Demo + Stakeholder",
    date: "2026-03-11",
    durationMin: 40,
    rep: "Marcus Chen",
    contact: "Lena Schäfer",
    contactTitle: "VP Sales",
    outcome: "LOST",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Granite & Sons — Demo + Stakeholder
Date: March 11, 2026
Duration: 40 minutes
Rep: Marcus Chen
Contact: Lena Schäfer, VP Sales

[00:00] Marcus: Lena, ready for the deep dive?
[00:08] Lena: Yes. Quick warning — my COO was supposed to join but he had to drop.
[00:25] Marcus: No problem. We'll catch him on the next round.
[00:35] Lena: Honestly he's deprioritized this category for the half. I'm the only person evaluating right now.
[03:00] Marcus: Walk me through what success looks like.
[03:15] Lena: Reduce loss rate by 10% over two quarters. Concrete metric.
[06:30] Marcus: Here's the loss memory feature... [demo]
[12:00] Lena: This part is compelling. The historical match scoring is the standout.
[12:30] Marcus: What's pricing tolerance?
[12:40] Lena: Tools committee says under $30K. I think the cap can flex slightly with a strong story, but not to $48K.
[15:00] Marcus: Let me show the ROI build...
[16:30] Lena: Got it. I've seen similar from Relay. They quoted us $25K, and the COO was warmer on them at our last review.
[17:00] Marcus: Did he weigh in on the predictive layer specifically?
[17:15] Lena: He said it sounded "speculative" — his word.
[20:00] Marcus: Can I get fifteen minutes with him to address that directly?
[20:15] Lena: Not right now. Let me build my case first.
[24:30] Lena: I'll be honest, the sentiment internally is cooling. We had a budget cut announced Monday.
[25:00] Marcus: That's helpful context. What changes if we bring price down significantly?
[25:20] Lena: Maybe. But honestly the COO needs to be sold and he's not engaging.
[29:00] Marcus: Let's structure a smaller pilot. 90 days, partial team.
[29:18] Lena: Send it.
[33:00] Marcus: Can we put a follow-up call Friday?
[33:15] Lena: I'd rather review async. I'll come back when I have something.
[36:30] Marcus: Sure.
[38:00] Marcus: Anything else I can address before we close?
[38:10] Lena: Nope.
[39:30] Marcus: Thanks Lena.

[INTERNAL NOTE — pilot proposal sent Mar 12.]
[INTERNAL NOTE — Mar 25 follow-up. No reply.]
[INTERNAL NOTE — Apr 8 follow-up. "On pause for the half."]

OUTCOME: LOST
`,
  }),

  // ─────────────────────────────────────────────────────────────────────────
  // WON 1
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_won_1",
    company: "Riverline Health",
    callType: "Discovery + Exec Intro",
    date: "2025-09-15",
    durationMin: 44,
    rep: "Marcus Chen",
    contact: "Julian Acosta",
    contactTitle: "Director of Sales Strategy",
    outcome: "WON",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Riverline Health — Discovery + Exec Intro
Date: September 15, 2025
Duration: 44 minutes
Rep: Marcus Chen
Contacts: Julian Acosta, Director of Sales Strategy; Janet Park, CRO

[00:00] Marcus: Julian, Janet — thanks for both joining. Janet, glad you could make it.
[00:14] Janet: Wouldn't miss it. We've been losing deals we shouldn't be and I want a fix.
[00:35] Julian: Janet asked to be on every call until we land on a partner.
[01:00] Marcus: Perfect. Walk me through the most painful recent loss.
[01:20] Julian: Centura. Lost to an incumbent in the eleventh hour. Champion went quiet for two weeks and we missed it.
[02:00] Janet: That one cost us $380K ARR. I'm not interested in repeating it.
[05:00] Marcus: Here's how Vertex would have caught that... [demo]
[09:00] Julian: Wait — show me the part where it surfaces the disengagement signal in real time.
[09:30] Marcus: Sure. Here's the live alert flow.
[10:30] Janet: This is what I needed to see. We can wire this to our weekly forecast meeting.
[14:00] Marcus: Pricing — $48K annual, includes onboarding.
[14:15] Julian: Reasonable for what it does.
[14:25] Janet: We've got the budget. I had it earmarked for an AI tooling line. What's the implementation timeline?
[14:50] Marcus: Two weeks for connectors, four weeks for the historical memory backfill.
[15:10] Janet: Six weeks total works for our Q4 ramp.
[18:00] Marcus: Have you looked at others in the space?
[18:08] Julian: Relay came up. We dismissed it — that's call recording, not what we need.
[18:30] Janet: I confirmed with our analyst. Different category.
[22:00] Marcus: What does next steps look like from your side?
[22:10] Janet: Julian and I align on the SOW Friday. We send to legal Monday.
[22:30] Julian: I'll also bring our CS Director in for a brief on the deployment piece next week.
[25:00] Janet: Marcus, what should we be doing differently to prep our team for the rollout?
[25:20] Marcus: Honestly, your team's posture is already there. I'd just make sure your AEs know the alerts aren't a surveillance tool.
[26:00] Janet: We'll frame it as deal-protection. Got it.
[30:00] Julian: One more thing — can you walk through the loss-pattern memory in detail? I want to deep-dive that.
[30:15] Marcus: Absolutely. [walkthrough]
[38:00] Janet: Great. I'm sold. Julian, you have my approval — let's move.
[38:30] Marcus: Then I'll send the SOW today. Friday alignment call locked at 2pm?
[38:45] Julian: Confirmed.
[42:00] Janet: Marcus, looking forward to working together.
[43:00] Marcus: Thanks both.

[INTERNAL NOTE — SOW sent Sep 15. Signed Sep 22.]

OUTCOME: WON
`,
  }),

  // ─────────────────────────────────────────────────────────────────────────
  // WON 2
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_won_2",
    company: "Bramble Labs",
    callType: "Pricing + CFO",
    date: "2025-11-04",
    durationMin: 41,
    rep: "Marcus Chen",
    contact: "Mia Hollander",
    contactTitle: "Director of Revenue Operations",
    outcome: "WON",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Bramble Labs — Pricing + CFO
Date: November 4, 2025
Duration: 41 minutes
Rep: Marcus Chen
Contacts: Mia Hollander, RevOps Director; Ravi Mehta, CFO

[00:00] Marcus: Ravi, Mia — appreciate you both. Ravi, Mia mentioned you wanted to dig into pricing structure.
[00:18] Ravi: Yes. I run a tight ship on tooling. I want to understand the unit economics.
[00:40] Mia: Ravi has signed off in principle. Today is structural.
[02:00] Marcus: $48K annual, includes onboarding, unlimited seats.
[02:15] Ravi: Unlimited matters. We'll likely double sales headcount in 18 months.
[02:30] Marcus: That's already factored. No tier upgrade as you grow.
[03:00] Ravi: Good. What's your churn rate on accounts like ours?
[03:12] Marcus: Sub-4% gross, sub-7% net of expansion.
[03:30] Ravi: I want to validate that with two references.
[03:40] Marcus: I'll send three. Two same-size, one larger.
[06:00] Mia: One thing I want to flag — Ravi, the team has been highly engaged on this. AEs are already asking when it's live.
[06:30] Ravi: That's the right signal. Internal pull beats vendor push every time.
[08:00] Marcus: What about competitors — did Relay show up in your eval?
[08:10] Mia: Briefly. They're a different layer. We didn't deep-dive.
[08:25] Ravi: I read their docs. Not what we need.
[12:00] Marcus: Implementation timeline?
[12:08] Mia: We want to be live by Jan 15. Doable?
[12:18] Marcus: Yes. We'll start connectors next week if we sign by Nov 12.
[15:00] Ravi: I want a one-page success metric framework before signing.
[15:15] Marcus: I'll send a draft this afternoon.
[18:00] Mia: Ravi, do you have a strong opinion on annual vs. multi-year?
[18:15] Ravi: Multi-year if there's a discount that pencils. 10%+ on a 2-year, we lock.
[18:35] Marcus: Done — 12% on a 2-year.
[19:00] Ravi: Send the redlined SOW with that built in.
[24:00] Marcus: What other stakeholders should I be aware of?
[24:08] Mia: Our CS lead reviews integrations. I'll loop her in tomorrow.
[28:00] Ravi: Mia, you're driving the rollout — I trust you to flag if anything goes sideways.
[28:25] Mia: Will do.
[34:00] Marcus: To recap — SOW today, references Wednesday, sign by Nov 12, live Jan 15.
[34:30] Ravi: Confirmed.
[35:00] Mia: Confirmed.
[40:00] Marcus: Thanks both.

[INTERNAL NOTE — SOW sent Nov 4. References sent Nov 6. Signed Nov 11.]

OUTCOME: WON
`,
  }),

  // ─────────────────────────────────────────────────────────────────────────
  // WON 3
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_won_3",
    company: "Cobalt Freight",
    callType: "Final Alignment",
    date: "2026-04-08",
    durationMin: 39,
    rep: "Marcus Chen",
    contact: "Theo Larsson",
    contactTitle: "VP of Sales",
    outcome: "WON",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Cobalt Freight — Final Alignment
Date: April 8, 2026
Duration: 39 minutes
Rep: Marcus Chen
Contacts: Theo Larsson, VP Sales; Diana Sosa, COO

[00:00] Marcus: Theo, Diana — good to have you both. This is alignment, not pitch.
[00:14] Diana: Good. We've evaluated enough. Today's about close.
[00:30] Theo: Diana's been involved from call one. She's the budget owner; I'm the deployment owner.
[01:30] Marcus: SOW reflects what we discussed — $48K annual, 12-week phased rollout, success metric is a 15% reduction in late-stage loss rate.
[02:00] Diana: That metric ties to our board OKR. I want it explicit in the contract.
[02:20] Marcus: Built in. Section 4.
[04:00] Theo: Implementation question — who on your side leads the data backfill?
[04:15] Marcus: Our solutions architect Anna. She'll be your primary for first 60 days.
[04:35] Theo: Good. I'll have my ops lead pair with her starting Monday.
[08:00] Diana: Marcus, any final risks I should know about?
[08:10] Marcus: Two — your CRM has custom fields we'll need to map, and your call recording vendor (Otter) needs a permission flip.
[08:30] Theo: Both handled. I confirmed yesterday.
[12:00] Marcus: Competitive dynamics — anyone still in the mix?
[12:10] Diana: No. We talked to Relay briefly but they couldn't speak to the predictive piece. Not a fit.
[12:30] Theo: We landed on Vertex three weeks ago internally. Today is paperwork.
[18:00] Marcus: Any concerns from the AE team?
[18:10] Theo: They've already seen the demo. Enthusiasm is high. Two AEs actually pushed me to move faster.
[22:00] Diana: One ask — quarterly business review with your CEO present.
[22:15] Marcus: Done. Our CEO loves customer reviews.
[26:00] Theo: Procurement greenlit yesterday. We can sign today if SOW is final.
[26:20] Marcus: It's final. DocuSign goes out in five minutes.
[33:00] Diana: Marcus, this is a clean process. Appreciate it.
[33:20] Marcus: Likewise. Looking forward to the partnership.
[37:00] Theo: Let's lock the kickoff for Apr 15.
[37:15] Marcus: Confirmed.
[38:00] Marcus: Thanks both.

[INTERNAL NOTE — Signed Apr 8 within two hours of call.]

OUTCOME: WON
`,
  }),

  // ─────────────────────────────────────────────────────────────────────────
  // OPEN — VOLTAIRE
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_open_voltaire",
    company: "Voltaire Robotics",
    callType: "Pricing Discussion (Call 3 of 3)",
    date: "2026-06-04",
    durationMin: 38,
    rep: "Marcus Chen",
    contact: "Sarah Chen",
    contactTitle: "VP of Sales",
    outcome: "OPEN",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Voltaire Robotics — Pricing Discussion (Call 3 of 3)
Date: June 4, 2026
Duration: 38 minutes
Rep: Marcus Chen
Contact: Sarah Chen, VP of Sales
Deal started: May 17, 2026 (18 days ago)

[00:00] Marcus: Sarah, thanks for hopping back on. How was the team review?
[00:14] Sarah: Honestly, mixed. The team likes the demo. The number is the issue.
[00:35] Marcus: Let's get into it. Where are you landing?
[00:45] Sarah: Your $48K is well above what we modeled for FY26. We were targeting closer to twenty-eight.
[01:30] Marcus: We're 70% above your model. That's a real gap. What's driving the budget shape?
[01:50] Sarah: Headcount investment is the priority this year. Tooling has to fit around it.
[03:00] Marcus: Last call you mentioned your CRO. Any chance she joins next time?
[03:15] Sarah: She's not joining vendor calls right now. She's heads-down on the Series B narrative.
[03:35] Marcus: That makes timing tight on our side. Decisions of this size usually need her air-cover.
[03:55] Sarah: I have the authority to recommend. She'll approve if I bring a strong recommendation.
[06:00] Marcus: Got it. Let's look at structural levers. Phased rollout? Multi-year?
[06:15] Sarah: Send options. But I'll be honest — even at $35K it's a stretch.
[09:00] Sarah: I should mention — we've had a parallel conversation with Relay.
[09:15] Marcus: Same evaluation track?
[09:25] Sarah: Same timeline. Their quote came in at $24K and the demo was sharp.
[09:50] Marcus: Relay does call recording with summarization. Vertex is loss-pattern prediction. Different layers.
[10:10] Sarah: I hear that. But on a budget-tight year, "sharper signals on what we already have" is a story I can sell internally easier than "new category of tool."
[13:00] Marcus: What does success look like for you in 90 days post-signing?
[13:15] Sarah: I want one saved deal that we wouldn't have otherwise. Just one. That justifies the spend.
[14:00] Marcus: We can structure success criteria into the contract. Save-based pricing trigger.
[14:20] Sarah: Send it. But I'm being straight with you — the longer this drags, the harder it gets.
[19:00] Marcus: When did our last touch happen before today?
[19:08] Sarah: Two weeks ago I think. I owe you a response on the security packet — let me circle back tomorrow.
[19:25] Marcus: I'll resend it. Have you had a chance to look?
[19:35] Sarah: Not deeply. The team has been swamped.
[23:00] Marcus: Sentiment on your team — is the energy still there for this?
[23:15] Sarah: Honestly, it's cooled a bit. Q2 numbers came in soft and people are nervous about new spend.
[23:40] Marcus: Understood. That's important context.
[28:00] Marcus: Let me put a stake in the ground. I'll send pricing options, success criteria, and the security packet by EOD. Can we lock a 30-minute decision call Friday?
[28:30] Sarah: Let me check the calendar and get back to you.
[28:45] Marcus: I'll send a hold for 2pm Friday in case.
[29:00] Sarah: Sure.
[33:00] Marcus: Anything else holding this up I should know about?
[33:12] Sarah: Honestly, it's the price, the CRO not being in the room, and the Relay quote sitting next to yours. That's the picture.
[34:00] Marcus: Got it. Appreciate the directness.
[36:00] Marcus: Thanks Sarah.
[36:30] Sarah: Thanks Marcus.

[INTERNAL NOTE — pricing options + success criteria + security packet sent Jun 4 7:42pm.]
[INTERNAL NOTE — Friday hold sent Jun 4 7:45pm. No accept/decline.]
[INTERNAL NOTE — Jun 5 follow-up email. No response.]
[INTERNAL NOTE — Jun 6 nudge. No response.]
[INTERNAL NOTE — Jun 9 LinkedIn check: Sarah liked a Relay post Jun 8.]
[INTERNAL NOTE — Jun 13 (today): 9 days no response. Friday call never happened.]

OUTCOME: OPEN
`,
  }),

  // ─────────────────────────────────────────────────────────────────────────
  // VOLTAIRE — Call 1 of 3 — Discovery (6 weeks ago)
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_voltaire_call_1",
    company: "Voltaire Robotics",
    callType: "Discovery (Call 1 of 3)",
    date: "2026-05-02",
    durationMin: 41,
    rep: "Marcus Chen",
    contact: "Sarah Chen",
    contactTitle: "VP of Sales",
    outcome: "OPEN",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Voltaire Robotics — Discovery (Call 1 of 3)
Date: May 2, 2026
Duration: 41 minutes
Rep: Marcus Chen
Contact: Sarah Chen, VP of Sales

[00:00] Marcus: Sarah, appreciate you carving out the time. Walk me through what triggered this eval.
[00:18] Sarah: We're rebuilding the sales org around outbound. Series B closed in March, headcount doubles by Q3. We need a way to see deals slipping before they slip.
[00:55] Marcus: Got it. Today, when a deal goes sideways, how does the team find out?
[01:10] Sarah: Honestly, post-mortem. We notice maybe three weeks late. CRM data is useless — reps update it after the call goes bad.
[03:22] Marcus: Let me show you how Vertex catches the signals in-call. [demo runs]
[09:40] Sarah: Yeah, this is interesting. The pattern matching against past lost deals — that's the part I haven't seen anywhere else.
[12:05] Marcus: How's the team structured right now?
[12:18] Sarah: Six AEs, two SDRs, me. CRO above me, she's running the Series B narrative — heads-down with the board.
[15:30] Marcus: When you've evaluated tools like this before, what's the budget shape?
[15:42] Sarah: We've looked. Honest answer — the number matters. We modeled twenty-eight for this category in FY26.
[16:10] Marcus: For context, teams your size land around $48K with us — but happy to walk through ROI on the next call.
[16:32] Sarah: Forty-eight is a stretch off the bat. Let's see what the demo data tells me. Send pricing in writing.
[22:00] Marcus: Who else should be in the loop?
[22:10] Sarah: For now just me. If it gets past sniff test I'll loop in my CRO.
[28:45] Sarah: I'll also tell you — we're talking to a couple of others. Relay's been in our inbox.
[28:58] Marcus: Relay does call recording. Different category.
[29:12] Sarah: Sure, but the AI summary is what got the team's attention. We'll see.
[34:20] Marcus: Let's do a follow-up next week — I'll bring deal-save case studies.
[34:35] Sarah: Sounds good. Send the pricing doc and we'll regroup.
[40:00] Marcus: Thanks Sarah.

OUTCOME: OPEN
`,
  }),

  // ─────────────────────────────────────────────────────────────────────────
  // VOLTAIRE — Call 2 of 3 — Follow-up (3 weeks ago)
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_voltaire_call_2",
    company: "Voltaire Robotics",
    callType: "Follow-up (Call 2 of 3)",
    date: "2026-05-23",
    durationMin: 33,
    rep: "Marcus Chen",
    contact: "Sarah Chen",
    contactTitle: "VP of Sales",
    outcome: "OPEN",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Voltaire Robotics — Follow-up (Call 2 of 3)
Date: May 23, 2026
Duration: 33 minutes
Rep: Marcus Chen
Contact: Sarah Chen, VP of Sales

[00:00] Marcus: Sarah, hey. Thanks for jumping back on. Did the team get to look at the ROI model?
[00:20] Sarah: I shared it with two of the AEs. Mixed reactions.
[00:38] Marcus: What's the pushback?
[00:48] Sarah: Mostly the number. Forty-eight is still well above what we have allocated. We've been holding firm at twenty-eight for FY26.
[02:10] Marcus: I hear you. Could we structure it as an annual with quarterly milestones — show the value before you commit the full amount?
[02:32] Sarah: Maybe. Send me what that looks like. Not promising anything.
[05:00] Marcus: Anything from the rest of the team after they ran the demo data?
[05:15] Sarah: One of my AEs liked it. The other thought Relay covers enough. They've been actively pitching us.
[05:48] Marcus: Relay's positioning is different — they're transcription-first, not signal-first.
[06:00] Sarah: I know the differences on paper. The team sees them as comparable. Their pricing is also a lot easier.
[09:30] Marcus: What would it take to bring your CRO into the conversation? Helpful for context on the deal-save framing.
[09:42] Sarah: She's not joining vendor evals right now. Series B announcement is in two weeks and that's where her attention is.
[10:15] Marcus: Got it. So the call right now is yours.
[10:22] Sarah: Yeah. And I'm trying to make it work, but the price keeps coming back.
[15:00] Marcus: Walk me through what success in 90 days looks like.
[15:15] Sarah: Two saves on deals that would've otherwise slipped. Three pattern alerts that get a rep to course-correct.
[18:40] Marcus: That's exactly the kind of outcome we measure on.
[18:50] Sarah: Right. Look, let me think about it. Send the phased pricing option and I'll come back to you.
[24:00] Marcus: Are we good to lock a follow-up for next week?
[24:12] Sarah: Friday works. Maybe. I'll confirm by Wednesday.
[28:15] Marcus: Sounds good. Thanks Sarah.

[INTERNAL NOTE — May 27: phased pricing options sent. No response yet.]

OUTCOME: OPEN
`,
  }),

  // ─────────────────────────────────────────────────────────────────────────
  // VOLTAIRE — Call 3 of 3 — Danger Zone (1 week ago)
  // ─────────────────────────────────────────────────────────────────────────
  t({
    id: "tx_voltaire_call_3",
    company: "Voltaire Robotics",
    callType: "Pricing Check-in (Call 3 of 3)",
    date: "2026-06-06",
    durationMin: 19,
    rep: "Marcus Chen",
    contact: "Sarah Chen",
    contactTitle: "VP of Sales",
    outcome: "OPEN",
    body: `VERTEX SALES — GONG TRANSCRIPT
Meeting: Voltaire Robotics — Pricing Check-in (Call 3 of 3)
Date: June 6, 2026
Duration: 19 minutes
Rep: Marcus Chen
Contact: Sarah Chen, VP of Sales

[00:00] Marcus: Hey Sarah. Thanks for hopping on.
[00:07] Sarah: Hey.
[00:12] Marcus: Did you get a chance to look at the phased pricing breakdown?
[00:20] Sarah: Yeah.
[00:25] Marcus: And what was your take?
[00:32] Sarah: It's really not in our range.
[01:00] Marcus: Even the phased entry tier?
[01:08] Sarah: No.
[01:20] Marcus: Okay — would it help to get my VP on the next call to flex on the structure?
[01:30] Sarah: I don't think so.
[01:38] Marcus: What about bringing your CRO in? It might help to have her in the conversation given the budget shape.
[01:50] Sarah: She's not joining.
[02:15] Marcus: Sarah, just being direct — is the deal still alive?
[02:24] Sarah: Let me think about it.
[03:00] Marcus: Anything specific I can address? Pricing, scope, timing —
[03:08] Sarah: No, I just need time.
[06:00] Marcus: Have you taken a meeting with Relay since we last spoke?
[06:12] Sarah: We've talked.
[06:20] Marcus: How did that go?
[06:25] Sarah: It went fine.
[09:30] Marcus: Is there a follow-up window that works on your end this week?
[09:38] Sarah: I'll get back to you.
[14:00] Marcus: Sarah, last call you said you'd confirm by Wednesday — what changed?
[14:10] Sarah: I had a lot going on.
[17:45] Marcus: Okay. I'll send a short note and a calendar slot for Friday. Take care.
[17:55] Sarah: Thanks.

[INTERNAL NOTE — Jun 6: Sarah disengaged, single-word answers. Champion silence pattern.]
[INTERNAL NOTE — Jun 9: Friday follow-up email sent. No response.]
[INTERNAL NOTE — Jun 12: Second nudge. No response.]

OUTCOME: OPEN
`,
  }),
];

export const lostTranscripts = transcripts.filter((x) => x.outcome === "LOST");
export const wonTranscripts = transcripts.filter((x) => x.outcome === "WON");
export const openTranscripts = transcripts.filter((x) => x.outcome === "OPEN");
