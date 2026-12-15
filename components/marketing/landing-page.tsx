"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"

import { submitContactMessageAction } from "@/app/contact-actions"
import { AWARDEES } from "@/components/marketing/awardees-data"
import { EXHIBITORS } from "@/components/marketing/exhibitors-data"
import { PARTNERS } from "@/components/marketing/partners-data"
import { Reveal } from "@/components/marketing/reveal"
import { SiteHeader } from "@/components/marketing/site-header"
import { SpeakerBio } from "@/components/marketing/speaker-bio"
import { ELIGIBLE_SUBTHEMES, SPEAKERS } from "@/components/marketing/speakers-data"
import { SUBCOMMITTEE_NAMES } from "@/lib/subcommittees"

import "./landing.css"

const BANNER_DISMISS_KEY = "asm-2026-urgency-banner-dismissed-aug22"
const FINAL_BANNER_DISMISS_KEY = "asm-2026-urgency-banner-dismissed-nov9"
const SECRETARIAT_EMAIL = "asmnigeriaonehealth@gmail.com"
const CONFERENCE_DATE = new Date("2026-11-22T09:00:00+01:00").getTime()
// Once past this, the hero and ticker switch from "come register" to
// "thank you" mode -- found the hero still showing a countdown frozen at
// 00:00:00:00 and "Register Now" for an event that had already happened,
// since nothing here was ever conditioned on the conference being over.
const CONFERENCE_END_DATE = new Date("2026-11-25T23:59:59+01:00").getTime()
const EARLY_DEADLINE = new Date("2026-08-30T22:59:59+00:00").getTime()
// Matches conferences.late_submission_deadline -- the hard deadline, after
// which abstract submission closes entirely. Once EARLY_DEADLINE has passed
// this takes over as the banner/badge shown, so the site's own urgency
// messaging never silently goes quiet during the week that matters most.
// Extended from Nov 2 to Nov 9, 2026 -- review_deadline/decision_date in
// the conferences table (and every review_assignments.due_date tied to the
// old review_deadline) moved out to match, keeping the same buffer before
// the review and decision cycle as before rather than compressing it.
const FINAL_DEADLINE = new Date("2026-11-09T22:59:59+00:00").getTime()
// Must match REGISTRATION_PERIOD_CUTOFF in lib/registration-fees.ts exactly
// -- kept as its own constant rather than imported, per this file's existing
// "stays fully static" convention (see that file's own comment), the same
// way EARLY_DEADLINE/FINAL_DEADLINE above are local constants too.
const REGISTRATION_CUTOFF = new Date("2026-10-22T23:59:59+01:00").getTime()

function pad(n: number) {
  return String(Math.max(0, n)).padStart(2, "0")
}

function splitCountdown(msRemaining: number) {
  const ms = Math.max(0, msRemaining)
  return {
    d: pad(Math.floor(ms / 86400000)),
    h: pad(Math.floor((ms % 86400000) / 3600000)),
    m: pad(Math.floor((ms % 3600000) / 60000)),
    s: pad(Math.floor((ms % 60000) / 1000)),
  }
}

// This page is statically generated, so "now" at build time and "now" at
// page load can be hours or days apart -- computing the countdown in the
// initial state (which also runs during SSR) would make the server-rendered
// digits mismatch whatever the client renders on hydration. Starting from
// this placeholder (matching the original static site's own "--" loading
// state) keeps server and client output identical, and the real numbers
// land a moment later via the client-only useEffect below.
const PENDING_COUNTDOWN = { d: "--", h: "--", m: "--", s: "--" }

// Both deadline items below are intentionally hardcoded (not computed),
// matching the rest of this file's existing dates -- but that means they
// need updating by hand once each deadline passes, same as every other
// date on this page. Found stale during review: the early submission and
// early-bird registration items were still showing dates that had already
// passed, in an always-visible ticker at the top of the homepage.
const TICKER_ITEMS = [
  "✈️ Professor KIT Eniola Travel Grant is open for early-career microbiologists: enquire today",
  "🚨 Final Abstract Deadline: November 9, 2026, closing soon",
  "💳 Late Registration is now open",
  "🌐 Hybrid Conference: attend in person in Abuja or join online",
  "🇳🇬 Maiden American Society for Microbiology Nigeria Conference · 22–25 November 2026, Abuja",
]

// Shown once CONFERENCE_END_DATE has passed, in place of TICKER_ITEMS above.
const TICKER_ITEMS_POST_EVENT = [
  "🙏 Thank you for making ASM Nigeria 2026 a success",
  "🎓 Download your Certificate of Participation, Presentation, Workshop or Volunteer Service",
  "🧾 Download your official payment receipt",
  "📝 Share your feedback: it takes 2 minutes and shapes next year's conference",
  "🇳🇬 First ASM Nigeria Conference · 22–25 November 2026, Abuja",
]

const WHY_CARDS = [
  { icon: "🔬", accent: "wi-red", title: "World-Class Science", desc: "Keynote lectures, plenary sessions, oral and poster presentations delivering cutting-edge microbiology research." },
  { icon: "🤝", accent: "wi-blue", title: "Network Across Sectors", desc: "Connect with microbiologists, clinicians, vets, environmental scientists, policymakers and industry leaders under one roof." },
  { icon: "🌍", accent: "wi-gold", title: "One Health Framework", desc: "Experience Africa's first conference fully built around the One Health paradigm: human, animal, and environment together." },
  { icon: "🎓", accent: "wi-red", title: "Student & ECR Focus", desc: "Dedicated mentorship sessions, early-career researcher support, and pre- and post-conference hands-on workshops for skills development." },
  { icon: "📢", accent: "wi-blue", title: "Policy Dialogue", desc: "Shape Nigeria's science policy through evidence-based discussions with government stakeholders and industry leaders." },
  { icon: "💡", accent: "wi-gold", title: "AI & Innovation", desc: "Explore how biotechnology and artificial intelligence are revolutionising sustainable microbiology in Africa and beyond." },
]

const PARTNER_BENEFITS = [
  { icon: "🎯", accent: "wi-red", title: "Brand Visibility", desc: "Logo and brand placement across the venue, programme, and digital materials in front of a national scientific audience." },
  { icon: "🤝", accent: "wi-blue", title: "Direct Networking", desc: "Exhibition space and direct access to researchers, clinicians, students, and decision-makers attending the conference." },
  { icon: "🎤", accent: "wi-gold", title: "Thought Leadership", desc: "Speaking and panel opportunities to position your organization at the center of One Health conversations in Nigeria." },
  { icon: "🌱", accent: "wi-red", title: "CSR & Community Impact", desc: "Support mentorship, student attendance, and scientific capacity-building as part of your organization's community impact." },
]

const THEMES = [
  {
    num: 1,
    bg: "var(--red)",
    title: "Combating Antimicrobial Resistance through One Health Approaches",
    desc: "Antimicrobial resistance remains one of the most urgent threats to global health, cutting across human medicine, veterinary practice, agriculture, and the environment. This subtheme invites contributions on AMR surveillance and stewardship, novel antimicrobials and diagnostics, and the environmental and food-chain reservoirs that sustain resistance, with particular attention to integrated, cross-sectoral strategies for containment.",
    topics: [
      "AMR surveillance",
      "Antimicrobial stewardship",
      "Novel antimicrobials and diagnostics",
      "Environmental reservoirs of resistance",
      "Antimicrobial resistance along the food chain",
      "One Health approaches to AMR in agriculture",
      "Veterinary antibiotic use and food safety",
    ],
  },
  {
    num: 2,
    bg: null,
    title: "Emerging and Re-emerging Infectious Diseases: Preparedness, Surveillance and Response",
    desc: "As zoonotic spillover and outbreak risk intensify globally, this sub-theme focuses on the science and systems needed for early detection and rapid response. Topics include genomic epidemiology, public health microbiology, laboratory strengthening, wastewater-based surveillance, and WASH interventions that build community-level resilience against infectious threats.",
    topics: [
      "Outbreak preparedness",
      "Zoonotic diseases",
      "Genomic epidemiology",
      "Public health microbiology",
      "Laboratory strengthening",
      "Wastewater surveillance for public health and disease monitoring",
      "WASH interventions for sustainable communities",
    ],
  },
  {
    num: 3,
    bg: "rgba(255,255,255,.15)",
    title: "From Lab to Landscape: Translating Microbial Science into Resilient One Health Systems and Governance",
    desc: "Laboratory discovery only delivers public value when it is translated into policy, regulation, and ecological stewardship. This sub-theme welcomes work on science-to-policy translation and One Health governance frameworks, alongside research treating soil, water, and gut microbiomes as shared infrastructure whose resilience underpins both ecosystem stability and human/animal health outcomes.",
    topics: [
      "Science-to-policy translation and evidence-based One Health governance",
      "Soil, water, and gut microbiomes as shared ecological infrastructure",
      "Cross-sectoral regulatory frameworks linking environmental and human/animal health",
      "Microbiome resilience as an indicator of ecosystem and public health stability",
      "Policy instruments for protecting environmental microbial reservoirs",
      "Multisectoral coordination mechanisms (human, animal, environmental sectors)",
    ],
  },
  {
    num: 4,
    bg: "var(--red)",
    title: "Innovation, Biotechnology and Artificial Intelligence for Sustainable Microbiology",
    desc: "Emerging technologies are reshaping how microbial science is discovered, diagnosed, and deployed. This sub-theme covers AI and big-data applications in microbiology and food/environmental safety, synthetic biology and biotechnology, precision medicine and genomics, and innovations that advance progress toward the Sustainable Development Goals.",
    topics: [
      "AI in microbial sciences and diagnostics",
      "Biotechnology and synthetic biology",
      "Environmental and industrial microbiology",
      "Precision medicine and genomics",
      "Digital health and bioinformatics",
      "Artificial intelligence and big data in food and environmental microbiology",
      "Microbial innovations for achieving the Sustainable Development Goals",
    ],
  },
  {
    num: 5,
    bg: null,
    title: "Building the Next Generation of Microbial Scientists through Mentorship, Research and Scientific Leadership for One Health Sustainability",
    desc: "A sustainable One Health agenda depends on a well-supported pipeline of scientists equipped to lead across disciplines and sectors. This sub-theme addresses scientific writing and publishing, career development, entrepreneurship, and industry–academia partnerships, with emphasis on mentorship structures that nurture early-career microbiologists.",
    topics: [
      "Scientific writing and publishing",
      "Career development",
      "Entrepreneurship and innovation",
      "Industry–academia partnerships",
      "Student and early-career microbiologist development",
    ],
  },
]

const PROGRAMME_DAYS = [
  { header: "pd-h-blue", label: "Day 1", date: "Nov 22", items: [
    { time: "Morning", text: "Pre-Conference Hands-On Workshop (₦8,000, also covers the Post-Conference workshop)" },
    { time: "Afternoon", text: "Conference Registration & Welcome" },
  ], note: "Sunday: no plenary or scientific sessions. Only the pre-conference workshop and early registration desk are open; other attendees should plan to arrive from Nov 23." },
  { header: "pd-h-red", label: "Day 2", date: "Nov 23", items: [
    { time: "Morning", text: "Opening Ceremony & Keynote Address" },
    { time: "Late Morning", text: "Plenary Sessions: AMR & Infectious Disease" },
    { time: "Afternoon", text: "Scientific Presentations (Oral)" },
    { time: "Evening", text: "Networking Reception" },
  ] },
  { header: "pd-h-gold", label: "Day 3", date: "Nov 24", items: [
    { time: "Morning", text: "Plenary Sessions: AI & Governance" },
    { time: "Afternoon", text: "Poster Presentations & Policy Dialogue" },
    { time: "Evening", text: "Cocktail" },
  ] },
  { header: "pd-h-dark", label: "Day 4", date: "Nov 25", items: [
    { time: "Morning", text: "Next-Gen Scientists Forum & Mentorship" },
    { time: "Afternoon", text: "Closing Plenary & Resolutions" },
    { time: "Late Afternoon", text: "Post-Conference Hands-On Workshop (included with the workshop add-on)" },
    { time: "Evening", text: "Closing Ceremony" },
  ] },
]

const EARLY_FEES = [
  { cat: "ASM Members", amt: "₦25,000" },
  { cat: "Non-Members", amt: "₦30,000" },
  { cat: "Postgraduate Students", amt: "₦15,000" },
  { cat: "Undergraduate Students", amt: "₦5,000", highlight: true },
  { cat: "International Participants", amt: "$50 USD" },
  { cat: "Online Participants (Local)", amt: "₦25,000" },
  { cat: "Online Participants (Foreign)", amt: "$25 USD" },
  { cat: "Foreign Corporate Bodies", amt: "$150 USD" },
  { cat: "Abstract Submission Fee", amt: "₦3,000", accent: true },
  { cat: "Pre & Post-Conference Hands-On Workshops", amt: "₦8,000" },
]

