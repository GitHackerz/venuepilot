import {
  LocaleCode,
  PrismaClient,
  PublicationStatus,
  RoomIntensity,
  SlotStatus,
} from "@prisma/client";
import { addDays, format } from "date-fns";
import { fromZonedTime } from "date-fns-tz";

const prisma = new PrismaClient();

const venueSeed = {
  slug: "venuepilot-demo",
  name: "VenuePilot Escape Game",
  countryCode: "TN",
  city: "Tunis",
  neighborhood: "Menzah 7",
  streetAddress: null,
  timezone: "Africa/Tunis",
  phone: "+216 25 499 810",
  email: null,
  mapUrl: "https://www.google.com/maps/place/The+Room+Escape+Game/@36.8536969,10.1689287,17z/",
  latitude: 36.8536969,
  longitude: 10.1689287,
};

const roomSeeds = [
  {
    sourceId: "6750cb405bb93f23ec7d180c",
    slug: "saw-chapter-1",
    category: "Thriller",
    operationalGroupKey: "legacy-scenario:67166ce658e1a7f007d0ee32",
    durationMinutes: 60,
    minPlayers: 2,
    maxPlayers: 8,
    intensity: RoomIntensity.MEDIUM,
    successRate: 24,
    image: "/media/saw-1.jpg",
    imageSize: [686, 386] as const,
    translations: {
      fr: {
        name: "Saw — Chapitre I",
        synopsis: "Un jeu où chaque seconde compte.",
        description:
          "Une voix résonne dans l’obscurité. Votre équipe a soixante minutes pour déjouer les énigmes et retrouver la sortie.",
        expectations: ["Observation", "Communication", "Défi sous pression"],
      },
      en: {
        name: "Saw — Chapter I",
        synopsis: "A game where every second counts.",
        description:
          "A voice echoes through the darkness. Your team has sixty minutes to solve the puzzles and find the way out.",
        expectations: ["Observation", "Communication", "A challenge under pressure"],
      },
      ar: {
        name: "سو — الفصل الأول",
        synopsis: "لعبة تحسب فيها كل ثانية.",
        description:
          "يتردد صوت في الظلام. أمام فريقكم ستون دقيقة لحل الألغاز والعثور على طريق الخروج.",
        expectations: ["الملاحظة", "التواصل", "تحدٍ تحت الضغط"],
      },
    },
  },
  {
    sourceId: "6750cbb85bb93f23ec7d1811",
    slug: "saw-chapter-2",
    category: "Thriller",
    operationalGroupKey: "legacy-scenario:67166ce658e1a7f007d0ee32",
    durationMinutes: 60,
    minPlayers: 3,
    maxPlayers: 8,
    intensity: RoomIntensity.HIGH,
    successRate: 2.8,
    image: "/media/saw-2.jpg",
    imageSize: [275, 183] as const,
    translations: {
      fr: {
        name: "Saw — Chapitre II",
        synopsis: "La suite pousse votre équipe encore plus loin.",
        description:
          "Une nouvelle épreuve exige observation, sang-froid et cohésion. Vous avez soixante minutes pour en sortir.",
        expectations: ["Énigmes exigeantes", "Travail d’équipe", "Atmosphère thriller"],
      },
      en: {
        name: "Saw — Chapter II",
        synopsis: "The next chapter pushes your team further.",
        description:
          "A new trial demands observation, composure and teamwork. You have sixty minutes to make it out.",
        expectations: ["Demanding puzzles", "Teamwork", "Thriller atmosphere"],
      },
      ar: {
        name: "سو — الفصل الثاني",
        synopsis: "فصل جديد يدفع فريقكم إلى أبعد من ذلك.",
        description:
          "اختبار جديد يحتاج إلى الملاحظة ورباطة الجأش والعمل الجماعي. أمامكم ستون دقيقة للخروج.",
        expectations: ["ألغاز صعبة", "عمل جماعي", "أجواء تشويق"],
      },
    },
  },
  {
    sourceId: "6750cc0c5bb93f23ec7d1816",
    slug: "pirates-des-caraibes",
    category: "Aventure",
    operationalGroupKey: "legacy-scenario:6717f6e524efc03c9b3f6459",
    durationMinutes: 60,
    minPlayers: 2,
    maxPlayers: 6,
    intensity: RoomIntensity.MEDIUM,
    successRate: 56,
    image: "/media/pirates.jpg",
    imageSize: [1248, 651] as const,
    translations: {
      fr: {
        name: "Pirates des Caraïbes",
        synopsis: "Le trésor est à vous, si vous osez le chercher.",
        description:
          "À bord du navire de Barbe Noire, déjouez les pièges et retrouvez les lingots avant que le temps ne vous rattrape.",
        expectations: ["Aventure", "Fouille", "Énigmes en équipe"],
      },
      en: {
        name: "Pirates of the Caribbean",
        synopsis: "The treasure is yours—if you dare to find it.",
        description:
          "Aboard Blackbeard’s ship, evade the traps and recover the gold before time catches up with you.",
        expectations: ["Adventure", "Searching", "Team puzzles"],
      },
      ar: {
        name: "قراصنة الكاريبي",
        synopsis: "الكنز لكم، إن تجرأتم على البحث عنه.",
        description: "على متن سفينة بلاكبيرد، تجاوزوا الفخاخ واعثروا على الذهب قبل نفاد الوقت.",
        expectations: ["مغامرة", "بحث", "ألغاز جماعية"],
      },
    },
  },
  {
    sourceId: "6750cc475bb93f23ec7d181b",
    slug: "le-cannibal",
    category: "Horreur",
    operationalGroupKey: "legacy-scenario:671781584f0dd0fcd5cfe412",
    durationMinutes: 60,
    minPlayers: 3,
    maxPlayers: 8,
    intensity: RoomIntensity.HIGH,
    successRate: 0,
    image: "/media/cannibal.jpg",
    imageSize: [1252, 645] as const,
    translations: {
      fr: {
        name: "Le Cannibal",
        synopsis: "Une enquête qui ne devait pas devenir la vôtre.",
        description:
          "Suivez les traces d’un journaliste disparu dans un ancien hôpital où chaque couloir vous rapproche du Dr Lecter.",
        expectations: ["Enquête", "Ambiance horrifique", "Décisions sous pression"],
      },
      en: {
        name: "The Cannibal",
        synopsis: "An investigation that was never meant to become yours.",
        description:
          "Follow a missing journalist’s trail through an abandoned hospital where every corridor leads closer to Dr Lecter.",
        expectations: ["Investigation", "Horror atmosphere", "Decisions under pressure"],
      },
      ar: {
        name: "آكل لحوم البشر",
        synopsis: "تحقيق لم يكن من المفترض أن يصبح تحقيقكم.",
        description:
          "تتبعوا آثار صحفي مفقود داخل مستشفى مهجور، حيث يقربكم كل ممر من الدكتور ليكتر.",
        expectations: ["تحقيق", "أجواء رعب", "قرارات تحت الضغط"],
      },
    },
  },
  {
    sourceId: "6750cd8fe5a1b3b2169e1473",
    slug: "guantanamo",
    category: "Évasion",
    operationalGroupKey: "legacy-scenario:674703a21a588f4087c63601",
    durationMinutes: 60,
    minPlayers: 4,
    maxPlayers: 9,
    intensity: RoomIntensity.HIGH,
    successRate: 11,
    image: "/media/guantanamo.jpg",
    imageSize: [557, 400] as const,
    translations: {
      fr: {
        name: "Guantánamo",
        synopsis: "L’évasion est votre seul choix.",
        description:
          "Suivez les indices d’un gardien et trouvez votre chemin vers la liberté avant que le temps ne s’écoule.",
        expectations: ["Évasion", "Coordination", "Course contre la montre"],
      },
      en: {
        name: "Guantánamo",
        synopsis: "Escape is your only choice.",
        description:
          "Follow a guard’s clues and find your path to freedom before your time runs out.",
        expectations: ["Escape", "Coordination", "A race against time"],
      },
      ar: {
        name: "غوانتانامو",
        synopsis: "الهروب هو خياركم الوحيد.",
        description: "اتبعوا أدلة الحارس واعثروا على طريق الحرية قبل نفاد الوقت.",
        expectations: ["هروب", "تنسيق", "سباق مع الزمن"],
      },
    },
  },
  {
    sourceId: "6750cea3595fcf9358878636",
    slug: "mafia",
    category: "Infiltration",
    operationalGroupKey: "legacy-scenario:671a39428fd405a84502108f",
    durationMinutes: 60,
    minPlayers: 3,
    maxPlayers: 9,
    intensity: RoomIntensity.HIGH,
    successRate: 16,
    image: "/media/mafia.jpg",
    imageSize: [1081, 1350] as const,
    translations: {
      fr: {
        name: "Mafia",
        synopsis: "Le cartel ne tombera pas tout seul.",
        description:
          "Infiltrez l’organisation, cherchez les preuves et sortez avant que votre couverture ne vole en éclats.",
        expectations: ["Infiltration", "Recherche d’indices", "Stratégie d’équipe"],
      },
      en: {
        name: "Mafia",
        synopsis: "The cartel will not fall on its own.",
        description:
          "Infiltrate the organisation, uncover the evidence and get out before your cover is blown.",
        expectations: ["Infiltration", "Clue hunting", "Team strategy"],
      },
      ar: {
        name: "المافيا",
        synopsis: "لن تسقط العصابة وحدها.",
        description: "تسللوا إلى المنظمة وابحثوا عن الأدلة واخرجوا قبل انكشاف مهمتكم.",
        expectations: ["تسلل", "بحث عن الأدلة", "استراتيجية جماعية"],
      },
    },
  },
] as const;

