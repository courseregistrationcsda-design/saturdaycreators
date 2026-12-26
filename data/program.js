/* ══════════════════════════════════════════════════════════════════════════
   CSDA — CREATIVE DIGITAL ARTS PROGRAM · BOOKREATIVE EDITION
   The single source of truth for the whole app.

   Both the page (browser) and the emails (Vercel functions) load this file:
     · browser  →  <script src="/data/program.js">  →  window.PROGRAM
     · server   →  require('../data/program.js')    →  module.exports

   Change a price, a date or a session topic HERE and nowhere else.
   Everything else (the countdown, the payment plans, the totals, the email
   receipts) is calculated from these numbers.
   ══════════════════════════════════════════════════════════════════════════ */

(function (root, factory) {
  const PROGRAM = factory();
  if (typeof module === 'object' && module.exports) module.exports = PROGRAM;
  if (root) root.PROGRAM = PROGRAM;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ── The school ──────────────────────────────────────────────────────── */
  const school = {
    name: 'Cordillera School of Digital Arts',
    short: 'CSDA',
    tagline: 'Skill Builder?',
    email: 'horizonenrollments.csda@gmail.com',
    /* The main line. Shown as `phoneDisplay`, dialled as `phoneDial` — the
       display string has spaces the tel: URI cannot carry. This is Jofel's
       number; Noelle has her own, listed per contact below. */
    phone: '0925 787 4791',
    phoneDisplay: '0925 787 4791',
    phoneDial: '+639257874791',
    /* The registrars, each with the number that actually reaches them. The
       school used to publish one number for both, which meant a parent who
       asked for Noelle was told "she's not here" and rang off. A name without
       its own number is worse than no name at all. */
    contacts: [
      {
        name: 'Noelle Quitos',
        role: 'Registrar',
        phone: '0956 5977 279',
        phoneDial: '+639565977279'
      },
      {
        name: 'Jofel Valencia',
        role: 'Registrar',
        phone: '0925 787 4791',
        phoneDial: '+639257874791'
      }
    ],
    address:
      '3rd Level, 237 Avenue by GAV Bldg., Upper Bonifacio St., Holy Ghost Proper, Baguio 2600',
    /* The logo opens the Facebook page; the Messenger button opens a chat
       directly. `m.me/<page>` is Meta's documented Messenger short link and
       hands off to the Messenger app when it is installed. */
    facebook: 'https://www.facebook.com/CordilleraSchoolofDigitalArts',
    messenger: 'https://m.me/CordilleraSchoolofDigitalArts',
    partners: ['DTI', 'SSF'], // shown quietly in the footer
    logo: '/assets/csda-logo-260.webp',
    logoWide: '/assets/csda-logo.webp'
  };

  /* ── Where the site lives ──────────────────────────────────────────────
     Used to build absolute URLs that go inside emails (the /go hops and the
     og:image). Change this when a custom domain lands — DEPLOY.md §"A custom
     domain" has the steps.
     ──────────────────────────────────────────────────────────────────── */
  const site = {
    url: 'https://saturdaycreators.vercel.app'
  };

  const program = {
    name: 'Creative Digital Arts Program',
    edition: 'Bookreative Edition',
    strapline: 'A Full-Year Creative Skills Journey for Homeschoolers',
    tagline: 'Write it. Paint it. Book it. Design it.',
    summary:
      'Four creative terms, eight Saturday mornings each. Every term ends with a finished piece ' +
      'a student can hold — a zine, a painted body of work, a storybook, a designed cover.',
    ages: 'Juniors (8–11 yrs old) and Teens (12 up)',
    grades: 'Grades 4–10 · homeschoolers',
    mode: 'Simultaneous Face-to-Face Classes',
    venue: 'One morning drop-off for families',
    alignment: 'TLE-ICT aligned',
    time: '9:00 am – 12:00 pm',
    weekday: 'Saturdays',
    academyHours: '3 hours, one Saturday morning a week'
  };

  /* ── At a glance ────────────────────────────────────────────────────────
     The four answers an impatient visitor needs before they scroll: how much,
     when, where, and for whom. Home renders this as one strip directly under
     the hero, so nothing here may be more than a dozen words.
     `venue` is the short form; `school.address` is the full postal address.
     ──────────────────────────────────────────────────────────────────── */
  const atAGlance = {
    price: '₱4,420 / term', // overwritten at runtime when the early bird closes
    when: 'Sat · 9–12nn',
    venue: 'Baguio · Holy Ghost',
    who: 'Grades 4–10'
  };

  /* ── Refund policy ──────────────────────────────────────────────────────
     Two numbers, one place. `lastCoveredSession` is the last meeting a
     withdrawal can still be refunded from: withdrawing *before the 3rd
     session* (i.e. after sessions 1 or 2) qualifies; on or after the 3rd
     session it does not. `refundPercent` is what comes back — half the
     tuition, because the missed seats still carry the term's fixed costs.
     Change either number here and every screen, email and FAQ follows.
     ──────────────────────────────────────────────────────────────────── */
  const refund = {
    title: 'Refund policy',
    lastCoveredSession: 2, // sessions 1 and 2 — "before the 3rd session"
    refundPercent: 50,
    headline: '50% refund before the 3rd session',
    /* The one scannable rule (R35): three bullets, bold triggers, the same
       words on Fees, in the Help FAQ and above the consent line. */
    bullets: [
      {
        t: 'Before Session 3',
        b: '50% tuition refund — withdraw in writing during the first two Saturdays and half your tuition comes back (recomputed at ₱650/session regular rate, promo discounts waived; Test Drive less the ₱350 non-refundable admin slot fee).'
      },
      {
        t: 'On or after Session 3',
        b: 'Non-refundable — it covers the committed term studio & materials costs.'
      },
      {
        t: 'Zero upfront charge here',
        b: 'A registrar (Noelle Quitos or Jofel Valencia) confirms your seat by phone and email (horizonenrollments.csda@gmail.com) before any payment is due.'
      }
    ],
    short:
      'Withdraw before the 3rd session and we refund 50% of the tuition paid. ' +
      'From the 3rd session onward, the term is non-refundable.',
    body:
      'Refunds are only allowed before the 3rd session, and cover 50% of the tuition paid. The ' +
      'remaining 50% covers the costs already committed for the term — trainers, materials and ' +
      'the classroom — which do not fall when a few seats empty. Any promotional discount is ' +
      'waived and the tuition is recomputed at the ₱650 per-session base rate before the 50% is ' +
      'applied. From the 3rd session onward, no refund is due. The ₱1,000 First-Session Test ' +
      'Drive follows the same rule, less the non-refundable ₱350 administrative slot fee.',
    long:
      'Refunds are only allowed before the 3rd session, and 50% of the tuition paid is returned. ' +
      'Withdraw in writing — by phone, email or Messenger. Tuition is recomputed at the ₱650 ' +
      'per-session base rate with any promotional discount waived, and half of that figure is ' +
      'refunded. The other half is retained to cover the operational costs already incurred for ' +
      'the term, which do not shrink with the class. On or after the 3rd session, no refund is ' +
      'due. Test Drive reservations follow the same rule, less the non-refundable ₱350 ' +
      'administrative slot fee.',
    claim:
      'To request a refund, call 0956 5977 279 (Noelle Quitos) or 0925 787 4791 (Jofel Valencia), or message us on Messenger.',
    processingDays: 14
  };

  /* ── Sessions, per term ─────────────────────────────────────────────── */
  const sessionsPerTerm = 8;

  /* ── Term calendar ──────────────────────────────────────────────────────
     `first` is the advertised first Saturday. The app walks forward one
     week at a time, skips public holidays, and honours the mid-term break
     so that every term lands on exactly 8 real class dates — the same
     8 dates printed on the posters.
     ──────────────────────────────────────────────────────────────────── */
  const holidays = {
    '2027-01-01': "New Year's Day",
    '2027-02-25': 'EDSA People Power Revolution',
    '2027-04-01': 'Maundy Thursday',
    '2027-04-02': 'Good Friday',
    '2027-04-03': 'Black Saturday',
    '2027-05-01': 'Labor Day',
    '2027-06-12': 'Independence Day',
    '2027-08-21': 'Ninoy Aquino Day',
    '2027-08-30': 'National Heroes Day',
    '2027-11-01': "All Saints' Day",
    '2027-11-30': 'Bonifacio Day',
    '2027-12-25': 'Christmas Day',
    '2027-12-30': 'Rizal Day'
  };

  const terms = [
    {
      n: 1,
      title: 'Creative Writing',
      kicker: '(Communicate)',
      output: 'Zines & Journals',
      dates: 'Jan 9 – Mar 6, 2027',
      first: '2027-01-09',
      breaks: ['2027-02-27'], // mid-term break — session 8 moves to Mar 6
      /* The day this term opened for enrollment. Every other term inherits
         its publication date from the previous term's closing day, so only
         Term 1 needs to say so. Flip this and the early bird, the notice and
         the enroll button all follow. */
      publishedOn: '2026-11-01',
      /* Pinned rather than computed because it was already advertised, and
         now extended once to 2027-01-03 — six days before the first session.
         From Term 2 onward the early bird is 15 days from publication. */
      earlyBirdUntil: '2027-01-03',
      status: 'Now enrolling',
      color: 'berry',
      accent: '#990340',
      image: '/assets/term-1.webp',
      thumb: '/assets/term-1-320.webp', // 320w for the 58px home row
      wide: '/assets/term-1-wide.webp', // 960x592 for the pushed term band
      focus: 'center 34%', // student at the desk, ring light above
      blurb:
        'Find your voice on paper: write real stories, keep an illustrated journal, and ' +
        'finish the term with a zine you made by hand.',
      bullets: ['Creative Writing', 'Illustrated Journaling', 'Zines'],
      outline: [
        {
          topic: 'Finding Your Voice',
          work: 'Reading like a writer — what makes a line ring true. Free-writing warm-ups and a writer’s notebook you keep all term.'
        },
        {
          topic: 'The Shape of a Story',
          work: 'Beginning, muddle and end. Turning a small true moment into a scene with a character who wants something.'
        },
        {
          topic: 'Characters Who Breathe',
          work: 'Character sketches: what they want, what they fear, what is in their pocket. Writing dialogue that sounds like a person.'
        },
        {
          topic: 'Setting in Five Senses',
          work: 'Drafting a Baguio street you know by heart without naming it — sound, smell, weather, texture.'
        },
        {
          topic: 'Illustrated Journaling',
          work: 'Sketch notes, margins, maps and stamps — turning a page into a record instead of a report.'
        },
        {
          topic: 'Poems & Micro-Fiction',
          work: 'Short forms for big feelings. Editing 100 words down to 60 without losing the heart of it.'
        },
        {
          topic: 'Editing Without Fear',
          work: 'Revision as another draft, not a punishment. Peer reads, cut-up editing and one honest compliment each.'
        },
        {
          topic: 'Zine Making & Reading Night',
          work: 'Fold, staple and hand-bind the term’s writing into a finished zine, then read aloud to the class.'
        }
      ]
    },
    {
      n: 2,
      title: 'Illustration',
      kicker: '(Create It!)',
      output: 'The Gallery',
      dates: 'Mar 13 – May 15, 2027',
      first: '2027-03-13',
      breaks: ['2027-04-03'],
      status: 'Coming soon',
      color: 'ember',
      accent: '#b3400a',
      image: '/assets/term-2.webp',
      thumb: '/assets/term-2-320.webp', // 320w for the 58px home row
      wide: '/assets/term-2-wide.webp', // 960x592 for the pushed term band
      focus: 'center 18%', // keep the painted portraits on the screen
      blurb:
        'Learn to paint: colour theory that actually helps, brush control, and a small body of ' +
        'work that hangs together — then show it in the class gallery.',
      bullets: ['Pintura · Traditional Painting', 'Painting Sessions', 'Digital Painting'],
      outline: [
        {
          topic: 'Seeing Before Drawing',
          work: 'Value, shape and proportion. Sketching warm-ups that train the eye before the hand.'
        },
        {
          topic: 'Colour That Works',
          work: 'Mixing from a small palette, warm against cool, and why three colours beat thirty.'
        },
        {
          topic: 'Traditional Beginnings',
          work: 'Pintura fundamentals: wash, layering, dry brush and knowing when to stop.'
        },
        {
          topic: 'Light, Shadow & Mood',
          work: 'One light source, one mood. Painting a still life twice — morning and evening.'
        },
        {
          topic: 'From Paper to Pixels',
          work: 'Into the drawing tablet: layers, brushes, pressure, and translating a sketch you already like.'
        },
        {
          topic: 'Digital Painting Studio',
          work: 'A long, quiet session. Roughs to a finished digital piece with guided check-ins.'
        },
        {
          topic: 'Composition & Framing',
          work: 'Where to put the subject, how much air to leave, and framing work as a set rather than one-offs.'
        },
        {
          topic: 'The Gallery',
          work: 'Mount, hang and title the term’s work. Families are invited to walk the class gallery.'
        }
      ]
    },
    {
      n: 3,
      title: 'Bookreative!',
      kicker: '(Tell The Story)',
      output: 'Story Bible',
      dates: 'May 22 – Jul 17, 2027',
      first: '2027-05-22',
      breaks: ['2027-06-12'],
      status: 'Coming soon',
      color: 'amber',
      accent: '#a46104',
      image: '/assets/term-3.webp',
      thumb: '/assets/term-3-320.webp', // 320w for the 58px home row
      wide: '/assets/term-3-wide.webp', // 960x592 for the pushed term band
      focus: 'center 30%', // author and illustrator under the cover art
      blurb:
        'Build a world and the book that holds it: characters, environments, sequential art, ' +
        'and a story bible you can keep writing into.',
      bullets: ['Character Sheets', 'Environment Design', 'Sequential Art / Comics'],
      outline: [
        {
          topic: 'What a Story Bible Is',
          work: 'The document behind the book. Looking at real bibles, sketchbooks and world notes.'
        },
        {
          topic: 'Character Sheets',
          work: 'Front, side and back. Costume, silhouette and the one detail readers will remember.'
        },
        {
          topic: 'Environment Design',
          work: 'Building a place that explains its people — a room, a market, a pine ridge.'
        },
        {
          topic: 'Storyboarding',
          work: 'Thumbnails, shot sizes and page turns. Planning eight pages before drawing one.'
        },
        {
          topic: 'Panels & Pacing',
          work: 'Sequential art: gutters, beats, silence and the punchline panel.'
        },
        {
          topic: 'Sequential Art Studio',
          work: 'A long session pencilling a full short comic from the storyboard.'
        },
        {
          topic: 'Lettering & Cover',
          work: 'Hand lettering, speech balloons, and designing a cover that earns a second look.'
        },
        {
          topic: 'Story Bible Assembly',
          work: 'Gather characters, world, comic and cover into one bound story bible. Story circle read-aloud.'
        }
      ]
    },
    {
      n: 4,
      title: 'Graphic Design',
      kicker: '(Bring It To Life!)',
      output: 'GRADSHOW!',
      dates: 'Jul 24 – Sept 18, 2027',
      first: '2027-07-24',
      breaks: ['2027-08-21'],
      status: 'Coming soon',
      color: 'teal',
      accent: '#0d7c8c',
      image: '/assets/term-4.webp',
      thumb: '/assets/term-4-320.webp', // 320w for the 58px home row
      wide: '/assets/term-4-wide.webp', // 960x592 for the pushed term band
      focus: 'center 42%', // presenter and the brand deck on screen
      blurb:
        'Design it for real: layouts, type and covers, then bring the whole year together in a ' +
        'graduation show your family is invited to.',
      bullets: ['Digital Layouts', 'Book Cover Design'],
      outline: [
        {
          topic: 'Design Thinking',
          work: 'Who is this for, and what should they feel? Research, moodboards and one clear idea.'
        },
        {
          topic: 'Type & Hierarchy',
          work: 'Choosing two fonts and using them well. Size, weight, spacing and the order eyes read.'
        },
        {
          topic: 'Digital Layouts',
          work: 'Grids, margins and white space in the design software. Laying out a two-page spread.'
        },
        {
          topic: 'Book Cover Design',
          work: 'A cover has one job. Three rough covers for the same story, then choosing one.'
        },
        {
          topic: 'Colour & Brand',
          work: 'Palettes, contrast and consistency across a cover, a poster and a social post.'
        },
        {
          topic: 'Print & Production',
          work: 'Bleed, safe margins, resolution and export — the unglamorous things that make print work.'
        },
        {
          topic: 'Portfolio Prep',
          work: 'Choosing the eight strongest pieces from four terms and writing a short artist statement.'
        },
        {
          topic: 'GRADSHOW!',
          work: 'Set up, hang and open the year-end grad show. Certificates, families and a proper send-off.'
        }
      ]
    }
  ];

  /* ── Fees ───────────────────────────────────────────────────────────────
     Base rate is per session. A single term is 8 sessions.
     Bundles are quoted as a flat price for the whole package, which is what
     the posters advertise — the maths of each is spelled out so the app can
     show the saving honestly instead of trusting a typed number.
     ──────────────────────────────────────────────────────────────────── */
  const fees = {
    currency: '₱',
    basePerSession: 650,
    singleTerm: 5200,
    payAsYouGoPerSession: 650, // "Regular Walk-In"
    firstSessionTestDrive: 1000, // refundable / deductible reservation
    administrativeFee: 350, // non-refundable part of the test drive
    earlyBird: {
      label: 'Early Bird',
      percent: 15,
      price: 4420,
      regular: 5200,
      save: 780,
      deadline: '2027-01-03',
      deadlineLabel: 'January 3, 2027',
      note: 'Limited slots! Must enroll and pay on or before January 3, 2027.'
    },
    twoTermCombo: {
      label: '2-Term Combo',
      percent: 12.5,
      price: 9100,
      regular: 10400,
      save: 1300,
      terms: 2,
      sessions: 16
    },
    fullYear: {
      label: 'Full-Year Journey',
      price: 17000,
      regular: 20800,
      save: 3800,
      terms: 4,
      sessions: 32
    },
    sibling: {
      label: 'Sibling Bundle',
      percent: 10,
      note: '10% OFF on the 2nd child’s Single-Term enrollment.'
    },
    legacy: {
      label: 'CSDA Legacy Bundle',
      percent: 20,
      twoTerms: 8320,
      fourTerms: 16640,
      note:
        'Exclusive to students with a sibling or immediate family member who previously ' +
        'enrolled in CSDA (minimum 2-term enrollment).'
    },
    friendWalkIn: {
      homeschooler: 500,
      friend: 650,
      note:
        '₱500 for the homeschooler + ₱650 for a non-homeschooler friend attending on the same day.'
    }
  };

  /* ── Promo terms, as printed on page 3 ───────────────────────────────── */
  const promoTerms = [
    {
      title: 'Non-Stackable Promos',
      body: 'All discounts and promos are non-stackable (one promo per student).'
    },
    {
      title: 'Walk-in Slots',
      body: 'Walk-in slots are limited per Saturday and prioritized after full-term enrollees.'
    },
    {
      title: 'Reservation Policy',
      body:
        'If a student opts not to continue after Session 1, ₱650 covers the attended session and ' +
        '₱350 serves as a non-refundable administrative slot fee.'
    },
    {
      title: 'Refund Policy',
      body: refund.body
    },
    {
      title: 'Attendance & Missed Sessions',
      body:
        'Students are strongly encouraged to refrain from absences to stay on track with their ' +
        'term output.'
    },
    {
      title: 'Trainer Rotation',
      body:
        'Trainers may rotate or shuffle from time to time depending on the specific topic or ' +
        'skill tackled in each session.'
    }
  ];

  /* ── How to pay ─────────────────────────────────────────────────────────
     Shown in the confirmation email and on the Fees screen. Deliberately
     placed AFTER the "a registrar will call" step, because a parent must
     never deposit money against an unverified seat.
     ──────────────────────────────────────────────────────────────────── */
  const payment = {
    bank: {
      name: 'Security Bank Corporation',
      accountName: 'Cordillera School of Digital Arts, Inc.',
      accountNumber: '0000007820893'
    },
    /* The standing instruction, in the order it should be obeyed.
       `email` and `site` differ only in the last step: one says "reply to this
       email", the other "email it to us" — the same instruction cannot be
       written for both places. */
    steps: [
      'Call the registrar — Noelle Quitos on 0956 5977 279, or Jofel Valencia on 0925 787 4791.',
      'Confirm the student, the term and the exact amount with them.',
      'Only then deposit or transfer to the CSDA account below.',
      'Screenshot the deposit slip or the bank transfer receipt.',
      'Reply to this email with that screenshot attached, so the payment can be matched to the seat.'
    ],
    /* The five-step order, in the words a parent scans rather than reads.
       It sits above the collapsed "How to pay" panel so the sequence is
       visible without opening it — the panel stays collapsed because someone
       reading prices wants the total first, not the bank details. Every
       label must match its step: check.js §22 fails if the counts differ. */
    stepsFlow: ['Call', 'Confirm', 'Pay', 'Screenshot', 'Reply'],
    stepsSite: [
      'Call the registrar — Noelle Quitos on 0956 5977 279, or Jofel Valencia on 0925 787 4791.',
      'Confirm the student, the term and the exact amount with them.',
      'Only then deposit or transfer to the CSDA account below.',
      'Screenshot the deposit slip or the bank transfer receipt.',
      'Email that screenshot to us — the addresses are below — quoting your reference if you have one, so the payment is matched to the seat.'
    ],
    warning:
      'Do not send money before you have spoken to a registrar. A seat is not verified until that call happens, and CSDA will never ask you to deposit to a personal account.'
  };

  /* ── Where the student goes ─────────────────────────────────────────────
     The standing resources that go out with every enrollment confirmation:
     the class link, the software to install, the class Drive folder, the
     Discord invite.

     FIVE OF THESE ARE DELIBERATELY EMPTY. Set a value and it appears in the
     email automatically; leave it `''` and the email says "sent by your
     registrar" instead of printing a dead link. Never ship a placeholder URL.
     ──────────────────────────────────────────────────────────────────── */
  const resources = {
    /* Video-call link for the live Saturday session. Empty means the email
       says "sent by your registrar" rather than printing a dead button. */
    classLink: '',
    /* Software the student needs installed before session 1. */
    software: '',
    /* The shared Drive folder for handouts and finished work. */
    drive: '',
    /* The class Discord server. Emailed as /go/discord, not this raw URL, so
       the invite can be revoked or replaced without editing sent mail. */
    discord: 'https://discord.gg/auw6AT5pXV',
    /* Absence reports come back to the same inbox as enrollments. */
    absenceEmail: ''
  };

  /* ── Contact & promises ──────────────────────────────────────────────── */
  const facts = [
    'Nothing is charged on this page — enrollment is confirmed by email and by a phone call.',
    'Every payment is receipted by CSDA.',
    'Simultaneous face-to-face classes for Juniors and Teens in one morning drop-off.',
    'A session that falls on a public holiday is cancelled and the term shifts a week later.'
  ];

  return {
    school,
    site,
    program,
    atAGlance,
    refund,
    sessionsPerTerm,
    holidays,
    terms,
    fees,
    promoTerms,
    resources,
    payment,
    facts,
    /* Convenience: the term that is currently open (falls back to Term 1). */
    get activeTerm() {
      return terms.find((t) => t.open) || terms[0];
    }
  };
});