const LATE_FEES = [
  { cat: "ASM Members", amt: "₦30,000" },
  { cat: "Non-Members", amt: "₦35,000" },
  { cat: "Postgraduate Students", amt: "₦20,000" },
  { cat: "Undergraduate Students", amt: "₦8,000", highlight: true },
  { cat: "International Participants", amt: "$55 USD" },
  { cat: "Online Participants (Local)", amt: "₦30,000" },
  { cat: "Online Participants (Foreign)", amt: "$30 USD" },
  { cat: "Foreign Corporate Bodies", amt: "$155 USD" },
  { cat: "Pre & Post-Conference Hands-On Workshops", amt: "₦8,000", accent: true },
]

const ACCOMMODATIONS = [
  {
    header: "ac-h-blue", name: "SMA Fathers House",
    rows: [{ type: "Single Room", price: "₦15,000/night" }, { type: "Dormitory (up to 20)", price: "₦5,000/night" }],
    distance: "10–16 minutes (8–10km) to the conference venue",
  },
  {
    header: "ac-h-dark", name: "DRACC",
    rows: [
      { type: "Couple Single", price: "₦17,850" },
      { type: "Single Room", price: "₦15,750" },
      { type: "Double (sep. beds)", price: "₦21,000" },
      { type: "Standard", price: "₦26,250" },
      { type: "Suite", price: "₦31,500" },
      { type: "Dormitory (12)", price: "₦5,500" },
    ],
    distance: "12–20 minutes drive (9–11km) to the conference venue",
  },
  {
    header: "ac-h-red", name: "Best Budget Hotel",
    rows: [
      { type: "Deluxe Room", price: "₦25,000/night" },
      { type: "Executive Room", price: "₦35,000/night" },
      { type: "Suite", price: "₦45,000/night" },
    ],
    distance: "12–18 minutes (9–10km) to the conference venue",
  },
]

const AES_ROOMS = [
  { type: "Standard King", single: "₦70k", double: "₦80k" },
  { type: "Deluxe Studio", single: "₦80k", double: "₦90k" },
  { type: "Superior Suite", single: "₦120k", double: "₦130k" },
]

const FAQS = [
  { q: "Who can attend the ASM Nigeria Conference?", a: "The conference is open to microbiologists, researchers, clinicians, veterinarians, environmental scientists, public health professionals, students, policymakers, industry experts, and One Health stakeholders from Nigeria and beyond." },
  { q: "Can I attend online?", a: "Yes! The conference is hybrid. Local online participants pay ₦25,000 (early rate) and foreign online participants pay $25 USD. You'll receive a link to the virtual platform after registration is confirmed." },
  { q: "What is the abstract submission fee and what does it cover?", a: <>The abstract processing fee is ₦3,000 (or $5 USD). This is separate from your conference registration fee. Payment should be made to the ASM Nigeria account at First Bank (2047664724) before or alongside your abstract submission via the <Link href="/register">official portal</Link>.</> },
  { q: "What is the difference between Early and Late registration?", a: "Early/Regular registration ran until October 22, 2026 at a lower rate (e.g., ASM Members ₦25,000 vs ₦30,000 late). After that date, Late registration rates apply right up to the conference." },
  { q: "What are the Pre and Post-Conference Hands-On Workshops?", a: <>These are additional paid sessions (₦8,000, one fee covers both) offering practical, skills-based training, particularly valuable for students and early-career researchers. The Pre-Conference Workshop runs November 22 and the Post-Conference Workshop runs November 25. Registering for the conference? Tick the workshop box on the conference registration form. Only want the workshop, or already registered for the conference without it? Use the <Link href="/register-workshop">separate workshop registration</Link>.</> },
  { q: "How do I confirm my payment was received?", a: <>After making your bank transfer to First Bank (Acc: 2047664724, ASM Nigeria), attach your receipt when you register or submit your abstract. No separate email is needed. The admin confirms it from your account within 2–3 working days.</> },
  { q: "Can I submit more than one abstract?", a: "Yes, you may submit multiple abstracts. Each abstract requires a separate processing fee of ₦3,000. Each submission must meet all guidelines and address one or two of the five stated sub-themes." },
]

// Proposed subcommittee membership and terms of reference, as supplied by
// the organizing committee. One TOR is intentionally omitted below (Finance
// and Budget) -- the source document repeats the Scientific Programme
// Committee's TOR there verbatim, which reads as a copy/paste error rather
// than this committee's actual mandate; flagged back rather than guessed at.
const SUBCOMMITTEES = [
  {
    name: SUBCOMMITTEE_NAMES[0],
    members: [
      { position: "Chairman", name: "Prof. Nura Muhammad Sani", institution: "Federal University Dutse" },
      { position: "Secretary", name: "Dr. Stephen Dare Oloninefa", institution: "Kogi State University, Kabba" },
      { position: "Member", name: "Prof. Maureen Okwu", institution: "Igbinedion University, Benin" },
      { position: "Member", name: "Dr. Onyinyechi N. Akomah-Abadaike", institution: "University of Port Harcourt" },
      { position: "Member", name: "Dr. Gloria Ezeagu", institution: "Nile University Abuja" },
      { position: "Member", name: "Dr. Constance Ezemba", institution: "California" },
      { position: "Member", name: "Dr. Amaka Olivia Obianom", institution: "Nnamdi Azikiwe University, Awka" },
      { position: "Member", name: "Dr. Ndidiamaka Daniella Ugo-Nkwoala", institution: "Clipstone Research Consulting" },
      { position: "Member", name: "Dr. Abumhere Samuel Aziegbemhin", institution: "University of Benin" },
    ],
    tor: [
      "Develop the scientific programme in line with the conference theme and objectives.",
      "Identify and recommend keynote speakers, plenary speakers, panelists, and moderators.",
      "Develop guidelines for abstract submission, review, and acceptance.",
      "Coordinate the review and selection of abstracts, papers, posters, and presentations.",
      "Prepare the conference schedule, including plenary, parallel, and special sessions.",
      "Coordinate awards, recognitions, and scientific competitions where applicable.",
      "Liaise with invited speakers and resource persons regarding presentation requirements.",
      "Ensure the scientific quality and relevance of conference content.",
    ],
  },
  {
    name: SUBCOMMITTEE_NAMES[1],
    members: [
      { position: "Chairman", name: "Dr. Sylvia O. Anyadoh-Nwadike", institution: "ASM Nigeria Ambassador/Convener" },
      { position: "Secretary", name: "Dr. Ndidiamaka Daniella Ugo-Nkwoala", institution: "Clipstone Research Consulting" },
      { position: "Member", name: "Prof. Braide Wesley", institution: "FUTO" },
      { position: "Member", name: "Dr. Daniel Makolo", institution: "Baze University Abuja" },
      { position: "Member", name: "Dr. Abumhere Samuel Aziegbemhin", institution: "University of Benin" },
      { position: "Member", name: "Mercy Abosede Olaniyi", institution: "NIHORT" },
    ],
    tor: null,
  },
  {
    name: SUBCOMMITTEE_NAMES[2],
    members: [
      { position: "Chairman", name: "Dr. Stephen Dare Oloninefa", institution: "Kogi State University" },
      { position: "Co-Chairman", name: "Dr. Abiodun Aransiola", institution: "University of Abuja" },
      { position: "Secretary", name: "Mr. Taiwo Joshua", institution: "Sightsavers Abuja" },
      { position: "Member", name: "Dr. Japhet Aisoni", institution: "NGO Abuja" },
      { position: "Member", name: "Dr. Gloria Ezeagu", institution: "Nile University Abuja" },
      { position: "Member", name: "Mercy Abosede Olaniyi", institution: "NIHORT Ibadan" },
      { position: "Member", name: "Dr. Constance Ezemba", institution: "California" },
      { position: "Member", name: "Dr. Amaka Olivia Obianom", institution: "Nnamdi Azikiwe University, Awka" },
      { position: "Member", name: "Mr. Musa Mujahid", institution: "FUDMA/Chigari Foundation" },
      { position: "Member", name: "Mrs. Martha Ikpeamanze", institution: "Abuja" },
      { position: "Member", name: "Miss Prisca Anyadoh", institution: "BusinessDay Newspaper, Abuja" },
    ],
    tor: [
      "Develop and implement a resource mobilization strategy for the conference.",
      "Identify prospective sponsors, donors, exhibitors, and partners.",
      "Prepare sponsorship packages and promotional materials.",
      "Engage corporate organizations, development partners, government agencies, and professional bodies for support.",
      "Negotiate sponsorship agreements and partnership arrangements.",
      "Maintain records of sponsorship commitments and donations.",
      "Ensure sponsors receive agreed visibility and benefits.",
      "Provide periodic reports on funds raised and sponsorship activities.",
    ],
  },
  {
    name: SUBCOMMITTEE_NAMES[3],
    members: [
      { position: "Chairman", name: "Prof. Maureen Okwu", institution: "Igbinedion University" },
      { position: "Member", name: "Miss Prisca Nwanyibuife Anyadoh", institution: "BusinessDay Newspaper, Abuja" },
      { position: "Secretary", name: "Mr. Halilu Hafiz", institution: "ATBUTH Bauchi" },
      { position: "Member", name: "Dr. Gloria Ezeagu", institution: "Nile University Abuja" },
      { position: "Member", name: "Dr. Japhet Erasmus Aisoni", institution: "Deep K.Tyagi Foundation International (DKT Nigeria), Abuja" },
      { position: "Member", name: "Dr. Onyinyechi N. Akomah-Abadaike", institution: "University of Port Harcourt" },
      { position: "Member", name: "Mr. Musa Mujahid", institution: "FUDMA/Chigari Foundation" },
      { position: "Member", name: "Mr. Ekene Hillary", institution: "FUTO" },
      { position: "Member", name: "Mercy Abosede Olaniyi", institution: "NIHORT" },
    ],
    tor: [
      "Develop and implement a comprehensive publicity and communication strategy.",
      "Create and disseminate conference promotional materials across various platforms.",
      "Manage the conference website and social media platforms.",
      "Coordinate media engagements, press releases, and public announcements.",
      "Promote conference participation among target audiences.",
      "Develop branding materials and ensure consistency in conference messaging.",
      "Coordinate media coverage before, during, and after the conference.",
      "Document conference highlights and prepare post-conference publicity reports.",
    ],
  },
  {
    name: SUBCOMMITTEE_NAMES[4],
    members: [
      { position: "Chairman", name: "Dr. Ngozika Okey-Ndeche", institution: "Veritas University Abuja" },
      { position: "Member", name: "Mr. Halilu Hafiz", institution: "ATBUTH Bauchi" },
      { position: "Member", name: "Mr. Omada Stephen", institution: "NOUN Abuja" },
      { position: "Member", name: "Prof. Emmanuel Agada", institution: "Veritas University" },
      { position: "Member", name: "Dr. Theresa Ozoude", institution: "Veritas University" },
      { position: "Member", name: "Anthonia Oyegue", institution: "Veritas University" },
      { position: "Member", name: "Mr. Anslem Maichiki", institution: "Veritas University" },
      { position: "Secretary", name: "Aodonengen Michael", institution: "Veritas University" },
    ],
    tor: [
      "Develop and manage the conference registration process.",
      "Coordinate participant registration, confirmation, and accreditation.",
      "Maintain an accurate database of conference participants.",
      "Manage registration inquiries and participant support services.",
      "Prepare registration materials, badges, certificates, and participant packs.",
      "Coordinate on-site registration and help desk services.",
      "Provide periodic registration statistics and reports.",
      "Ensure a seamless registration experience for all participants.",
    ],
  },
  {
    name: SUBCOMMITTEE_NAMES[5],
    members: [
      { position: "Chairman", name: "Mrs. Martha Ikpeamanze", institution: "Abuja" },
      { position: "Secretary", name: "Mrs. Precious Ishaku", institution: "Bingham University" },
      { position: "Member", name: "Dr. Gloria Ezeagu", institution: "Nile University Abuja" },
      { position: "Member", name: "Mr. Halilu Hafiz", institution: "ATBUTH Bauchi" },
      { position: "Member", name: "Mr. Taiwo Joshua", institution: "Sightsavers Abuja" },
      { position: "Member", name: "Dr. Ibangha Ini-Abasi", institution: "Baze University Abuja" },
    ],
    tor: [
      "Coordinate reception and hospitality arrangements for guests and participants.",
      "Develop and implement protocol procedures for dignitaries and special guests.",
      "Manage welcome, reception, and ceremonial activities.",
      "Coordinate refreshments, meals, and hospitality services during the conference.",
      "Ensure the comfort and welfare of conference guests.",
      "Address hospitality-related concerns promptly and professionally.",
    ],
  },
  {
    name: SUBCOMMITTEE_NAMES[6],
    members: [
      { position: "Chairman", name: "Dr. Gloria Ezeagu", institution: "Nile University Abuja" },
      { position: "Secretary", name: "Mr. Uchechukwu Mbonu", institution: "Nile University Abuja" },
      { position: "Member", name: "Dr. Abiodun Aransiola", institution: "University of Abuja" },
      { position: "Member", name: "Dr. Japhet Erasmus Aisoni", institution: "Deep K.Tyagi Foundation International (DKT Nigeria), Abuja" },
      { position: "Member", name: "Mr. Omada Stephen", institution: "NOUN Abuja" },
      { position: "Member", name: "Mr. Taiwo Joshua", institution: "Sightsavers Abuja" },
      { position: "Member", name: "Mr. Musa Mujahid", institution: "FUDMA/Chigari Foundation" },
      { position: "Member", name: "Mrs. Chinonso Ikpeamanze", institution: "Utako, Abuja" },
    ],
    tor: [
      "Coordinate venue preparation and physical arrangements for the conference.",
      "Ensure availability of furniture, equipment, signage, and conference materials.",
      "Coordinate transportation arrangements for conference activities.",
      "Arrange accommodation and welfare support for invited guests and speakers.",
      "Coordinate airport transfers and local transportation for designated guests.",
      "Supervise venue setup and breakdown activities.",
      "Liaise with vendors and service providers on logistical matters.",
      "Coordinate security, emergency response, and safety arrangements.",
      "Ensure uninterrupted logistical support throughout the conference.",
    ],
  },
  {
    name: SUBCOMMITTEE_NAMES[7],
    members: [
      { position: "Chairman", name: "Dr. Abiodun Aransiola", institution: "University of Abuja" },
      { position: "Secretary", name: "Mr. Taiwo Joshua", institution: "Sightsavers Abuja" },
      { position: "Member", name: "Dr. Abumhere Samuel Aziegbemhin", institution: "University of Benin" },
      { position: "Member", name: "Dr. Ibangha Ini-Abasi", institution: "Baze University Abuja" },
      { position: "Member", name: "Mr. Ekene Hillary", institution: "FUTO" },
      { position: "Member", name: "Mr. Uchechukwu Mbonu", institution: "Nile University Abuja" },
    ],
    tor: [
      "Provide technical support for all conference sessions and activities.",
      "Manage audiovisual equipment, projection systems, and sound systems.",
      "Coordinate virtual participation platforms where applicable.",
      "Ensure stable internet connectivity and ICT infrastructure.",
      "Support online abstract submission and registration systems.",
      "Troubleshoot technical issues before and during conference sessions.",
      "Coordinate recording, streaming, and archiving of conference proceedings where applicable.",
      "Ensure data security and proper management of digital conference resources.",
    ],
  },
  {
    name: SUBCOMMITTEE_NAMES[8],
    members: [
      { position: "Chairman", name: "Dr. Ibangha Ini-Abasi", institution: "Baze University Abuja" },
      { position: "Secretary", name: "Mr. Omada Stephen", institution: "NOUN Abuja" },
      { position: "Member", name: "Mr. Taiwo Joshua", institution: "Sightsavers Abuja" },
      { position: "Member", name: "Mr. Uchechukwu Mbonu", institution: "Nile University Abuja" },
      { position: "Member", name: "Miss Prisca Nwanyibuife Anyadoh", institution: "BusinessDay Newspaper, Abuja" },
      { position: "Member", name: "Mrs. Precious Ishaku", institution: "Bingham University, Karu" },
    ],
    tor: [
      "Recruit and screen conference volunteers.",
      "Assign volunteers to appropriate conference duties and locations.",
      "Organize orientation and training programmes for volunteers.",
      "Develop volunteer schedules and duty rosters.",
      "Supervise volunteer activities before, during, and after the conference.",
      "Ensure effective communication between volunteers and committee leadership.",
      "Address volunteer welfare, motivation, and performance issues.",
      "Prepare reports on volunteer engagement and contributions to the conference.",
    ],
  },
  {
    name: SUBCOMMITTEE_NAMES[9],
    members: [
      { position: "Chairman", name: "Miss Prisca Anyadoh", institution: "BusinessDay Newspaper, Abuja" },
      { position: "Member", name: "Dr. Japhet Erasmus Aisoni", institution: "Deep K.Tyagi Foundation International (DKT Nigeria), Abuja" },
      { position: "Secretary", name: "Mr. Ekene Hillary", institution: "FUTO" },
      { position: "Member", name: "Prof. Nura Muhammad Sani", institution: "Federal University Dutse" },
      { position: "Member", name: "Prof. Maureen Okwu", institution: "Igbinedion University" },
      { position: "Member", name: "Dr. Abiodun Aransiola", institution: "University of Abuja" },
      { position: "Member", name: "Dr. Stephen Dare Oloninefa", institution: "Kogi State University" },
      { position: "Member", name: "Dr. Amaka Olivia Obianom", institution: "Nnamdi Azikiwe University" },
      { position: "Member", name: "Dr. Constance Ezemba", institution: "California" },
      { position: "Member", name: "Dr. Onyinyechi N. Akomah-Abadaike", institution: "University of Port Harcourt" },
      { position: "Member", name: "Mrs. Precious Ishaku", institution: "Bingham University, Karu" },
      { position: "Member", name: "Mercy Abosede Olaniyi", institution: "NIHORT" },
      { position: "Partnership Liaison Executive", name: "Dr. Peter O. Nwadike", institution: "KNCV Nigeria, Abuja FCT" },
    ],
    tor: [
      "Identify and recruit exhibitors from academia, industry, government, and development organizations.",
      "Develop exhibition packages and guidelines.",
      "Coordinate exhibition space allocation and setup.",
      "Facilitate engagement between exhibitors and conference participants.",
      "Promote industry-academia partnerships through the exhibition platform.",
      "Coordinate exhibition logistics and support services.",
      "Ensure compliance with exhibition policies and standards.",
      "Prepare reports on exhibition participation and outcomes.",
    ],
  },
]