const permissionSeeds = [
  ["dashboard:read", "View the staff operations dashboard"],
  ["booking:read", "View bookings and customer contact details"],
  ["booking:write", "Create and transition bookings"],
  ["booking:export", "Export filtered booking data"],
  ["schedule:read", "View schedules and slot availability"],
  ["schedule:write", "Manage schedules and slot availability"],
  ["catalogue:read", "View room content and media metadata"],
  ["catalogue:write", "Manage room content and media"],
  ["customer:read", "View customer history and contact details"],
  ["customer:write", "Add internal customer notes"],
  ["team-building:read", "View corporate enquiry details"],
  ["team-building:write", "Manage corporate enquiry pipeline"],
  ["pricing:read", "View pricing rules and versions"],
  ["pricing:write", "Manage effective price rules"],
  ["notifications:read", "View the personal staff notification inbox"],
  ["notifications:write", "Manage notification receipts and device subscriptions"],
  ["reports:read", "View authoritative operational reports"],
  ["staff:read", "View staff accounts and assigned roles"],
  ["staff:write", "Manage staff accounts and permissions"],
  ["integrations:read", "View redacted integration capability status"],
  ["audit:read", "Read security and operational audit events"],
  ["settings:read", "View approved venue settings"],
  ["settings:write", "Manage approved venue settings"],
] as const;

