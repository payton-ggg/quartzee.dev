import type { StoryContent } from "./types";

export const STORY: StoryContent = {
  person: {
    name: "Platon",
    displayName: "PLATON",
    mainSite: "https://platon.best",
  },

  site: {
    url: "https://story.platon.best",
    name: "Platon — Story",
    title: "Platon — a night in the museum",
    description:
      "The life of Platon as an interactive 3D journey through a museum at night: from the rotunda of the philosophers, up a colonnade, through four firelit halls — sport, school, code and business — and out into the dawn.",
    keywords: [
      "Platon",
      "portfolio",
      "personal story",
      "frontend engineer",
      "full stack engineer",
      "3D website",
      "three.js",
      "WebGL",
      "interactive storytelling",
      "Plato",
    ],
  },

  /** Photos in the swarm around Plato on the way up. */
  tunnel: [
    { src: "/photos/tunnel-1.webp", alt: "Platon behind a bouquet of lilac chrysanthemums" },
    { src: "/photos/tunnel-3.webp", alt: "Four friends at night, in costume" },
    { src: "/photos/tunnel-2.webp", alt: "Platon in a gym mirror" },
    { src: "/photos/tunnel-4.webp", alt: "Platon cheek to cheek with a girl" },
    { src: "/photos/tunnel-5.webp", alt: "Platon on a sunny pavement, looking down" },
    { src: "/photos/tunnel-6.webp", alt: "Friends in white shirts on a school basketball court" },
    { src: "/photos/tunnel-7.webp", alt: "Platon kissing a newborn on the head" },
    { src: "/photos/tunnel-8.webp", alt: "Platon with a big bouquet of roses in the street" },
    { src: "/photos/tunnel-9.webp", alt: "Seven friends together after training" },
    { src: "/photos/tunnel-10.webp", alt: "Platon in a white T-shirt, a mirror selfie" },
    { src: "/photos/tunnel-11.webp", alt: "A night selfie with bunny-ear filters" },
    { src: "/photos/tunnel-12.webp", alt: "Platon in a gym mirror, after a set" },
  ],

  copy: {
    intro: {
      kicker: "A life, told in a museum at night",
      subtitle: "named after the philosopher",
      hint: "Scroll",
    },
    bridge: {
      text: "The beginning is the most important part of the work.",
      cite: "Plato · Republic II, 377a",
    },
    tour: [
      {
        at: "socrates",
        kicker: "The teacher",
        title: "Socrates",
        quote: "The unexamined life is not worth living.",
        cite: "Plato · Apology 38a",
        side: "right",
      },
      {
        at: "academy",
        kicker: "The Academy",
        title: "Let no one ignorant of geometry enter",
        quote: "",
        cite: "Over the door of Plato's Academy, by tradition",
        side: "left",
      },
      {
        at: "aristotle",
        kicker: "The student",
        title: "Aristotle",
        quote: "All men by nature desire to know.",
        cite: "Aristotle · Metaphysics I, 980a",
        side: "left",
      },
    ],
    outro: {
      kicker: "Out of the cave",
      title: "Into the light",
      subtitle: "the story goes on today",
      cta: "Back to today — platon.best",
    },
    ogTagline: "A night in the museum",
  },

  worlds: [
    {
      id: "sport",
      numeral: "I",
      name: "Sport",
      tagline: "discipline, body, will",
      hall: "sport",
      hallName: "The Gallery",
      chapters: [
        {
          id: "sport-1",
          photo: "/photos/sport-1.webp",
          title: "First training",
          years: "From age five",
          body: "Karate at five, and five years of it. Football until twelve, then a year of sambo and jiu-jitsu, a year of boxing and water polo. Every sport left something behind.",
        },
        {
          id: "sport-2",
          photo: "/photos/sport-2.webp",
          title: "Rowing, then iron",
          years: "Then — now",
          body: "Rowing is where it paid off: Candidate Master of Sport, Ukrainian championship medals, top 15 juniors in the country over 500 m. Now the gym, Mike Mentzer's way: supersets, every set to failure.",
        },
      ],
    },
    {
      id: "school",
      numeral: "II",
      name: "School",
      tagline: "the academy",
      hall: "school",
      hallName: "The Library",
      chapters: [
        {
          id: "school-1",
          photo: "/photos/school-1.webp",
          title: "Olympiads",
          years: "School years",
          body: "Programming olympiads, all the way to the national stage. Two research papers, both awarded at the national level in Ukraine.",
        },
        {
          id: "school-2",
          photo: "/photos/school-2.webp",
          title: "Not by the grades",
          years: "School years",
          body: "On paper I was a poor student. In person, teachers saw a sharp mind and the soft skills to match, so the respect came, and the marks with it.",
        },
      ],
    },
    {
      id: "code",
      numeral: "III",
      name: "Code",
      tagline: "learning to speak to machines",
      hall: "code",
      hallName: "The Hall of Windows",
      chapters: [
        {
          id: "code-1",
          photo: "/photos/code-1.webp",
          video: "/photos/code-1.mp4",
          title: "Hello, world",
          years: "2020",
          body: "An ITProger course, then straight into freelance and clients of my own. My father is well known in the industry, so serious work came early: a landing page and an ordering menu for a café.",
        },
        {
          id: "code-2",
          photo: "/photos/code-2.webp",
          title: "Engineer",
          years: "Then — now",
          body: "Then bigger builds: full online stores with the infrastructure behind them. The rest is in my CV, on platon.best.",
        },
      ],
    },
    {
      id: "business",
      numeral: "IV",
      name: "Business",
      tagline: "trade and risk",
      hall: "business",
      hallName: "The Treasury",
      chapters: [
        {
          id: "business-1",
          photo: "/photos/business-1.webp",
          title: "Money loves silence",
          years: "To be continued",
          body: "When there is something worth telling, I will tell it.",
        },
      ],
    },
  ],
};