const COMMITTEE = [
  { initials: "BW", name: "Prof. Braide Wesley", role: "Chairman, Main Organizing Committee", tel: "+2348037100964", phone: "08037100964" },
  { initials: "DM", name: "Daniel Makolo, Ph.D.", role: "Chairman, Local Organizing Committee", tel: "+2347063576680", phone: "07063576680" },
  { initials: "MO", name: "Prof. Maureen Okwu", role: "Chairman, Publicity, Media & Communications", tel: "+2348024280225", phone: "08024280225" },
]

const SECRETARIAT = [
  { initials: "AA", name: "Abumhere S. Aziegbemhin, Ph.D.", role: "Secretary, Main Organising Committee", tel: "+2348067544546", phone: "08067544546" },
  { initials: "OS", name: "Omada Stephen", role: "Secretary, Local Organising Committee", tel: "+2348060777570", phone: "0806 077 7570" },
]

type ContactFormState = { name: string; email: string; subject: string; message: string; hpTrap: string }
const EMPTY_CONTACT_FORM: ContactFormState = { name: "", email: "", subject: "General Enquiry", message: "", hpTrap: "" }

export function LandingPage() {
  const [showBackToTop, setShowBackToTop] = useState(false)
  const [regTab, setRegTab] = useState<"early" | "late">("early")
  const [registrationClosed, setRegistrationClosed] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const [openCommittee, setOpenCommittee] = useState<number | null>(null)
  const [openTheme, setOpenTheme] = useState<number | null>(null)
  const [openSpeaker, setOpenSpeaker] = useState<number | null>(null)
  const [confCountdown, setConfCountdown] = useState(PENDING_COUNTDOWN)
  const [earlyCountdown, setEarlyCountdown] = useState(PENDING_COUNTDOWN)
  const [earlyExpired, setEarlyExpired] = useState(false)
  const [earlyDaysLeft, setEarlyDaysLeft] = useState<number | null>(null)
  const [finalCountdown, setFinalCountdown] = useState(PENDING_COUNTDOWN)
  const [finalExpired, setFinalExpired] = useState(false)
  const [finalDaysLeft, setFinalDaysLeft] = useState<number | null>(null)
  const [bannerDismissed, setBannerDismissed] = useState(false)
  const [finalBannerDismissed, setFinalBannerDismissed] = useState(false)
  // Starts true server-side (CONFERENCE_END_DATE has already passed as of
  // this file's current content), so SSR and first client render agree --
  // the opposite of PENDING_COUNTDOWN's reasoning just below, where the
  // pre-event default had to be a neutral placeholder instead.
  const [conferenceOver, setConferenceOver] = useState(() => Date.now() > CONFERENCE_END_DATE)

  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const partnersScrollRef = useRef<HTMLDivElement | null>(null)
  // Tracks whether there's actually anything to scroll to in each direction,
  // so the arrows can be disabled instead of sitting there doing nothing --
  // with only a few partners (today, just one) the track never overflows.
  const [partnersScroll, setPartnersScroll] = useState({ left: false, right: false })

  const [contactOpen, setContactOpen] = useState(false)
  const [contactForm, setContactForm] = useState<ContactFormState>(EMPTY_CONTACT_FORM)
  const [contactStatus, setContactStatus] = useState<"idle" | "pending" | "error">("idle")
  const [contactError, setContactError] = useState<string | null>(null)

  // Keep anchor-link scrolling smooth only while this page is mounted.
  useEffect(() => {
    document.documentElement.style.scrollBehavior = "smooth"
    return () => {
      document.documentElement.style.scrollBehavior = ""
    }
  }, [])

  // Defaults the fee table to whichever period is actually current, once, on
  // mount -- found showing "Early/Regular" (all early-bird pricing) as the
  // selected tab a week after early registration had already closed, next to
  // copy still saying "Register early and save." A visitor manually
  // switching tabs afterward is unaffected -- this only sets the default.
  useEffect(() => {
    if (Date.now() <= REGISTRATION_CUTOFF) return
    // Deferred to a callback rather than an unconditional setState in the
    // effect body -- see the identical pattern (and reasoning) in Reveal.
    const frame = requestAnimationFrame(() => setRegTab("late"))
    return () => cancelAnimationFrame(frame)
  }, [])

  // Dismissal is per-deadline (keyed to the date in the banner copy) so a
  // visitor who closes it doesn't have it reappear on their next visit, but
  // it does come back if the deadline text is ever updated -- and, since the
  // early and final banners are two different keys, dismissing one (weeks
  // apart) never silently suppresses the other.
  useEffect(() => {
    if (typeof window === "undefined") return
    // Deferred to a callback rather than an unconditional setState in the
    // effect body -- see the identical pattern (and reasoning) in Reveal.
    const frame = requestAnimationFrame(() => {
      if (window.localStorage.getItem(BANNER_DISMISS_KEY) === "1") setBannerDismissed(true)
      if (window.localStorage.getItem(FINAL_BANNER_DISMISS_KEY) === "1") setFinalBannerDismissed(true)
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  function dismissBanner() {
    setBannerDismissed(true)
    try {
      window.localStorage.setItem(BANNER_DISMISS_KEY, "1")
    } catch {
      // localStorage unavailable (private browsing etc.) -- dismissal just won't persist
    }
  }

  function dismissFinalBanner() {
    setFinalBannerDismissed(true)
    try {
      window.localStorage.setItem(FINAL_BANNER_DISMISS_KEY, "1")
    } catch {
      // localStorage unavailable (private browsing etc.) -- dismissal just won't persist
    }
  }

  useEffect(() => {
    function tick() {
      const now = Date.now()
      setConfCountdown(splitCountdown(CONFERENCE_DATE - now))
      const remaining = EARLY_DEADLINE - now
      setEarlyCountdown(splitCountdown(remaining))
      setEarlyExpired(remaining <= 0)
      setEarlyDaysLeft(Math.max(0, Math.ceil(remaining / 86400000)))
      const finalRemaining = FINAL_DEADLINE - now
      setFinalCountdown(splitCountdown(finalRemaining))
      setFinalExpired(finalRemaining <= 0)
      setFinalDaysLeft(Math.max(0, Math.ceil(finalRemaining / 86400000)))
      setRegistrationClosed(now > REGISTRATION_CUTOFF)
      setConferenceOver(now > CONFERENCE_END_DATE)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setContactOpen(false)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])

  // The back-to-top button appears once scrolled well past the hero.
  // rAF-throttled so the scroll handler never runs more than once per frame.
  // (Nav fade-on-scroll is handled independently inside SiteHeader.)
  useEffect(() => {
    let ticking = false
    function onScroll() {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const y = window.scrollY
        setShowBackToTop(y > 600)
        ticking = false
      })
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function showToast(msg: string) {
    setToast(msg)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 4000)
  }

  async function handleCopy(text: string, msg: string) {
    try {
      await navigator.clipboard.writeText(text)
      showToast(`✅ ${msg}`)
    } catch {
      showToast(`❌ Copy failed. Please copy manually: ${text}`)
    }
  }

  function toggleFaq(i: number) {
    setOpenFaq((current) => (current === i ? null : i))
  }

  function toggleCommittee(i: number) {
    setOpenCommittee((current) => (current === i ? null : i))
  }

  function toggleTheme(i: number) {
    setOpenTheme((current) => (current === i ? null : i))
  }

  function toggleSpeaker(i: number) {
    setOpenSpeaker((current) => (current === i ? null : i))
  }

  function scrollPartners(direction: -1 | 1) {
    const el = partnersScrollRef.current
    if (!el) return
    el.scrollBy({ left: direction * (el.clientWidth * 0.8), behavior: "smooth" })
  }

  useEffect(() => {
    const el = partnersScrollRef.current
    if (!el) return
    function update() {
      if (!el) return
      setPartnersScroll({
        left: el.scrollLeft > 4,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
      })
    }
    update()
    el.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      el.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [])

  function openContactModal() {
    setContactStatus("idle")
    setContactError(null)
    setContactOpen(true)
  }

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault()
    setContactStatus("pending")
    setContactError(null)
    const result = await submitContactMessageAction(contactForm)
    if ("error" in result) {
      setContactStatus("error")
      setContactError(result.error)
      return
    }
    setContactStatus("idle")
    setContactOpen(false)
    setContactForm(EMPTY_CONTACT_FORM)
    showToast("✅ Message sent! We will respond within 2 working days.")
  }

  // Rendered twice -- once inside .hero-right for the desktop two-column
  // hero (unchanged), and once in a standalone section right after #hero,
  // shown only on mobile (CSS picks exactly one per breakpoint; see
  // .hero-right / .hero-card-mobile in landing.css). On mobile this content
  // used to be stacked directly inside #hero, which is why the hero was
  // three screens tall instead of one -- moving it to its own section lets
  // #hero itself be sized to fit a single mobile screen, with this card as
  // the natural next thing scrolled to rather than crammed above the fold.
  // Defined once here so the two render sites can never drift apart.
  const heroCountdownCard = conferenceOver ? (
    <>
      <div className="hero-card" role="complementary" aria-label="Post-conference resources">
        <div className="hero-card-header">
          <span className="hch-icon" aria-hidden="true">🙏</span>
          <div>
            <div className="hch-title">Thank You</div>
            <div className="hch-sub">22–25 November 2026 · Abuja, Nigeria</div>
          </div>
        </div>
        <div className="hero-card-body">
          <p className="hero-card-thanks">
            Thank you for being part of the maiden ASM Nigeria Conference 2026. The people below made it
            happen. Here&apos;s what you can do next:
          </p>
          {/* Two rows of speaker portraits drifting in opposite directions.
              Each row's list is rendered twice so the loop wraps with no gap;
              the second copy is hidden from assistive tech. Decorative, so
              the group itself is aria-hidden-free but not focusable. */}
          <div className="faces" role="group" aria-label="Speakers of ASM Nigeria 2026">
            {[0, 1].map((row) => {
              const people = SPEAKERS.filter((_, i) => i % 2 === row)
              return (
                <div key={row} className={`faces-row ${row === 0 ? "faces-left" : "faces-right"}`}>
                  <div className="faces-track">
                    {[0, 1].map((copy) =>
                      people.map((sp) => (
                        <span
                          key={`${copy}-${sp.name}`}
                          className="face"
                          aria-hidden={copy === 1 ? true : undefined}
                          title={sp.name}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={sp.image}
                            alt={copy === 0 ? sp.name : ""}
                            width={56}
                            height={56}
                            loading="lazy"
                            decoding="async"
                          />
                        </span>
                      ))
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="hero-card-divider" />
          <Link href="/certificate" className="hero-card-link">
            <span>🎓 Download your certificate</span><span aria-hidden="true">→</span>
          </Link>
          <Link href="/feedback" className="hero-card-link">
            <span>📝 Share your feedback</span><span aria-hidden="true">→</span>
          </Link>
          <Link href="/receipt" className="hero-card-link">
            <span>🧾 Download your payment receipt</span><span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
      <div className="hero-powered-by hero-powered-by-right">Powered by the ASM Country Ambassador to Nigeria Project Fund</div>
    </>
  ) : (
    <>
      <div className="hero-card" role="complementary" aria-label="Conference countdown">
        <div className="hero-card-header">
          <span className="hch-icon" aria-hidden="true">⏱️</span>
          <div>
            <div className="hch-title">Conference Countdown</div>
            <div className="hch-sub">22 November 2026 · Abuja, Nigeria</div>
          </div>
        </div>
        <div className="hero-card-body">
          <div className="countdown-grid" aria-live="polite" aria-label="Time until conference">
            <div className="cd-box"><div className="cd-num">{confCountdown.d}</div><div className="cd-label">Days</div></div>
            <div className="cd-box"><div className="cd-num">{confCountdown.h}</div><div className="cd-label">Hrs</div></div>
            <div className="cd-box"><div className="cd-num">{confCountdown.m}</div><div className="cd-label">Mins</div></div>
            <div className="cd-box"><div className="cd-num">{confCountdown.s}</div><div className="cd-label">Secs</div></div>
          </div>
          <div className="hero-card-divider" />
          <div className="hero-card-stat"><span className="hcs-label">📅 Abstract Early Deadline</span><span className="hcs-val">Aug 30, 2026</span></div>
          <div className="hero-card-stat"><span className="hcs-label">📅 Final Abstract Deadline</span><span className="hcs-val">Nov 9, 2026</span></div>
          <div className="hero-card-stat"><span className="hcs-label">💳 Early Registration Cutoff</span><span className="hcs-val">Oct 22, 2026</span></div>
          <div className="hero-card-stat"><span className="hcs-label">🎤 Presentation Mode</span><span className="hcs-val">Oral / Poster</span></div>
          <div className="hero-card-stat"><span className="hcs-label">🌐 Format</span><span className="hcs-val">Hybrid</span></div>
        </div>
      </div>
      <div className="hero-powered-by hero-powered-by-right">Powered by the ASM Country Ambassador to Nigeria Project Fund</div>
    </>
  )

  return (
    <div className="asm-landing">
      {/* ═══ URGENCY BANNER ═══ */}
      {!earlyExpired && !bannerDismissed && (
        <div id="urgency-bar" role="alert" aria-label="Urgent deadline notice">
          <div className="inner">
            <span className="label">
              <span className="ub-text-full">
                🚨 <strong>Early Abstract Submission closes August 30, 2026</strong>: only
              </span>
              <span className="ub-text-short">🚨 <strong>Aug 30</strong></span>
            </span>
            <div className="countdown-inline" aria-live="polite">
              <span className="ci-box">{earlyCountdown.d}</span>
              <span className="ci-sep">d</span>
              <span className="ci-box">{earlyCountdown.h}</span>
              <span className="ci-sep">h</span>
              <span className="ci-box">{earlyCountdown.m}</span>
              <span className="ci-sep">m</span>
              <span className="ub-seconds">
                <span className="ci-box">{earlyCountdown.s}</span>
                <span className="ci-sep">s</span>
              </span>
            </div>
            <span className="label ub-suffix">left</span>
            <Link href="/register" className="bar-cta" aria-label="Submit abstract now">
              <span className="ub-text-full">Submit Now →</span>
              <span className="ub-text-short">Submit →</span>
            </Link>
            <button type="button" className="bar-close" onClick={dismissBanner} aria-label="Dismiss this notice">
              ✕
            </button>
          </div>
        </div>
      )}
      {/* Once the early deadline has passed, this takes over -- the final
          deadline is the harder one (miss it and submission closes for
          good), so the site's urgency messaging never just goes quiet. */}
      {earlyExpired && !finalExpired && !finalBannerDismissed && (
        <div id="urgency-bar" role="alert" aria-label="Final deadline notice">
          <div className="inner">
            <span className="label">
              <span className="ub-text-full">
                🚨 <strong>Final Abstract Submission closes November 9, 2026</strong>: only
              </span>
              <span className="ub-text-short">🚨 <strong>Nov 9</strong></span>
            </span>
            <div className="countdown-inline" aria-live="polite">
              <span className="ci-box">{finalCountdown.d}</span>
              <span className="ci-sep">d</span>
              <span className="ci-box">{finalCountdown.h}</span>
              <span className="ci-sep">h</span>
              <span className="ci-box">{finalCountdown.m}</span>
              <span className="ci-sep">m</span>
              <span className="ub-seconds">
                <span className="ci-box">{finalCountdown.s}</span>
                <span className="ci-sep">s</span>
              </span>
            </div>
            <span className="label ub-suffix">left, last chance to submit</span>
            <Link href="/register" className="bar-cta" aria-label="Submit abstract now">
              <span className="ub-text-full">Submit Now →</span>
              <span className="ub-text-short">Submit →</span>
            </Link>
            <button type="button" className="bar-close" onClick={dismissFinalBanner} aria-label="Dismiss this notice">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* ═══ NAV ═══ */}
      <SiteHeader />

      <main>
        {/* ═══ ANNOUNCEMENT TICKER ═══ */}
        <div className="ticker" role="region" aria-label="Conference announcements">
          <div className="ticker-track" aria-hidden="true">
            {[...(conferenceOver ? TICKER_ITEMS_POST_EVENT : TICKER_ITEMS), ...(conferenceOver ? TICKER_ITEMS_POST_EVENT : TICKER_ITEMS)].map((item, i) => (
              <span className="ticker-item" key={i}>{item}</span>
            ))}
          </div>
          <ul className="sr-only">
            {(conferenceOver ? TICKER_ITEMS_POST_EVENT : TICKER_ITEMS).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        {/* ═══ HERO ═══ */}
        <section id="hero" aria-label="Conference overview">
          <div className="hero-bg" aria-hidden="true" />
          <div className="hero-grid-lines" aria-hidden="true" />
          <div className="hero-content">
            <div className="hero-left">
              <div className="hero-chip">
                <span className="chip chip-white">
                  <span className="dot" />
                  {/* Full name on desktop; a shorter line on mobile so the
                      pill badge reads as one line instead of wrapping to
                      three and losing its pill shape. */}
                  <span className="hero-chip-full">
                    🇳🇬 Maiden American Society for Microbiology Nigeria Conference · Abuja 2026
                  </span>
                  <span className="hero-chip-short">🇳🇬 ASM Nigeria Conference · Abuja 2026</span>
                </span>
              </div>
              {/* Same short "ASM NIGERIA / CONFERENCE" mark on every
                  breakpoint now -- mobile used to spell the org name out in
                  full here, but the request was to match desktop exactly in
                  mobile's place instead. */}
              <h1 className="display hero-title">
                ASM <em>NIGERIA</em>
                <br />
                <span className="hero-title-gold">CONFERENCE</span>
              </h1>
              <p className="hero-tagline">One Health · One Future · One Scientific Community</p>
              <div className="one-health-badge">
                <span className="ohb-ring" aria-hidden="true">🌍</span>
                {/* ohb-break/ohb-sep: on mobile the break is hidden and the
                    sep shown instead, collapsing this to one plain text
                    line with no box/ring, instead of the two-line pill
                    badge desktop still shows. */}
                <span className="ohb-text">
                  <strong>ONE HEALTH</strong>
                  <br className="ohb-break" />
                  <span className="ohb-sep">: </span>
                  Human · Animal · Environment
                </span>
              </div>
              <div className="hero-theme">
                <strong>Theme:</strong> One Health in Action: Advancing Microbial Science for Global Health,
                Animal &amp; Environmental Health
              </div>
              <div className="hero-meta" role="list">
                <div className="hero-meta-row" role="listitem">
                  <div className="hero-meta-icon" aria-hidden="true">📅</div>
                  <span><strong>22–25 Nov 2026</strong></span>
                </div>
                <div className="hero-meta-row" role="listitem">
                  <div className="hero-meta-icon" aria-hidden="true">🌐</div>
                  <span><strong>Hybrid</strong>: In-person + Online</span>
                </div>
                <div className="hero-meta-row hero-meta-row-location" role="listitem">
                  <div className="hero-meta-icon" aria-hidden="true">📍</div>
                  <span className="hmr-loc-full">Conference Centre, <strong>National Open University of Nigeria</strong>, Abuja</span>
                  {/* Short enough to read as one line down to a 320px
                      screen, per the "no breaking into another line"
                      requirement -- the full address is still one tap away
                      on the Accommodation/Venue section. */}
                  <span className="hmr-loc-short"><strong>National Open University of Nigeria</strong>, Abuja</span>
                </div>
              </div>
              {conferenceOver ? (
                <div className="hero-actions hero-actions-primary">
                  <Link href="/certificate" className="btn btn-primary btn-lg">
                    <span className="btn-text-full">🎓 Download Certificate</span>
                    <span className="btn-text-short">🎓 Certificate</span>
                  </Link>
                  <Link href="/feedback" className="btn btn-secondary btn-lg">
                    <span className="btn-text-full">📝 Share Feedback</span>
                    <span className="btn-text-short">📝 Feedback</span>
                  </Link>
                </div>
              ) : (
                <div className="hero-actions hero-actions-primary">
                  <a href="#registration" className="btn btn-primary btn-lg">
                    <span className="btn-text-full">🎟️ Register Now</span>
                    <span className="btn-text-short">🎟️ Register</span>
                  </a>
                  <Link href="/register" className="btn btn-secondary btn-lg">
                    <span className="btn-text-full">📄 Submit Abstract</span>
                    <span className="btn-text-short">📄 Submit</span>
                  </Link>
                </div>
              )}
              {/* Mobile only -- a slim countdown bar flush with the button
                  row above it, so the live countdown is visible on first
                  look without needing the full "Conference Countdown" card
                  (hero-card-mobile-wrap below is hidden on mobile now that
                  this covers the same need more compactly). Swaps to a thank-
                  you line once the conference is over, same reasoning as
                  heroCountdownCard above. */}
              <div className="hero-countdown-strip" aria-live="polite" aria-label={conferenceOver ? "Thank you" : "Time until the conference"}>
                <span aria-hidden="true">{conferenceOver ? "🙏" : "⏱️"}</span>
                {conferenceOver ? (
                  <strong>Thank you for being part of ASM Nigeria 2026</strong>
                ) : (
                  <>
                    <strong>
                      {confCountdown.d} Days {confCountdown.h} Hours {confCountdown.m} Minutes {confCountdown.s} Seconds
                    </strong>
                    <span>until Abuja 2026</span>
                  </>
                )}
              </div>
              {/* Mobile only -- the Travel Grant block (its own full section
                  further down on desktop, see #travel-grant) shifted into
                  the hero itself here, in the space that otherwise sits
                  empty below the countdown bar on taller phones. Same
                  content and the same box shape as the standalone card
                  (icon, eyebrow, title, description, button) -- its own
                  classes (not travel-grant-card/tg-*) so it can be sized
                  compactly for the hero without touching that section's
                  desktop styling. */}
              <Reveal className="hero-grant-card">
                <span className="hero-grant-icon" aria-hidden="true">✈️</span>
                <span className="hero-grant-eyebrow">Travel Support</span>
                <h3 className="hero-grant-title" id="hero-grant-heading">Professor KIT Eniola Travel Grant</h3>
                <p className="hero-grant-desc">
                  For Early Career Microbiologists. Travel support available for eligible early
                  career participants. Selection criteria apply.
                </p>
                <a
                  href={`mailto:${SECRETARIAT_EMAIL}?subject=Professor%20KIT%20Eniola%20Travel%20Grant%20Enquiry`}
                  className="hero-grant-btn"
                >
                  ✉️ Enquire About the Grant
                </a>
              </Reveal>
              {/* Mobile only -- a compact version of the Stats Bar section
                  further down (#stats), shifted up to be the last thing
                  visible in the hero itself instead of requiring a scroll
                  past it to reach. Same three figures, smaller scale. */}
              <div className="hero-stats-row" role="region" aria-label="Key conference figures">
                <div className="hero-stat">
                  <div className="hero-stat-num">1<span className="unit">st</span></div>
                  <div className="hero-stat-desc">ASM Conference in Nigeria</div>
                </div>
                <div className="hero-stat">
                  <div className="hero-stat-num">4</div>
                  <div className="hero-stat-desc">Days of Science &amp; Dialogue</div>
                </div>
                <div className="hero-stat">
                  <div className="hero-stat-num">500<span className="unit">+</span></div>
                  <div className="hero-stat-desc">Scientists, Clinicians &amp; Students</div>
                </div>
              </div>
            </div>

            {/* Desktop only (hidden on mobile via CSS) -- see
                heroCountdownCard above and its mobile counterpart just
                below, outside #hero. */}
            <div className="hero-right">
              {heroCountdownCard}
            </div>
          </div>
        </section>

        {/* Mobile only (hidden on desktop via CSS): the same countdown card
            as hero-right above, but as its own section so #hero itself can
            be sized to fit one mobile screen instead of stacking this
            underneath hero-left inside it. */}
        <div className="hero-card-mobile-wrap" aria-hidden={false}>
          <div className="hero-card-mobile">{heroCountdownCard}</div>
        </div>

        {/* ═══ TRAVEL GRANT ═══ */}
        {/* Desktop only now (hidden on mobile via CSS) -- this section's
            content is shifted into the hero itself on mobile instead
            (.hero-grant-card, right after the countdown bar), in the same
            box form, so this card isn't duplicated underneath it. */}
        <section id="travel-grant" className="section-sm" aria-labelledby="travel-grant-heading">
          <div className="wrap">
            <Reveal className="travel-grant-card">
              <div className="tg-icon" aria-hidden="true">✈️</div>
              <div className="tg-body">
                <span className="caption eyebrow" style={{ color: "var(--gold)" }}>Travel Support</span>
                <h3 className="tg-title" id="travel-grant-heading">Professor KIT Eniola Travel Grant</h3>
                <p className="tg-desc">
                  For Early Career Microbiologists. Travel support available for eligible early
                  career participants. Selection criteria apply.
                </p>
              </div>
              <a href={`mailto:${SECRETARIAT_EMAIL}?subject=Professor%20KIT%20Eniola%20Travel%20Grant%20Enquiry`} className="btn btn-secondary">
                ✉️ Enquire About the Grant
              </a>
            </Reveal>
          </div>
        </section>

        {/* ═══ STATS BAR ═══ */}
        {/* Desktop only now (hidden on mobile via CSS) -- this bar's figures
            are shifted into the hero itself on mobile instead
            (.hero-stats-row, right after the Travel Grant card), so this
            isn't duplicated underneath it. */}
        <div id="stats" role="region" aria-label="Key conference figures">
          <div className="stats-wrap">
            <Reveal delay={0} className="stat-item">
              <div className="stat-num">1<span className="unit">st</span></div>
              <div className="stat-desc">ASM Conference in Nigeria</div>
            </Reveal>
            <Reveal delay={80} className="stat-item">
              <div className="stat-num">4</div>
              <div className="stat-desc">Days of Science &amp; Dialogue</div>
            </Reveal>
            <Reveal delay={160} className="stat-item">
              <div className="stat-num">500<span className="unit">+</span></div>
              <div className="stat-desc">Scientists, Clinicians &amp; Students</div>
            </Reveal>
          </div>
        </div>

        {/* ═══ ABOUT ASM GLOBAL ═══ */}
        {/* Opens the story at the global level, right after the hero: who
            ASM is, before the page narrows to the Nigeria conference itself.
            Text + stats sit beside the video rather than stacked above it,
            so the section uses the screen's width instead of its height --
            the previous full-width stack (paragraph, then a 4-across stat
            row, then the video) ran well past one screen on a laptop. */}
        <section id="asm-global" className="section">
          <div className="wrap">
            <Reveal className="global-intro">
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>About ASM Global</span>
              <h2 className="headline">Microbes Make Our World</h2>
              <div className="rule" />
              <p className="body-lg">
                For over a century, the American Society for Microbiology has connected the people
                who study the organisms that quietly run the planet &mdash; turning microbial
                discovery into better medicine, safer food, cleaner environments and stronger public
                health systems. ASM Nigeria 2026 is the newest chapter of that community.
              </p>
            </Reveal>

            <div className="global-row">
              <Reveal delay={40} className="global-video-side">
                <video
                  controls
                  preload="metadata"
                  className="global-video"
                  aria-label="We Are ASM: Microbes Make Our World"
                >
                  <source src="/media/we-are-asm.mp4" type="video/mp4" />
                </video>
                <p className="global-video-caption">
                  &ldquo;We Are ASM. Microbes Make Our World.&rdquo; &mdash; courtesy of ASM Global, video
                  by Kirsten Bartlet. For the full ASM Global overview, visit{" "}
                  <a href="https://asm.org" target="_blank" rel="noopener noreferrer">asm.org</a>.
                </p>
              </Reveal>

              <Reveal delay={80} className="global-stats-side">
                <div className="global-stats-grid">
                  <div className="global-stat">
                    <div className="global-stat-figure">1899</div>
                    <div className="global-stat-label">Founded &mdash; over a century advancing microbial sciences</div>
                  </div>
                  <div className="global-stat">
                    <div className="global-stat-figure">38,000+</div>
                    <div className="global-stat-label">Peers connected through ASM Connect and global meetings</div>
                  </div>
                  <div className="global-stat">
                    <div className="global-stat-figure">17</div>
                    <div className="global-stat-label">Journals, publishing 15% of all microbiology articles worldwide</div>
                  </div>
                  <div className="global-stat">
                    <div className="global-stat-figure">29</div>
                    <div className="global-stat-label">Countries with ASM-supported lab capacity &mdash; 633 labs, 14,369 staff trained</div>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ═══ ABOUT THE CONFERENCE (CONVENER) ═══ */}
        {/* Restored to its original two-column form -- text left, the
            Convener's portrait and title on the right (desktop); stacked
            on mobile. Splitting this back out from the President's address
            into its own section (below) is what keeps either one from
            running long on mobile -- each section now carries only its own
            text and its own portrait, not both stacked together. */}
        <section id="about" className="section">
          <div className="wrap">
            <Reveal className="profile-intro">
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>About the Conference</span>
              <h2 className="headline">A National Platform for Scientific Exchange</h2>
              <div className="rule" />
            </Reveal>
            <div className="profile-row">
              <Reveal className="profile-copy">
                <p className="body-lg">
                  The maiden ASM Nigeria Scientific Conference brings One Health onto one stage:
                  microbiologists, clinicians, veterinarians, environmental scientists, public health
                  professionals, students, policymakers and industry leaders, sharing the research and
                  the relationships that turn microbial science into solutions for human, animal and
                  environmental health.
                </p>
                <p className="body-lg">
                  Under the theme &ldquo;One Health in Action: Advancing Microbial Science for Human,
                  Animal, Environmental, and Global Health,&rdquo; four days of keynotes, plenary and
                  scientific sessions, hands-on workshops and policy dialogue will nurture the next
                  generation of microbial scientists and strengthen microbiology&apos;s contribution to
                  Nigeria&apos;s health, research and sustainable development agenda.
                </p>
                <p className="body-lg">
                  Convened under the leadership of the ASM Country Ambassador to Nigeria, the
                  conference brings this global community to Abuja for the first time, hosted at the
                  National Open University of Nigeria from 22&ndash;25 November 2026. It is both a
                  scientific gathering and a statement of intent: that Nigeria&apos;s microbiology
                  community has a seat at the table shaping the field&apos;s next chapter.
                </p>
              </Reveal>
              <Reveal delay={40} className="profile-side">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/speakers/sylvia-anyadoh-nwadike.jpg"
                  alt="Sylvia O. Anyadoh-Nwadike, PhD"
                  className="profile-photo"
                />
                <div className="profile-side-details">
                  <span className="caption eyebrow" style={{ color: "var(--gold-d)" }}>Conference Convener</span>
                  <h3 className="profile-name">Sylvia O. Anyadoh-Nwadike, PhD</h3>
                  <p className="profile-title">ASM Country Ambassador to Nigeria</p>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ═══ ASM PRESIDENT'S ADDRESS ═══ */}
        {/* Mirrors the Convener section's own layout and proportions
            (text left, portrait right) rather than a different pattern, so
            the two read as companion sections. Full letter, verbatim -- a
            real address from a named individual isn't ours to summarize or
            rewrite. */}
        <section id="president-message" className="section">
          <div className="wrap">
            <Reveal className="profile-intro">
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>A Message from ASM Global</span>
              <h2 className="headline" style={{ color: "#000" }}>Welcome From Your ASM President</h2>
              <div className="rule" />
            </Reveal>
            <div className="profile-row profile-row-reverse">
              <Reveal className="profile-side">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/speakers/vaughn-cooper.jpg" alt="Vaughn Cooper, PhD" className="profile-photo" />
                <div className="profile-side-details">
                  <span className="caption eyebrow" style={{ color: "var(--gold-d)" }}>ASM President</span>
                  <h3 className="profile-name">Vaughn Cooper, PhD</h3>
                  <p className="profile-title">ASM President &middot; 2026&ndash;2027</p>
                </div>
              </Reveal>
              <Reveal delay={40} className="profile-copy profile-copy-letter">
                <p>To the organizers, ASM members in Nigeria, distinguished guests and participants of
                  the inaugural ASM Nigeria Scientific Conference, Abuja, Nigeria, November
                  22&ndash;25, 2026:</p>
                <p>It is my pleasure to welcome all attendees and congratulate the hosts and organizers
                  of this inaugural scientific conference. With its timely theme, &ldquo;One Health in
                  Action: Advancing Microbial Science for Human, Animal, Environmental, and Global
                  Health,&rdquo; this conference is an important step toward strengthening scientific
                  dialogue, professional networks and collaborative solutions to urgent health and
                  environmental challenges.</p>
                <p>As we say at ASM, &ldquo;Microbes Make Our World.&rdquo; Microorganisms are
                  essential to life, shaping human and animal health, food systems, the environment
                  and entire ecosystems. Understanding their roles and harnessing microbial science
                  are vital to addressing some of humanity&apos;s most pressing challenges.</p>
                <p>I am especially pleased that this conference is supported by the 2026 ASM
                  Ambassador Project Fund (APF). This program reflects the value of international
                  collaboration and empowers ASM Ambassadors to turn scientific ideas into
                  meaningful activities that advance microbiology, strengthen professional networks,
                  broaden engagement and address local challenges. It also demonstrates how
                  strategic support for ambassador-led initiatives can create meaningful
                  opportunities for scientific exchange, capacity development and collaboration.</p>
                <p>The conference theme highlights the critical role of microbial science in
                  tackling interconnected challenges, including antimicrobial resistance, emerging
                  infectious diseases, food security, environmental sustainability and resilient
                  health systems. It also emphasizes the importance of turning discoveries into
                  practical solutions through multidisciplinary collaboration and a strong One
                  Health approach.</p>
                <p>To ASM members in Nigeria, thank you for your commitment and active
                  participation. Your involvement reflects a shared dedication to scientific
                  excellence, professional growth and the advancement of microbiology. I encourage
                  you to use this conference to make connections, engage with colleagues from
                  around the world, mentor emerging scientists and build research partnerships
                  that support Nigeria&apos;s scientific and public health priorities. Your
                  contributions help keep Nigeria&apos;s microbiology community vibrant, visible
                  and connected to the global scientific community.</p>
                <p>I want to recognize ASM Country Ambassador to Nigeria Sylvia Onyinyechi
                  Anyadoh-Nwadike, PhD, whose vision, leadership and dedication were instrumental in
                  bringing this conference to life. Her efforts to foster collaboration, promote
                  mentorship, engage young scientists and strengthen ASM&apos;s presence in Nigeria
                  deserve recognition. By championing this initiative through the 2026 ASM
                  Ambassador Project Fund, she has created lasting opportunities for Nigeria&apos;s
                  scientific community and helped build a vibrant, inclusive microbiology network.</p>
                <p>Thank you to the conference planning and scientific committees, institutional
                  partners, sponsors, volunteers, Chief Host and Vice Chancellor of the National
                  Open University of Nigeria, principal and special guests of honor, and awardees.
                  Your support and leadership have made this conference possible and reflect a
                  shared commitment to scientific progress and collaboration.</p>
                <p>ASM is committed to supporting microbiologists and strengthening scientific
                  capacity worldwide. I encourage everyone to make the most of this time together by
                  sharing ideas, building new skills and forming collaborations that extend beyond
                  the conference. I hope the connections made here lead to meaningful solutions and
                  lasting opportunities for microbiologists in Nigeria and around the world.</p>
                <p>On behalf of ASM, I wish you a productive, engaging, and memorable conference.</p>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ═══ WHY ATTEND ═══ */}
        <section id="why" className="section" aria-labelledby="why-heading">
          <div className="wrap">
            <Reveal>
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>Why Attend</span>
              <h2 className="headline" id="why-heading">Africa&apos;s Most Impactful<br />Microbiology Event of 2026</h2>
              <div className="rule" />
              <p className="body-lg">Whether you are a researcher, clinician, student, or policymaker, this is where Nigerian and African science meets global standards.</p>
            </Reveal>
            <div className="why-grid">
              {WHY_CARDS.map((card, i) => (
                <Reveal key={card.title} delay={(i % 3) * 80} className="why-card">
                  <div className={`why-icon ${card.accent}`}>{card.icon}</div>
                  <h3 className="why-title">{card.title}</h3>
                  <p className="why-desc">{card.desc}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ SPEAKERS ═══ */}
        <section id="speakers" className="section" aria-labelledby="speakers-heading">
          <div className="wrap">
            <Reveal>
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>Distinguished Speakers</span>
              <h2 className="headline" id="speakers-heading">Voices Shaping<br />One Health Science</h2>
              <div className="rule" />
            </Reveal>
            <div className="speakers-row">
              {SPEAKERS.map((sp, i) => (
                <Reveal
                  key={sp.name}
                  delay={i * 80}
                  className={openSpeaker === i ? "speaker-card open" : "speaker-card"}
                  style={{ "--accent": sp.accent } as React.CSSProperties}
                >
                  <div
                    className="sp-header"
                    // A speaker with no bio on file (by their own choice) has
                    // nothing to expand, so the card isn't interactive at all.
                    {...(sp.bio
                      ? {
                          onClick: () => toggleSpeaker(i),
                          role: "button",
                          tabIndex: 0,
                          "aria-expanded": openSpeaker === i,
                          onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleSpeaker(i) } },
                        }
                      : { style: { cursor: "default" } })}
                  >
                    {sp.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={sp.image} alt={sp.name} className="sp-avatar sp-avatar-img" />
                    ) : (
                      <div className="sp-avatar" style={sp.initials === "SA" ? { background: "var(--gold-d)" } : undefined}>{sp.initials}</div>
                    )}
                    <div className="sp-info">
                      <div className="sp-chip"><span className={`chip ${sp.chip}`}>{sp.chipLabel}</span></div>
                      <div className="sp-name">{sp.name}</div>
                      <div className="sp-title">{sp.title}{sp.sub && <><br />{sp.sub}</>}</div>
                      {sp.subthemeIndex && (
                        <div className="sp-subtheme">
                          <span
                            className="sp-subtheme-num"
                            style={{
                              background: ELIGIBLE_SUBTHEMES[sp.subthemeIndex - 1].bg,
                              color: ELIGIBLE_SUBTHEMES[sp.subthemeIndex - 1].color,
                            }}
                          >
                            {sp.subthemeIndex}
                          </span>
                          Speaking on: {ELIGIBLE_SUBTHEMES[sp.subthemeIndex - 1].label}
                        </div>
                      )}
                    </div>
                    {sp.bio && <span className="faq-arrow sp-arrow" aria-hidden="true">⌄</span>}
                  </div>
                  {sp.bio && (
                    <div className="sp-body">
                      <div className="sp-body-inner">
                        <p className="sp-bio"><SpeakerBio text={sp.bio} /></p>
                      </div>
                    </div>
                  )}
                </Reveal>
              ))}
            </div>
            <Reveal className="speakers-cta">
              <Link href="/speakers" className="btn btn-secondary">
                Meet All Our Speakers →
              </Link>
            </Reveal>
          </div>
        </section>

        {/* ═══ AWARDEES ═══ */}
        {AWARDEES.length > 0 && (
          <section id="awardees" className="section-dark" aria-labelledby="awardees-heading">
            <div className="wrap">
              <Reveal>
                <span className="caption eyebrow" style={{ color: "var(--gold)" }}>Honoring Excellence</span>
                <h2 className="headline" id="awardees-heading" style={{ color: "#fff" }}>Conference Awardees</h2>
                <div className="rule" />
              </Reveal>
              <div className="awardee-grid">
                {AWARDEES.map((a, i) => (
                  <Reveal
                    key={a.name}
                    delay={(i % 4) * 80}
                    className="awardee-card"
                    style={{ "--accent": a.accent } as React.CSSProperties}
                  >
                    <div className="awardee-photo">
                      {a.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.image} alt={a.name} />
                      ) : (
                        a.initials
                      )}
                    </div>
                    <div className="awardee-award">{a.chipLabel}</div>
                    <div className="awardee-name">{a.name}</div>
                    <div className="awardee-title">{a.title}</div>
                  </Reveal>
                ))}
              </div>
              <Reveal className="speakers-cta">
                <Link href="/awardees" className="btn btn-secondary">
                  See All Awardees →
                </Link>
              </Reveal>
            </div>
          </section>
        )}

        {/* ═══ THEMES ═══ */}
        <section id="themes" className="section" aria-labelledby="themes-heading">
          <div className="wrap">
            <Reveal>
              <span className="caption eyebrow">Sub-Themes</span>
              <h2 className="headline" id="themes-heading">Five Pillars of One Health</h2>
              <div className="rule" />
              <p className="body-lg">All abstracts must address one or two of these sub-themes.</p>
            </Reveal>
            <div className="themes-grid themes-grid-full">
              {THEMES.map((t, i) => (
                <Reveal key={t.num} delay={i * 80} className={openTheme === i ? "theme-card theme-card-full open" : "theme-card theme-card-full"}>
                  <div
                    className="tc-header"
                    onClick={() => toggleTheme(i)}
                    role="button"
                    tabIndex={0}
                    aria-expanded={openTheme === i}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleTheme(i) } }}
                  >
                    <div className="tc-num" style={t.bg ? { background: t.bg, color: t.num === 3 ? "#fff" : undefined } : undefined}>{t.num}</div>
                    <div className="tc-title">{t.title}</div>
                    <span className="faq-arrow tc-arrow" aria-hidden="true">⌄</span>
                  </div>
                  <div className="tc-body">
                    <p className="tc-desc">{t.desc}</p>
                    <div className="tc-topics">
                      {t.topics.map((topic) => (
                        <span className="tc-topic" key={topic}>{topic}</span>
                      ))}
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ PLANNING COMMITTEE ═══ */}
        <section id="planning-committee" className="section" aria-labelledby="committee-heading">
          <div className="wrap">
            <Reveal className="reveal-center" style={{ textAlign: "center" } as React.CSSProperties}>
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>Planning Committee</span>
              <h2 className="headline" id="committee-heading">Maiden American Society for Microbiology Nigeria Conference<br />Abuja 2026 Subcommittees</h2>
              <div className="rule rule-center" />
              <p className="body-lg">Ten subcommittees, drawn from institutions and organizations across Nigeria, plan and run every part of the conference.</p>
            </Reveal>
            <div className="committee-list" role="list">
              {SUBCOMMITTEES.map((c, i) => (
                <div className={openCommittee === i ? "committee-item open" : "committee-item"} role="listitem" key={c.name}>
                  <div
                    className="committee-q"
                    onClick={() => toggleCommittee(i)}
                    role="button"
                    tabIndex={0}
                    aria-expanded={openCommittee === i}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleCommittee(i) } }}
                  >
                    <span>{i + 1}. {c.name}</span>
                    <span className="faq-arrow" aria-hidden="true">⌄</span>
                  </div>
                  <div className="committee-a">
                    <div className="committee-members">
                      {c.members.map((m) => (
                        <div className="committee-member" key={`${c.name}-${m.name}`}>
                          <span className="cm-position">{m.position}</span>
                          <span className="cm-name">{m.name}</span>
                          <span className="cm-institution">{m.institution}</span>
                        </div>
                      ))}
                    </div>
                    {c.tor ? (
                      <div className="committee-tor">
                        <div className="committee-tor-title">Terms of Reference</div>
                        <ol>
                          {c.tor.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ol>
                      </div>
                    ) : (
                      <div className="committee-tor">
                        <p className="committee-tor-pending">Terms of reference to be finalized.</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ PROGRAMME ═══ */}
        <section id="programme" className="section" aria-labelledby="prog-heading">
          <div className="wrap">
            <Reveal>
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>Programme Outline</span>
              <h2 className="headline" id="prog-heading">4 Days of Science,<br />Dialogue &amp; Discovery</h2>
              <div className="rule" />
              <p className="body-lg">A full programme will be published closer to the conference date. Below is the planned structure.</p>
            </Reveal>
            <div className="prog-days">
              {PROGRAMME_DAYS.map((day, i) => (
                <Reveal key={day.label} delay={i * 80} className="prog-day">
                  <div className={`pd-header ${day.header}`}>
                    <div className="day-label">{day.label}</div>
                    <div className="day-date">{day.date}</div>
                  </div>
                  <div className="pd-body">
                    {day.items.map((item) => (
                      <div className="pd-item" key={item.time}>
                        <strong>{item.time}</strong>{item.text}
                      </div>
                    ))}
                    {day.note && <p className="pd-day-note">{day.note}</p>}
                  </div>
                </Reveal>
              ))}
            </div>
            <p className="pd-note">
              Full programme details will be announced. Follow{" "}
              <Link href="/" style={{ color: "var(--blue)", fontWeight: 600 }}>asmnigeriaconference.com.ng</Link> for updates.
            </p>
          </div>
        </section>

        {/* ═══ ABSTRACT ═══ */}
        <section id="abstract" className="section" aria-labelledby="abstract-heading">
          <div className="wrap">
            <Reveal>
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>Abstract Submission</span>
              <h2 className="headline" id="abstract-heading">Share Your Research</h2>
              <div className="rule" />
              <p className="body-lg">
                Submit your abstract for oral or poster presentation.{" "}
                {earlyExpired ? (
                  <>Final submission closes <strong style={{ color: "var(--red)" }}>November 9, 2026</strong>.</>
                ) : (
                  <>Early submissions close <strong style={{ color: "var(--red)" }}>August 30, 2026</strong>.</>
                )}
              </p>
            </Reveal>
            <div className="abstract-grid">
              <Reveal delay={80}>
                <h3 className="subhead" style={{ color: "var(--ink)", marginBottom: 20 }}>Key Deadlines</h3>
                <div className="deadline-stack">
                  <div className="dl-card" style={{ "--accent": earlyExpired ? "var(--muted)" : "var(--red)" } as React.CSSProperties}>
                    <div className="dl-icon">{earlyExpired ? "✅" : "🚨"}</div>
                    <div><div className="dl-label">Early Submission Closes</div><div className="dl-date">August 30, 2026</div></div>
                    {!earlyExpired && earlyDaysLeft !== null ? (
                      <span className="dl-badge db-red">{earlyDaysLeft} Day{earlyDaysLeft === 1 ? "" : "s"} Left!</span>
                    ) : (
                      <span className="dl-badge db-muted">Closed</span>
                    )}
                  </div>
                  <div className="dl-card" style={{ "--accent": "var(--gold)" } as React.CSSProperties}>
                    <div className="dl-icon">📅</div>
                    <div><div className="dl-label">Final Submission Closes</div><div className="dl-date">November 9, 2026</div></div>
                    {!finalExpired && finalDaysLeft !== null ? (
                      <span className="dl-badge db-gold">{finalDaysLeft} Day{finalDaysLeft === 1 ? "" : "s"} Left!</span>
                    ) : (
                      <span className="dl-badge db-muted">Closed</span>
                    )}
                  </div>
                  <div className="dl-card" style={{ "--accent": "var(--blue)" } as React.CSSProperties}>
                    <div className="dl-icon">🎤</div>
                    <div><div className="dl-label">Presentation Mode</div><div className="dl-date">Oral / Poster</div></div>
                  </div>
                </div>
                <div className="portal-box">
                  <h3>Ready to Submit?</h3>
                  <p>Processing Fee: <strong>₦3,000</strong> or <strong>$5 USD</strong>. Submit via the official ASM portal.</p>
                  <Link href="/register">🔗 Open Submission Portal <span aria-hidden="true">→</span></Link>
                </div>
              </Reveal>
              <Reveal delay={160}>
                <div className="guidelines-box">
                  <h3>Abstract Guidelines</h3>
                  <div className="gl-item"><div className="gl-dot" /><span>Must address <strong>one or two</strong> stated sub-themes</span></div>
                  <div className="gl-item"><div className="gl-dot" /><span>Maximum <strong>250 words</strong>, in four required parts</span></div>
                  <div className="gl-item"><div className="gl-dot" /><span><strong>Background</strong> (max 35) · <strong>Methods</strong> (max 80) · <strong>Results</strong> (max 100) · <strong>Conclusion</strong> (max 35 words)</span></div>
                  <div className="gl-item"><div className="gl-dot" /><span>Italicise <strong>organism and gene names</strong> (e.g. <em>Escherichia coli</em>) with the editor&apos;s formatting toolbar</span></div>
                  <div className="gl-item"><div className="gl-dot" /><span>Font: <strong>Times New Roman, Size 12</strong></span></div>
                  <div className="gl-item"><div className="gl-dot" /><span>Include <strong>all authors&apos; names and affiliations</strong></span></div>
                  <div className="gl-item"><div className="gl-dot" /><span>Corresponding author&apos;s <strong>email address required</strong></span></div>
                  <div className="gl-item"><div className="gl-dot" /><span>Processing fee: <strong>₦3,000</strong> or <strong>$5 USD</strong></span></div>
                  <div className="gl-item"><div className="gl-dot" /><span>Submit only via the <strong>official abstract portal</strong></span></div>
                </div>
                <div style={{ background: "#fff", borderRadius: "var(--r-lg)", padding: 24, marginTop: 16, border: "1px solid var(--line)" }}>
                  <h3 style={{ fontSize: 15, fontWeight: 700, color: "var(--ink)", marginBottom: 14 }}>Eligible Sub-Themes</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {ELIGIBLE_SUBTHEMES.map((s, i) => (
                      <div key={s.label} style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13, color: "var(--ink)" }}>
                        <span style={{ width: 22, height: 22, background: s.bg, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: s.color, fontSize: 10, fontWeight: 900, flexShrink: 0 }}>{i + 1}</span>
                        {s.label}
                      </div>
                    ))}
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ═══ REGISTRATION ═══ */}
        <section id="registration" className="section" aria-labelledby="reg-heading">
          <div className="wrap">
            <Reveal>
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>Registration &amp; Fees</span>
              <h2 className="headline" id="reg-heading">Secure Your Place</h2>
              <div className="rule" />
              <p className="body-lg">
                {registrationClosed ? (
                  <>Early/Regular registration has closed. <strong>Late registration</strong> is now open.</>
                ) : (
                  <>Early registration closes <strong>October 22, 2026</strong>. Register early and save.</>
                )}
              </p>
            </Reveal>
            <div style={{ marginTop: 40 }}>
              <div className="reg-switcher" role="tablist" aria-label="Registration period">
                <button className={regTab === "early" ? "rsw-btn active" : "rsw-btn"} role="tab" aria-selected={regTab === "early"} aria-controls="tab-early" onClick={() => setRegTab("early")}>
                  Early/Regular (Till Oct 22)
                </button>
                <button className={regTab === "late" ? "rsw-btn active" : "rsw-btn"} role="tab" aria-selected={regTab === "late"} aria-controls="tab-late" onClick={() => setRegTab("late")}>
                  Late Registration (After Oct 22)
                </button>
              </div>
              <Reveal>
                <div className="reg-table-wrap">
                  <table className="fee-table" id="tab-early" role="tabpanel" aria-label="Early registration fees" style={{ display: regTab === "early" ? undefined : "none" }}>
                    <thead><tr><th scope="col">Participant Category</th><th scope="col" style={{ textAlign: "right" }}>Fee</th></tr></thead>
                    <tbody>
                      {EARLY_FEES.map((f) => (
                        <tr key={f.cat} className={f.highlight ? "highlight" : undefined} style={f.accent ? { background: "var(--red-bg)" } : undefined}>
                          <td className="cat" style={f.accent ? { color: "var(--red)", fontWeight: 700 } : undefined}>{f.cat}</td>
                          <td className="amt" style={f.accent ? { color: "var(--red)" } : undefined}>{f.amt}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <table className="fee-table" id="tab-late" role="tabpanel" aria-label="Late registration fees" style={{ display: regTab === "late" ? undefined : "none" }}>
                    <thead><tr><th scope="col">Participant Category</th><th scope="col" style={{ textAlign: "right" }}>Fee</th></tr></thead>
                    <tbody>
                      {LATE_FEES.map((f) => (
                        <tr key={f.cat} className={f.highlight ? "highlight" : undefined} style={f.accent ? { background: "var(--red-bg)" } : undefined}>
                          <td className="cat" style={f.accent ? { color: "var(--red)", fontWeight: 700 } : undefined}>{f.cat}</td>
                          <td className="amt" style={f.accent ? { color: "var(--red)" } : undefined}>{f.amt}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Reveal>
              {/* Only shown while the saving is still actually available --
                  once Early/Regular has closed there's no equivalent tip for
                  Late rates (they only go up from here), so the box just
                  disappears rather than telling someone to "save money" by
                  registering before a date that's already passed. */}
              {!registrationClosed && (
                <Reveal>
                  <div className="reg-alert" role="note">
                    <span style={{ fontSize: 22, flexShrink: 0 }}>💡</span>
                    <div><strong>Save money:</strong> Register before October 22, 2026 for Early/Regular rates. Undergraduate students get the best rate: only ₦5,000 early.</div>
                  </div>
                </Reveal>
              )}
              <Reveal>
                <div className="reg-cta">
                  <Link href="/register-conference" className="btn btn-primary btn-lg">
                    🎟️ Register for the Conference →
                  </Link>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ═══ PAYMENT ═══ */}
        <section id="payment" className="section-sm" aria-labelledby="pay-heading">
          <div className="wrap">
            <Reveal>
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>Payment Details</span>
              <h2 className="headline" id="pay-heading">How to Pay</h2>
              <div className="rule" />
            </Reveal>
            <div className="pay-grid">
              <Reveal delay={80} className="pay-card">
                <span className="pay-label">Bank Transfer Details</span>
                <div className="pay-field">
                  <div className="pay-field-name">Bank</div>
                  <div className="pay-field-val">First Bank Nigeria</div>
                </div>
                <div className="pay-field">
                  <div className="pay-field-name">Account Name</div>
                  <div className="pay-field-val" style={{ fontSize: 15, lineHeight: 1.5 }}>American Society for Microbiology<br />(ASM) Nigeria</div>
                </div>
                <div className="pay-field">
                  <div className="pay-field-name">Account Number</div>
                  <div className="pay-acc">2047664724</div>
                  <button className="copy-btn" onClick={() => handleCopy("2047664724", "Account number copied!")} aria-label="Copy account number to clipboard">📋 Copy Number</button>
                </div>
              </Reveal>
              <Reveal delay={160} className="steps-col">
                <h3 className="subhead" style={{ color: "var(--ink)", marginBottom: 4 }}>3-Step Payment Process</h3>
                <p className="body" style={{ marginBottom: 20 }}>Simple, straightforward, and secure.</p>
                <div className="step-card"><div className="step-n">1</div><div><div className="step-h">Select your category</div><div className="step-p">Identify your participant category and the applicable fee from the registration table above.</div></div></div>
                <div className="step-card"><div className="step-n">2</div><div><div className="step-h">Transfer to ASM Nigeria</div><div className="step-p">Send payment to First Bank, Acc No: <strong>2047664724</strong>, ASM Nigeria.</div></div></div>
                <div className="step-card"><div className="step-n">3</div><div><div className="step-h">Upload your receipt</div><div className="step-p">Attach your bank receipt/teller when you register or submit your abstract. The admin confirms it from your account, no separate email needed.</div></div></div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ═══ ACCOMMODATION ═══ */}
        <section id="accommodation" className="section" aria-labelledby="accomm-heading">
          <div className="wrap">
            <Reveal>
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>Accommodation</span>
              <h2 className="headline" id="accomm-heading">Accommodation Options<br />in Abuja</h2>
              <div className="rule" />
              <p className="body-lg">From budget dormitory to luxury apartments, there are options to suit every traveller.</p>
            </Reveal>
            <div className="accomm-grid">
              {ACCOMMODATIONS.map((a, i) => (
                <Reveal key={a.name} delay={i * 80} className="accomm-card">
                  <div className={`ac-header ${a.header}`}>
                    <div className="ac-name">{a.name}</div>
                    <div className="ac-distance">🚗 {a.distance}</div>
                  </div>
                  <div className="ac-body">
                    {a.rows.map((r) => (
                      <div className="ac-row" key={r.type}><span className="ac-type">{r.type}</span><span className="ac-price">{r.price}</span></div>
                    ))}
                  </div>
                </Reveal>
              ))}
              <Reveal delay={3 * 80} className="accomm-card">
                <div className="ac-header ac-h-gold">
                  <div className="ac-name">AES Luxury Apartments</div>
                  <div className="ac-distance">🚗 5–7 minutes (5–7km) to the conference venue</div>
                </div>
                <div className="ac-body">
                  <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto", fontSize: 11, fontWeight: 700, color: "var(--muted)", padding: "8px 0 6px", borderBottom: "2px solid var(--line)", gap: 4 }}>
                    <span>Room Type</span><span style={{ padding: "0 8px" }}>Single</span><span>Double</span>
                  </div>
                  {AES_ROOMS.map((r) => (
                    <div className="ac-row" key={r.type} style={{ display: "grid", gridTemplateColumns: "1fr auto auto" }}>
                      <span className="ac-type">{r.type}</span>
                      <span className="ac-price" style={{ padding: "0 8px" }}>{r.single}</span>
                      <span className="ac-price">{r.double}</span>
                    </div>
                  ))}
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ═══ VENUE ═══ */}
        <section id="venue" className="section" aria-labelledby="venue-heading">
          <div className="wrap">
            <Reveal>
              <span className="caption eyebrow">Conference Venue</span>
              <h2 className="headline" id="venue-heading">National Open University<br />of Nigeria, Abuja</h2>
              <div className="rule" />
            </Reveal>
            <div className="venue-grid">
              <Reveal delay={80} className="venue-facts">
                <div className="vf-card"><div className="vf-label">📍 Address</div><div className="vf-val">Conference Centre, Besides the Library,<br />Opposite the Convocation Square,<br /><strong style={{ color: "var(--gold)" }}>National Open University of Nigeria (NOUN)</strong><br />Abuja Headquarters, FCT</div></div>
                <div className="vf-card"><div className="vf-label">📅 Dates</div><div className="vf-val"><strong style={{ color: "#fff" }}>22nd – 25th November 2026</strong><br /><span style={{ fontSize: 13, color: "rgba(255,255,255,.5)" }}>4 full days of science and dialogue</span></div></div>
                <div className="vf-card"><div className="vf-label">🌐 Format</div><div className="vf-val"><strong style={{ color: "var(--gold)" }}>HYBRID</strong>: Attend in Abuja or join virtually from anywhere in the world</div></div>
              </Reveal>
              <Reveal delay={160} className="venue-map">
                <iframe
                  className="venue-map-frame"
                  title="National Open University of Nigeria, Abuja Headquarters map"
                  src="https://www.google.com/maps?q=National+Open+University+of+Nigeria+Abuja&output=embed"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
                <div className="venue-map-caption">
                  <div>
                    <div className="mp-name">National Open University of Nigeria, Abuja Headquarters</div>
                    <div className="mp-addr">Conference Centre &middot; FCT, Nigeria</div>
                  </div>
                  <a href="https://maps.google.com/?q=National+Open+University+of+Nigeria+Abuja" target="_blank" rel="noopener noreferrer" aria-label="Open NOUN Abuja in Google Maps">Open in Maps →</a>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ═══ FAQ ═══ */}
        <section id="faq" className="section" aria-labelledby="faq-heading">
          <div className="wrap">
            <Reveal className="reveal-center" style={{ textAlign: "center" } as React.CSSProperties}>
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>Frequently Asked Questions</span>
              <h2 className="headline" id="faq-heading">Got Questions?</h2>
              <div className="rule rule-center" />
              <p className="body-lg">Everything you need to know before you register or submit.</p>
            </Reveal>
            <div className="faq-list" role="list">
              {FAQS.map((item, i) => (
                <div className={openFaq === i ? "faq-item open" : "faq-item"} role="listitem" key={item.q}>
                  <div
                    className="faq-q"
                    onClick={() => toggleFaq(i)}
                    role="button"
                    tabIndex={0}
                    aria-expanded={openFaq === i}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleFaq(i) } }}
                  >
                    {item.q}<span className="faq-arrow" aria-hidden="true">⌄</span>
                  </div>
                  <div className="faq-a">{item.a}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ CONTACTS ═══ */}
        <section id="contacts" className="section" aria-labelledby="contacts-heading">
          <div className="wrap">
            <Reveal>
              <span className="caption eyebrow" style={{ color: "var(--red)" }}>Get in Touch</span>
              <h2 className="headline" id="contacts-heading">Contact &amp; Enquiries</h2>
              <div className="rule" />
            </Reveal>
            <div className="contacts-grid">
              <Reveal delay={80} className="contact-col contact-col-left">
                <div className="cg-title">Organizing Committee</div>
                <div className="contact-list contact-list-spread">
                  {COMMITTEE.map((c) => (
                    <div className="contact-card" key={c.name}>
                      <div className="cc-av">{c.initials}</div>
                      <div>
                        <div className="cc-name">{c.name}</div>
                        <div className="cc-role">{c.role}</div>
                        <a href={`tel:${c.tel}`} className="cc-phone">📞 {c.phone}</a>
                      </div>
                    </div>
                  ))}
                </div>
              </Reveal>
              <Reveal delay={160} className="contact-col">
                <div className="cg-title">Secretariat Contacts</div>
                <div className="contact-list">
                  {SECRETARIAT.map((c) => (
                    <div className="contact-card" key={c.name}>
                      <div className="cc-av">{c.initials}</div>
                      <div>
                        <div className="cc-name">{c.name}</div>
                        <div className="cc-role">{c.role}</div>
                        <a href={`tel:${c.tel}`} className="cc-phone">📞 {c.phone}</a>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="sec-box">
                  <div className="sec-box-title">📮 Conference Email</div>
                  <div className="sec-row"><span>✉️</span><a href={`mailto:${SECRETARIAT_EMAIL}`}>{SECRETARIAT_EMAIL}</a></div>
                  <div className="sec-member-label">Become a Member</div>
                  <div className="sec-row"><span>🌐</span><a href="https://asm.org/membership" target="_blank" rel="noopener noreferrer">asm.org/membership</a></div>
                  <p className="sec-member-note">Subscribe to Global Outreach membership, free of cost for Nigeria and other LMICs.</p>
                  <div style={{ marginTop: 20 }}>
                    <button className="btn btn-secondary btn-block" onClick={openContactModal}>✉️ Send a Message</button>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ═══ PARTNERSHIP & SPONSORSHIP ═══ */}
        <section id="partners" className="section section-dark" aria-labelledby="partners-heading">
          <div className="wrap">
            <Reveal>
              <span className="caption eyebrow" style={{ color: "var(--gold)" }}>Partner With Us</span>
              <h2 className="headline" id="partners-heading" style={{ color: "#fff" }}>
                Partnership &amp; Sponsorship
              </h2>
              <div className="rule" />
              <p className="body-lg" style={{ color: "rgba(255,255,255,.7)" }}>
                ASM Nigeria 2026 brings together researchers, clinicians, policymakers, and industry
                leaders from across Nigeria and beyond. Partnering with the conference puts your
                organization in front of this community through exhibition space, brand visibility,
                and direct engagement with the next generation of microbial scientists.
              </p>
            </Reveal>
            <div className="why-grid" style={{ marginTop: 40 }}>
              {PARTNER_BENEFITS.map((b, i) => (
                <Reveal key={b.title} delay={(i % 4) * 80} className="why-card why-card-dark">
                  <div className={`why-icon ${b.accent}`}>{b.icon}</div>
                  <h3 className="why-title" style={{ color: "#fff" }}>{b.title}</h3>
                  <p className="why-desc" style={{ color: "rgba(255,255,255,.6)" }}>{b.desc}</p>
                </Reveal>
              ))}
            </div>
            {PARTNERS.length > 0 && (
              <Reveal delay={120} className="partner-logos-block">
                <h3 className="partner-logos-heading">Our Partners &amp; Sponsors</h3>
                <div className="partner-carousel">
                  <button
                    type="button"
                    className="pc-arrow pc-arrow-left"
                    onClick={() => scrollPartners(-1)}
                    aria-label="Scroll partners left"
                    disabled={!partnersScroll.left}
                  >
                    ‹
                  </button>
                  <div className="pc-track" ref={partnersScrollRef}>
                    {PARTNERS.map((p) => (
                      <a
                        key={p.name}
                        {...(p.url
                          ? { href: p.url, target: "_blank", rel: "noopener noreferrer" }
                          : {})}
                        className="pc-card"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.logo} alt={p.name} className="pc-logo" />
                        <div className="pc-name">{p.name}</div>
                        <div className="pc-desc">{p.desc}</div>
                      </a>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="pc-arrow pc-arrow-right"
                    onClick={() => scrollPartners(1)}
                    aria-label="Scroll partners right"
                    disabled={!partnersScroll.right}
                  >
                    ›
                  </button>
                </div>
              </Reveal>
            )}
            <Reveal delay={160} className="partners-cta">
              <p>Interested in partnering or sponsoring? We&apos;ll share tiers, packages, and pricing directly.</p>
              <div className="hero-actions" style={{ justifyContent: "center" }}>
                <button className="btn btn-primary" onClick={openContactModal}>🤝 Become a Partner</button>
                {PARTNERS.length > 0 && (
                  <Link href="/partners" className="btn btn-secondary">
                    View All Partners →
                  </Link>
                )}
              </div>
            </Reveal>
          </div>
        </section>

        {EXHIBITORS.length > 0 && (
          <section id="exhibitors" className="section" aria-labelledby="exhibitors-heading">
            <div className="wrap">
              <Reveal>
                <span className="caption eyebrow" style={{ color: "var(--blue)" }}>Exhibiting</span>
                <h2 className="headline" id="exhibitors-heading">Exhibitors</h2>
                <div className="rule" />
              </Reveal>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 340px))",
                  gap: 32,
                  justifyContent: "center",
                  marginTop: 32,
                }}
              >
                {EXHIBITORS.map((e, i) => (
                  <Reveal key={e.name} delay={(i % 3) * 80} className="partner-full-card">
                    <a href={e.url} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={e.image}
                        alt={e.name}
                        style={{ width: "100%", borderRadius: 12, display: "block", marginBottom: 16 }}
                      />
                    </a>
                    <h3 className="pfc-name">{e.name}</h3>
                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
                      <a href={e.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                        Visit Website ↗
                      </a>
                      <a href={`tel:${e.phone}`} className="btn btn-secondary">
                        Call Us
                      </a>
                    </div>
                  </Reveal>
                ))}
              </div>
              <Reveal delay={120} style={{ textAlign: "center", marginTop: 32 }}>
                <Link href="/partners" className="btn btn-secondary">
                  View All Partners &amp; Exhibitors →
                </Link>
              </Reveal>
            </div>
          </section>
        )}
      </main>

      {/* ═══ FOOTER ═══ */}
      <footer role="contentinfo">
        <div className="footer-top">
          <div className="wrap">
            <div className="footer-grid">
              <div className="footer-brand">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/asm-logo.png"
                  alt="ASM: Microbes Make Our World"
                  style={{ height: 36, width: "auto", objectFit: "contain", filter: "brightness(0) invert(1)", marginBottom: 12, display: "block" }}
                />
                <div className="fb-tagline">One Health. One Future. One Scientific Community.</div>
                <div className="fb-desc">The Maiden American Society for Microbiology Nigeria Conference brings together One Health scientists and stakeholders for four days of science, dialogue, and discovery in Abuja.</div>
              </div>
              {/* Grouped so mobile can lay these three out as a 3-column
                  row beneath the brand block, instead of each heading's
                  list stacking full-width one after another. */}
              <div className="footer-nav-cols">
                <div className="footer-col">
                  <h4>Conference</h4>
                  <ul>
                    <li><a href="#about">About the Conference</a></li>
                    <li><a href="#president-message">President&apos;s Message</a></li>
                    <li><a href="#why">Why Attend</a></li>
                    <li><a href="#themes">Sub-Themes</a></li>
                    <li><a href="#programme">Programme</a></li>
                    <li><Link href="/speakers">Speakers</Link></li>
                    <li><Link href="/awardees">Awardees</Link></li>
                    <li><Link href="/schedule">Schedule</Link></li>
                    <li><Link href="/partners">Partners</Link></li>
                    <li><a href="#planning-committee">Planning Committee</a></li>
                  </ul>
                </div>
                <div className="footer-col">
                  <h4>Participate</h4>
                  <ul>
                    <li><Link href="/register">Submit Abstract</Link></li>
                    <li><a href="#registration">Register</a></li>
                    <li><Link href="/register-workshop">Register for Workshop</Link></li>
                    <li><a href="#payment">Payment</a></li>
                    <li><a href="#accommodation">Accommodation</a></li>
                    <li><Link href="/feedback">Share Feedback</Link></li>
                  </ul>
                </div>
                <div className="footer-col">
                  <h4>Information</h4>
                  <ul>
                    <li><a href="#venue">Venue</a></li>
                    <li><a href="#faq">FAQ</a></li>
                    <li><a href="#contacts">Contact</a></li>
                    <li><Link href="/terms">Terms</Link></li>
                    <li><Link href="/privacy">Privacy</Link></li>
                    <li><a href="https://www.asm.org" target="_blank" rel="noopener noreferrer">ASM Global ↗</a></li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <div className="wrap">
            &copy; 2026 ASM Country Ambassador to Nigeria Project Fund
          </div>
        </div>
      </footer>

      {/* ═══ CONTACT MODAL ═══ */}
      <div
        className={contactOpen ? "overlay open" : "overlay"}
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-modal-title"
        onClick={(e) => { if (e.target === e.currentTarget) setContactOpen(false) }}
      >
        <div className="modal">
          <button className="modal-close" onClick={() => setContactOpen(false)} aria-label="Close contact form">✕</button>
          <h2 id="contact-modal-title">Send a Message</h2>
          <p className="modal-sub">We&apos;ll respond within 2 working days.</p>
          <form onSubmit={handleContactSubmit} noValidate>
            {contactError && <p className="form-note">{contactError}</p>}
            <div className="form-group">
              <label className="form-label" htmlFor="c-name">Your Name <span className="req">*</span></label>
              <input id="c-name" className="form-control" type="text" placeholder="Dr. John Smith" required autoComplete="name"
                value={contactForm.name} onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="c-email">Email Address <span className="req">*</span></label>
              <input id="c-email" className="form-control" type="email" placeholder="you@example.com" required autoComplete="email"
                value={contactForm.email} onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="c-subject">Subject</label>
              <select id="c-subject" className="form-control form-select"
                value={contactForm.subject} onChange={(e) => setContactForm((f) => ({ ...f, subject: e.target.value }))}>
                <option>General Enquiry</option>
                <option>Abstract Submission</option>
                <option>Registration Help</option>
                <option>Payment Confirmation</option>
                <option>Accommodation</option>
                <option>Speaking Opportunity</option>
                <option>Sponsorship</option>
                <option>Media / Press</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="c-msg">Message <span className="req">*</span></label>
              <textarea id="c-msg" className="form-control" rows={4} placeholder="Write your message here…" required style={{ resize: "vertical" }}
                value={contactForm.message} onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))} />
            </div>
            {/* Honeypot -- hidden from real visitors, left blank; bots that fill every field trip it. */}
            <div className="honeypot-field" aria-hidden="true">
              <label htmlFor="c-hptrap">Leave this field empty</label>
              <input id="c-hptrap" name="hpTrap" type="text" tabIndex={-1} autoComplete="nope"
                value={contactForm.hpTrap} onChange={(e) => setContactForm((f) => ({ ...f, hpTrap: e.target.value }))} />
            </div>
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={contactStatus === "pending"}>
              {contactStatus === "pending" ? "Sending…" : "📤 Send Message"}
            </button>
          </form>
        </div>
      </div>

      <div className={toast ? "toast show" : "toast"} role="status" aria-live="polite">{toast}</div>

      <button
        type="button"
        className={showBackToTop ? "back-to-top show" : "back-to-top"}
        onClick={scrollToTop}
        aria-label="Back to top"
      >
        ↑
      </button>
    </div>
  )
}