const rolePermissionSeeds: Record<string, readonly string[]> = {
  owner: permissionSeeds.map(([key]) => key),
  // Preserve legacy staff assignments during rollout. `administrator` remains
  // a full-access alias until owners explicitly migrate those accounts.
  administrator: permissionSeeds.map(([key]) => key),
  manager: [
    "dashboard:read",
    "booking:read",
    "booking:write",
    "booking:export",
    "schedule:read",
    "schedule:write",
    "catalogue:read",
    "catalogue:write",
    "customer:read",
    "customer:write",
    "team-building:read",
    "team-building:write",
    "pricing:read",
    "notifications:read",
    "notifications:write",
    "reports:read",
    "staff:read",
    "integrations:read",
    "audit:read",
    "settings:read",
  ],
  subadmin: [
    "dashboard:read",
    "booking:read",
    "booking:write",
    "booking:export",
    "schedule:read",
    "schedule:write",
    "catalogue:read",
    "catalogue:write",
    "customer:read",
    "customer:write",
    "team-building:read",
    "team-building:write",
    "pricing:read",
    "notifications:read",
    "notifications:write",
    "reports:read",
    "staff:read",
    "integrations:read",
    "audit:read",
    "settings:read",
  ],
  reception: [
    "dashboard:read",
    "booking:read",
    "booking:write",
    "schedule:read",
    "customer:read",
    "customer:write",
    "notifications:read",
    "notifications:write",
  ],
  game_master: [
    "dashboard:read",
    "schedule:read",
    "catalogue:read",
    "notifications:read",
    "notifications:write",
  ],
};

