// Text for the Privacy Policy, Terms of Use and Contact pages.
//
// Fill in the details below. Leave a detail as '' (empty) if you don't have it yet:
// the sentence that uses it is left off the page until you add it back.
// Have a legal adviser review the wording before you rely on it.

export const LEGAL_DETAILS = {
  companyName: 'Ingather',
  address: 'Warri, Delta State, Nigeria',
  lastUpdated: '30 December 2026',
  generalEmail: 'ingatherr@gmail.com',
  supportEmail: 'ingatherr@gmail.com',
  privacyEmail: 'ingatherr@gmail.com',
  securityContact: 'ingatherr@gmail.com',
  retention: '', // e.g. 'We keep event records for as long as the organizer's account is open.'
  responseTime: '24 hours',
  liability: '', // to be written by a legal adviser
  governingLaw: 'the Federal Republic of Nigeria'
};

const d = LEGAL_DETAILS;

export const hasDetail = (value) => String(value || '').trim() !== '';
// Joins sentences, leaving out any that are empty.
const join = (...parts) => parts.filter(hasDetail).join(' ');

export const PRIVACY_SECTIONS = [
  { id: 'who', title: 'Who we are', paras: [`Ingather ("we", "us") runs ingather.app, a platform event organizers use to manage RSVPs, check guests in and see attendance. The company behind it is ${d.companyName}, based in ${d.address}.`] },
  { id: 'roles', title: 'Organizers and guests', paras: ['Organizers create an Ingather account and run events. Guests RSVP to or check in at an organizer\'s event.', 'For guest information, the organizer decides what their form asks for and why. We store and process it on their behalf. If you have a question about a specific event, contact its organizer first.'] },
  {
    id: 'collect',
    title: 'What we collect',
    paras: ['What we hold depends on how you use Ingather.'],
    list: [
      ['Organizers:', 'organization name, team or branch, email address, location, logo and a password (stored only as a secure hash).'],
      ['Guests:', 'whatever the organizer\'s form asks, such as name, email, phone number, gender, age, address, school, department, group, answers to custom questions, how you are attending and your check-in time.'],
      ['Ticket buyers and sellers:', 'for buyers, the name, email, tickets and amount of each order, and the names of the people the tickets are for. For organizers who sell tickets, the bank account we pay and a phone number we can call about it. Nomba handles card details; we never receive them.'],
      ['Devices:', 'an identifier your browser creates during check-in, used to stop the same phone checking in twice. When you tap a sponsor, we record only a scrambled version of it.'],
      ['Waitlist (now closed):', 'if you joined it before we opened to everyone, your name, email, organization, expected event size and the date of your next event.']
    ]
  },
  { id: 'use', title: 'How we use it', paras: ['To run check-ins and RSVPs, email QR passes and verification codes, show organizers their attendance and reports, prevent duplicate check-ins and abuse, and give sponsors total tap counts. We do not use guest information for our own marketing.'] },
  { id: 'share', title: 'Who we share it with', paras: ['The organizer of the event you RSVP to or check in at. Service providers that run Ingather for us: Supabase for database and file storage, Zoho ZeptoMail for email, Nomba for payments, and Vercel and Render for hosting. We do not sell personal information.'] },
  { id: 'keep', title: 'How long we keep it', paras: [join(d.retention, 'When an organizer deletes an event, its attendee records are deleted with it. Organizers can ask us to close their account and remove their data.')] },
  { id: 'rights', title: 'Your rights', paras: [`Under the Nigeria Data Protection Act 2023 you can ask to see, correct or delete your personal information, or object to how it is used. Email ${d.privacyEmail}. For guest information, we may pass your request to the organizer who collected it.`] },
  { id: 'security', title: 'Security', paras: [`Passwords are hashed, sign-in and reset codes expire after 10 minutes, and QR passes work once. No system is perfectly secure; tell us at ${d.securityContact} if you find a problem.`] },
  { id: 'changes', title: 'Changes and contact', paras: [`We will post updates here and change the date at the top. Questions: ${d.privacyEmail}.`] }
];