async function seed(): Promise<void> {
  try {
    const venue = await prisma.venue.upsert({
      where: { slug: venueSeed.slug },
      create: venueSeed,
      update: venueSeed,
    });

    for (const roomSeed of roomSeeds) {
      const roomData = {
        venueId: venue.id,
        slug: roomSeed.slug,
        category: roomSeed.category,
        durationMinutes: roomSeed.durationMinutes,
        minPlayers: roomSeed.minPlayers,
        maxPlayers: roomSeed.maxPlayers,
        intensity: roomSeed.intensity,
        successRate: roomSeed.successRate,
        publicationStatus: PublicationStatus.PUBLISHED,
        operationalGroupKey: roomSeed.operationalGroupKey,
        sourceCollection: "chapters",
      };
      const room = await prisma.room.upsert({
        where: { sourceId: roomSeed.sourceId },
        create: { ...roomData, sourceId: roomSeed.sourceId },
        update: roomData,
      });

      for (const locale of Object.values(LocaleCode)) {
        const copy = roomSeed.translations[locale];
        const translation = {
          name: copy.name,
          synopsis: copy.synopsis,
          description: copy.description,
          seoDescription: `${copy.name} — ${copy.synopsis}`,
          expectations: [...copy.expectations],
          suitabilityNotes: [],
        };
        await prisma.roomTranslation.upsert({
          where: { roomId_locale: { roomId: room.id, locale } },
          create: { roomId: room.id, locale, ...translation },
          update: translation,
        });
      }

      const mediaData = {
        roomId: room.id,
        kind: "IMAGE",
        url: roomSeed.image,
        posterUrl: null,
        alt: Object.fromEntries(
          Object.entries(roomSeed.translations).map(([locale, copy]) => [
            locale,
            locale === "ar" ? `ملصق تجربة ${copy.name}` : `Affiche de l’expérience ${copy.name}`,
          ])
        ),
        width: roomSeed.imageSize[0],
        height: roomSeed.imageSize[1],
        contentHash: null,
        sortOrder: 0,
        isHero: true,
      };
      const existingMedia = await prisma.mediaAsset.findFirst({
        where: { roomId: room.id, isHero: true },
      });
      if (existingMedia) {
        await prisma.mediaAsset.update({ where: { id: existingMedia.id }, data: mediaData });
      } else {
        await prisma.mediaAsset.create({ data: mediaData });
      }
    }

    const priceSeeds = [
      { sourceId: "6799062efe818905cd652d3f", minPlayers: 2, maxPlayers: 2, unitAmount: 40_000 },
      { sourceId: "67990637fe818905cd652d42", minPlayers: 3, maxPlayers: 3, unitAmount: 35_000 },
      { sourceId: "67990643fe818905cd652d45", minPlayers: 4, maxPlayers: null, unitAmount: 30_000 },
    ] as const;
    for (const price of priceSeeds) {
      const data = {
        venueId: venue.id,
        minPlayers: price.minPlayers,
        maxPlayers: price.maxPlayers,
        unitAmount: price.unitAmount,
        currency: "TND",
        effectiveFrom: new Date("2025-01-28T00:00:00.000Z"),
        effectiveTo: null,
        active: true,
        sourceCollection: "prices",
      };
      await prisma.priceRule.upsert({
        where: { sourceId: price.sourceId },
        create: { ...data, sourceId: price.sourceId },
        update: data,
      });
    }

    const permissionIds = new Map<string, string>();
    for (const [key, description] of permissionSeeds) {
      const permission = await prisma.permission.upsert({
        where: { key },
        create: { key, description },
        update: { description },
      });
      permissionIds.set(key, permission.id);
    }
    for (const [key, permissions] of Object.entries(rolePermissionSeeds)) {
      const role = await prisma.role.upsert({
        where: { key },
        create: {
          key,
          name:
            key === "owner"
              ? "Owner / Admin"
              : key === "administrator"
                ? "Administrator (legacy)"
                : key === "subadmin"
                  ? "Manager (legacy)"
                  : key === "game_master"
                    ? "Game Master"
                    : `${key[0]?.toUpperCase()}${key.slice(1)}`,
        },
        update: {},
      });
      await prisma.$transaction([
        prisma.rolePermission.deleteMany({ where: { roleId: role.id } }),
        ...permissions.map((permissionKey) => {
          const permissionId = permissionIds.get(permissionKey);
          if (!permissionId) throw new Error(`permission_seed_missing:${permissionKey}`);
          return prisma.rolePermission.create({ data: { roleId: role.id, permissionId } });
        }),
      ]);
    }

    if (process.env.SEED_SAMPLE_AVAILABILITY === "true") {
      if (process.env.NODE_ENV === "production") {
        throw new Error("Sample availability cannot be seeded in production.");
      }
      const rooms = await prisma.room.findMany();
      for (const room of rooms) {
        for (const dayOffset of [1, 2, 3]) {
          const date = format(addDays(new Date(), dayOffset), "yyyy-MM-dd");
          for (const time of ["17:00", "19:00", "21:00"]) {
            const startsAt = fromZonedTime(`${date}T${time}:00`, venue.timezone);
            const endsAt = new Date(startsAt.getTime() + room.durationMinutes * 60_000);
            await prisma.sessionSlot.upsert({
              where: { roomId_startsAt: { roomId: room.id, startsAt } },
              create: { roomId: room.id, startsAt, endsAt, status: SlotStatus.OPEN },
              update: {},
            });
          }
        }
      }
    }
    process.stdout.write("Seed completed.\n");
  } finally {
    await prisma.$disconnect();
  }
}

void seed();