export const TERMS_SECTIONS = [
  { id: 'about', title: 'About these terms', paras: ['These terms apply when you use ingather.app, as an organizer or as a guest. By using Ingather you agree to them.'] },
  { id: 'accounts', title: 'Organizer accounts', paras: ['Anyone who organizes events can create an account. Give accurate details and confirm your email address with the code we send. Keep your password safe; you are responsible for activity on your account.'] },
  { id: 'organizers', title: 'Your responsibilities as an organizer', paras: ['Only collect guest information you need and have a lawful reason to collect, tell guests why you collect it, and keep event details accurate. You are responsible for your event, your gifts, your sponsors and what they offer.'] },
  { id: 'guests', title: 'Guests', paras: ['Give accurate details when you RSVP or check in. Do not share your QR pass; each pass works once. Check in only yourself and the guests you are allowed to add.'] },
  {
    id: 'tickets',
    title: 'Buying tickets',
    paras: [
      'Events are run by their organizers, not by Ingather. When you buy a ticket, you are buying it from the organizer, and we collect your payment for them. Payments are processed by Nomba. We do not see or store your card details.',
      'The price, any ticket fee and the total are shown before you pay. Your tickets are held for 15 minutes while you pay, and are issued once Nomba confirms the full amount.',
      'Each QR ticket is for the person named on it and works once. Tickets are emailed to the buyer, so check your email address before you pay. If a payment reaches us after the tickets have sold out, we refund all of it, including the ticket fee.'
    ]
  },
  {
    id: 'refunds',
    title: 'Ticket refunds',
    paras: [
      'The organizer decides whether to refund a ticket, so ask them first. If an event is cancelled, the organizer must refund everyone who paid.',
      'When an organizer approves a refund, you get the ticket price back. The ticket fee is not refunded. The QR ticket stops working straight away, and people who have already checked in cannot be refunded.',
      'Refunds take about 7 days from the day the organizer approves them. Your bank may take a little longer to show the money. Nothing here takes away rights you have under Nigerian law.'
    ]
  },
  {
    id: 'selling',
    title: 'Selling tickets',
    paras: [
      'You are responsible for the event you sell tickets for: describing it accurately, holding it, honouring every ticket, any tax you owe, and refunding guests if it is cancelled. Only sell tickets for events you are allowed to run.',
      'Our fee is 5% of the ticket price plus \u20A6100, with no \u20A6100 on tickets up to \u20A62,000. Payment processing is included. You choose whether guests pay the fee on top or it comes out of your sales. We keep the fee when a ticket is refunded.',
      'Refunds you approve come out of the ticket money we hold for that event. If we no longer hold enough because it has been paid to you, you must cover the difference. We may also take back money returned to a buyer because of a payment dispute.'
    ]
  },
  {
    id: 'payouts',
    title: 'Payouts to organizers',
    paras: [
      'We hold ticket money for you until we pay it out. Every Monday we send 80% of your ticket sales up to 11:59 PM on Sunday. The last 20% is sent on the Monday after your event, so refunds are covered if plans change. The bank transfer charge comes out of each payout.',
      'Your first bank account is used straight away. Any later change takes at least 3 working days, and we call the phone number you gave us to confirm it was you before we approve it. Until then we keep paying the account you had before. Give us correct details: we cannot always get back money sent to an account you gave us.',
      'We may hold a payout while we look into suspected fraud, a cancelled event, a payment dispute or an account we cannot confirm. We will tell you why.'
    ]
  },
  { id: 'use', title: 'Acceptable use', paras: ['Do not misuse Ingather, including sending spam through RSVP forms, uploading unlawful content, trying to get around limits, or accessing accounts that are not yours.'] },
  { id: 'plan', title: 'Plans and changes', paras: ['Ingather is free to start. Paid plans allow more guests and are shown in your account before you pay. We may change features, limits, prices or fees, and will give notice of changes that affect paid plans or ticket sales. A change of fee does not affect tickets already sold.'] },
  { id: 'liability', title: 'Availability and liability', paras: [join('We work to keep Ingather running but cannot promise it will always be available.', d.liability)] },
  { id: 'law', title: 'Governing law and contact', paras: [`These terms are governed by the laws of ${d.governingLaw}. Contact ${d.generalEmail}.`] }
];
