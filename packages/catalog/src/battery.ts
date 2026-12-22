import { z } from 'zod';
import { makeById } from './makes';

/**
 * Battery guide for used electric cars: the manufacturers' warranties on the
 * traction battery, each with the source and the month it states them for,
 * the ADAC's guide values for the state of health, and the questions for the
 * seller. Terms changed over the years, so a model can have several
 * statements; which one applies depends on when the car was sold new, and
 * only its warranty conditions say so for sure.
 */

const SourceSchema = z.object({
  label: z.string().min(2).max(160),
  url: z.url({ protocol: /^https$/ }),
});
export type BatterySource = z.infer<typeof SourceSchema>;

const MonthSchema = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/);

export const BatteryWarrantySchema = z.object({
  /** The month the source states the terms for (its date, or the date of the survey). */
  asOf: MonthSchema,
  /** How the source dates the terms, when the month alone would say too little. */
  asOfNote: z.string().min(5).max(120).optional(),
  /** The cars the terms are for, as the source names them; null for the whole model. */
  variant: z.string().min(2).max(80).nullable(),
  years: z.number().int().min(1).max(15),
  km: z.number().int().min(10_000).max(1_000_000),
  /** Minimum usable capacity in percent; null when the source names none. */
  minCapacity: z.number().int().min(50).max(100).nullable(),
  /** When the minimum is not a percentage, as the source states it. */
  minCapacityNote: z.string().min(3).max(80).optional(),
  /** What is covered when it is narrower than capacity loss, e.g. „für Material und Verarbeitung“. */
  scope: z.string().min(3).max(80).optional(),
  /** Reasons the manufacturer may refuse, as the source names them; „keine“ when it says none. */
  exclusions: z.string().min(3).max(160).optional(),
  /** Only for cars first registered from this month. */
  fromRegistration: MonthSchema.optional(),
  /** The source took the terms from the manufacturer's website, without a written answer. */
  fromWebsite: z.literal(true).optional(),
  source: SourceSchema,
});
export type BatteryWarranty = z.infer<typeof BatteryWarrantySchema>;

const BatteryNoteSchema = z.object({
  text: z.string().min(10).max(400),
  source: SourceSchema,
});
export type BatteryNote = z.infer<typeof BatteryNoteSchema>;

export const BatteryModelSchema = z.object({
  /** The model id of the catalog or of the engine data (`data/engine-index.json`). */
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  makeId: z.string().min(2),
  /** As buyers know it; „(Elektro)“ where the model is also sold with a combustion engine. */
  name: z.string().min(1).max(60),
  warranties: z.array(BatteryWarrantySchema),
  notes: z.array(BatteryNoteSchema),
});
export type BatteryModel = z.infer<typeof BatteryModelSchema>;

const ADAC_BATTERY: BatterySource = {
  label: 'ADAC: Elektroauto-Batterie – Lebensdauer, Garantie, Reparatur',
  url: 'https://www.adac.de/rund-ums-fahrzeug/elektromobilitaet/laden/elektroauto-batterie/',
};
// The table is an Infogram embedded in the article
// (https://e.infogram.com/f0df43c5-5568-40e7-b0f6-700810851123): titled
// „Marktübersicht-E-Antriebsbatterie-Garantie-05-31-2021“ and created on
// 31.05.2021, its caption reads „© ADAC e.V. 04.2023“ (last changed 24.04.2023).
// Which rows changed in 2023 it does not say.
const ADAC_SURVEY: BatterySource = {
  label: 'ADAC: Übersicht der Herstellergarantien (Tabelle © 04.2023, angelegt im Mai 2021)',
  url: ADAC_BATTERY.url,
};
const AMS_WARRANTIES: BatterySource = {
  label: 'auto motor und sport: Diese Garantien gewähren Hersteller bei E-Auto-Akkus (17.12.2019)',
  url: 'https://www.auto-motor-und-sport.de/tech-zukunft/alternative-antriebe/diese-garantien-gewaehren-hersteller-bei-e-auto-akkus/',
};
const AMS_RENTAL: BatterySource = {
  label:
    'auto motor und sport: Was bei Miet-Akkus in gebrauchten E-Autos zu beachten ist (01.03.2022)',
  url: 'https://www.auto-motor-und-sport.de/tech-zukunft/alternative-antriebe/elektro-gebrauchtwagen-kaeufer-miet-batterie-akku-vertrag-uebernehmen-oder-kaufen/',
};
const MG_WARRANTY: BatterySource = {
  label: 'MG Motor: Garantie',
  url: 'https://www.mgmotor.de/owners/our-warranty',
};
const DACIA_SPRING: BatterySource = {
  label: 'Dacia: Wie viele Jahre beträgt die Garantie auf den Akku?',
  url: 'https://www.dacia.de/faq-hub/elektrofahrzeuge/garantie-batterie.html',
};
const DACIA_NEW_SPRING: BatterySource = {
  label: 'Dacia: Wie hoch ist die geschätzte Akkulaufzeit des neuen Spring?',
  url: 'https://www.dacia.de/haeufig-gestellte-fragen-fahrzeuge/spring/batterielebensdauer.html',
};
/** The ADAC's article on buying a used electric car (guide values, test, questions). */
export const ADAC_USED_EV: BatterySource = {
  label: 'ADAC: Gebrauchtes Elektroauto kaufen',
  url: 'https://www.adac.de/rund-ums-fahrzeug/elektromobilitaet/elektroauto/elektroautos-gebraucht-kaufen-2026/',
};

type Terms = Omit<BatteryWarranty, 'asOf' | 'source' | 'variant'> & { variant?: string };

/** A row of the ADAC's table of the manufacturers' warranties (© 04.2023, created May 2021). */
const adac = ({ variant, ...terms }: Terms): BatteryWarranty => ({
  asOf: '2023-04',
  asOfNote: 'ADAC-Tabelle, angelegt 05/2021, zuletzt geändert 04/2023',
  source: ADAC_SURVEY,
  variant: variant ?? null,
  ...terms,
});
/** A statement of auto motor und sport from its model database (December 2019). */
const ams = ({ variant, ...terms }: Terms): BatteryWarranty => ({
  asOf: '2019-12',
  source: AMS_WARRANTIES,
  variant: variant ?? null,
  ...terms,
});

const STANDING = 'wenn Hinweise der Bedienungsanleitung zu Standzeiten missachtet wurden';
const DEEP_DISCHARGE_UPDATES = 'bei Tiefentladung und nicht durchgeführten Software-Updates';
const UPDATES = 'wenn Software-Updates nicht durchgeführt wurden';

const VW_GROUP_2021 = adac({ years: 8, km: 160_000, minCapacity: 70, exclusions: 'keine' });
const STANDARD_2019 = ams({ years: 8, km: 160_000, minCapacity: 70 });
const OPEL_2021 = adac({
  variant: 'alle neuen Modelle',
  years: 8,
  km: 160_000,
  minCapacity: 70,
  exclusions: DEEP_DISCHARGE_UPDATES,
});
const PEUGEOT_2021 = adac({
  variant: 'alle neuen Modelle',
  years: 8,
  km: 160_000,
  minCapacity: 70,
});
const CITROEN_2021 = adac({
  variant: 'alle neuen Modelle',
  years: 8,
  km: 160_000,
  minCapacity: 70,
});
const KIA_2021 = adac({ years: 7, km: 150_000, minCapacity: 70, exclusions: 'keine' });
const KIA_2019 = ams({ years: 7, km: 150_000, minCapacity: 65 });
const SMART_2021 = adac({ years: 8, km: 100_000, minCapacity: 70 });
const SMART_2019 = ams({ years: 8, km: 100_000, minCapacity: null });
const SMART_2022 = {
  asOf: '2022-03',
  source: AMS_RENTAL,
  variant: 'aktuelle Baureihe, mit Akku gekauft',
  years: 8,
  km: 100_000,
  minCapacity: 80,
} satisfies BatteryWarranty;
const MG_2021 = {
  asOf: '2026-12',
  source: MG_WARRANTY,
  variant: null,
  years: 7,
  km: 150_000,
  minCapacity: 70,
  exclusions:
    'Wartung nicht nach MG-Vorgaben (spätestens 28 Tage oder 1.500 km nach Fälligkeit), Arbeiten an der Hochvoltbatterie ohne autorisierten MG-Servicepartner',
  fromRegistration: '2021-01',
} satisfies BatteryWarranty;

const SMART_RENTAL: BatteryNote = {
  text: 'Beim Privatkauf mit Miet-Akku muss ein autorisierter smart-Vertragspartner den Batterie-Mietvertrag umschreiben.',
  source: AMS_RENTAL,
};
const MG_ZS_BEFORE_2021: BatteryNote = {
  text: 'Für den MG ZS EV mit Erstzulassung vor dem 01.01.2021 gibt es bei MG eine eigene Garantieerklärung.',
  source: MG_WARRANTY,
};
const MG_TRANSFER: BatteryNote = {
  text: 'Laut MG ist die Garantie an das Fahrzeug gebunden und geht beim Verkauf automatisch auf den Käufer über.',
  source: MG_WARRANTY,
};

/**
 * Models with electric cars registered in Germany (EEA data in `data/engines`),
 * with the warranty statements found for them. A model without statements gets
 * the general hint of the ADAC instead.
 */
export const BATTERY_MODELS: readonly BatteryModel[] = [
  {
    id: 'audi-e-tron',
    makeId: 'audi',
    name: 'e-tron / Q8 e-tron',
    warranties: [VW_GROUP_2021],
    notes: [],
  },
  {
    id: 'bmw-i3',
    makeId: 'bmw',
    name: 'i3',
    warranties: [
      adac({ years: 8, km: 160_000, minCapacity: 70, exclusions: STANDING }),
      ams({ years: 8, km: 100_000, minCapacity: null }),
    ],
    notes: [],
  },
  { id: 'byd-atto-3', makeId: 'byd', name: 'Atto 3', warranties: [], notes: [] },
  {
    id: 'citroen-berlingo',
    makeId: 'citroen',
    name: 'Berlingo (Elektro)',
    warranties: [
      CITROEN_2021,
      adac({ variant: 'Berlingo (B9)', years: 8, km: 100_000, minCapacity: 70 }),
    ],
    notes: [],
  },
  {
    id: 'citroen-c4',
    makeId: 'citroen',
    name: 'C4 (Elektro)',
    warranties: [CITROEN_2021],
    notes: [],
  },
  {
    id: 'citroen-jumpy-spacetourer',
    makeId: 'citroen',
    name: 'Jumpy / SpaceTourer (Elektro)',
    warranties: [CITROEN_2021],
    notes: [],
  },
  { id: 'cupra-born', makeId: 'cupra', name: 'Born', warranties: [], notes: [] },
  {
    id: 'dacia-spring',
    makeId: 'dacia',
    name: 'Spring',
    warranties: [
      {
        asOf: '2026-12',
        source: DACIA_SPRING,
        variant: null,
        years: 8,
        km: 120_000,
        minCapacity: null,
      },
      {
        asOf: '2026-12',
        source: DACIA_NEW_SPRING,
        variant: 'neuer Spring (LFP-Akku)',
        years: 8,
        km: 160_000,
        minCapacity: 70,
      },
    ],
    notes: [],
  },
  {
    id: 'fiat-500',
    makeId: 'fiat',
    name: '500 (Elektro)',
    warranties: [
      adac({
        variant: '500e mit 42-kWh-Akku',
        years: 8,
        km: 160_000,
        minCapacity: 70,
        exclusions: DEEP_DISCHARGE_UPDATES,
      }),
      adac({
        variant: '500e mit 23-kWh-Akku',
        years: 8,
        km: 100_000,
        minCapacity: 70,
        exclusions: DEEP_DISCHARGE_UPDATES,
      }),
    ],
    notes: [],
  },
  {
    id: 'ford-mustang',
    makeId: 'ford',
    name: 'Mustang Mach-E',
    warranties: [adac({ years: 8, km: 160_000, minCapacity: null, fromWebsite: true })],
    notes: [],
  },
  {
    id: 'hyundai-ioniq',
    makeId: 'hyundai',
    name: 'Ioniq (Elektro)',
    warranties: [
      adac({ years: 8, km: 200_000, minCapacity: 70, exclusions: 'keine' }),
      ams({ years: 8, km: 200_000, minCapacity: null }),
    ],
    notes: [],
  },
  {
    id: 'hyundai-ioniq-5',
    makeId: 'hyundai',
    name: 'Ioniq 5',
    warranties: [adac({ years: 8, km: 160_000, minCapacity: 70, exclusions: 'keine' })],
    notes: [],
  },
  {
    id: 'hyundai-kona',
    makeId: 'hyundai',
    name: 'Kona (Elektro)',
    warranties: [
      adac({ years: 8, km: 160_000, minCapacity: 70, exclusions: 'keine' }),
      ams({ years: 8, km: 200_000, minCapacity: null }),
    ],
    notes: [],
  },
  { id: 'kia-ev6', makeId: 'kia', name: 'EV6', warranties: [KIA_2021], notes: [] },
  {
    id: 'kia-niro',
    makeId: 'kia',
    name: 'Niro (Elektro)',
    warranties: [KIA_2021, KIA_2019],
    notes: [],
  },
  {
    id: 'kia-soul',
    makeId: 'kia',
    name: 'Soul (Elektro)',
    warranties: [KIA_2021, KIA_2019],
    notes: [],
  },
  {
    id: 'mazda-mx-30',
    makeId: 'mazda',
    name: 'MX-30',
    warranties: [adac({ years: 8, km: 160_000, minCapacity: 70, exclusions: 'keine' })],
    notes: [],
  },
  {
    id: 'mercedes-b-klasse',
    makeId: 'mercedes',
    name: 'B-Klasse (Elektro)',
    warranties: [],
    notes: [],
  },
  {
    id: 'mercedes-eqa',
    makeId: 'mercedes',
    name: 'EQA',
    warranties: [adac({ years: 8, km: 160_000, minCapacity: 70 })],
    notes: [],
  },
  { id: 'mg-mg4', makeId: 'mg', name: 'MG4', warranties: [MG_2021], notes: [MG_TRANSFER] },
  {
    id: 'mg-zs',
    makeId: 'mg',
    name: 'ZS (Elektro)',
    warranties: [MG_2021],
    notes: [MG_ZS_BEFORE_2021, MG_TRANSFER],
  },
  {
    id: 'mini-cooper',
    makeId: 'mini',
    name: 'Cooper SE',
    warranties: [
      adac({ years: 8, km: 160_000, minCapacity: 70, fromWebsite: true }),
      ams({ years: 8, km: 100_000, minCapacity: null }),
    ],
    notes: [],
  },
  {
    id: 'nissan-leaf',
    makeId: 'nissan',
    name: 'Leaf',
    warranties: [
      adac({
        years: 5,
        km: 100_000,
        minCapacity: null,
        minCapacityNote: '9 von 12 Balken im Fahrzeugdisplay',
        scope: 'für Material und Verarbeitung',
        exclusions: 'bei Tiefentladung',
      }),
      adac({
        years: 8,
        km: 160_000,
        minCapacity: null,
        minCapacityNote: '9 von 12 Balken im Fahrzeugdisplay',
        scope: 'gegen Kapazitätsverlust',
        exclusions: 'bei Tiefentladung',
      }),
    ],
    notes: [],
  },
  {
    id: 'opel-combo',
    makeId: 'opel',
    name: 'Combo (Elektro)',
    warranties: [OPEL_2021],
    notes: [],
  },
  {
    id: 'opel-corsa',
    makeId: 'opel',
    name: 'Corsa (Elektro)',
    warranties: [OPEL_2021, STANDARD_2019],
    notes: [],
  },
  { id: 'opel-mokka', makeId: 'opel', name: 'Mokka (Elektro)', warranties: [OPEL_2021], notes: [] },
  {
    id: 'opel-vivaro-zafira-life',
    makeId: 'opel',
    name: 'Vivaro / Zafira Life (Elektro)',
    warranties: [OPEL_2021],
    notes: [],
  },
  {
    id: 'peugeot-208',
    makeId: 'peugeot',
    name: '208 (Elektro)',
    warranties: [PEUGEOT_2021, STANDARD_2019],
    notes: [],
  },
  {
    id: 'peugeot-2008',
    makeId: 'peugeot',
    name: '2008 (Elektro)',
    warranties: [PEUGEOT_2021, ams({ years: 8, km: 100_000, minCapacity: null })],
    notes: [],
  },
  {
    id: 'peugeot-rifter',
    makeId: 'peugeot',
    name: 'Rifter / Partner (Elektro)',
    warranties: [PEUGEOT_2021],
    notes: [],
  },
  {
    id: 'polestar-2',
    makeId: 'polestar',
    name: '2',
    warranties: [adac({ years: 8, km: 160_000, minCapacity: null, fromWebsite: true })],
    notes: [],
  },
  {
    id: 'porsche-taycan',
    makeId: 'porsche',
    name: 'Taycan',
    warranties: [
      adac({ years: 3, km: 60_000, minCapacity: 80, exclusions: STANDING }),
      adac({ years: 8, km: 160_000, minCapacity: 70, exclusions: STANDING }),
      STANDARD_2019,
    ],
    notes: [],
  },
  {
    id: 'renault-megane',
    makeId: 'renault',
    name: 'Mégane (Elektro)',
    warranties: [],
    notes: [],
  },
  {
    id: 'renault-twingo',
    makeId: 'renault',
    name: 'Twingo (Elektro)',
    warranties: [adac({ years: 8, km: 160_000, minCapacity: 70, exclusions: 'keine' })],
    notes: [],
  },
  {
    id: 'renault-zoe',
    makeId: 'renault',
    name: 'Zoe',
    warranties: [adac({ years: 8, km: 160_000, minCapacity: 70, exclusions: 'keine' })],
    notes: [
      {
        text: 'Ende 2019 garantierte Renault bei der Zoe mit Miet-Akku 75 % Restkapazität, mit gekauftem Akku 66 %.',
        source: AMS_WARRANTIES,
      },
      {
        text: 'Seit November 2020 verkauft Renault die Zoe nur noch mit Akku. Die Akku-Miete kostete im März 2022 je nach Akku und Kilometern 59 bis 124 Euro im Monat.',
        source: AMS_RENTAL,
      },
    ],
  },
  {
    id: 'seat-mii',
    makeId: 'seat',
    name: 'Mii (Elektro)',
    warranties: [VW_GROUP_2021, STANDARD_2019],
    notes: [],
  },
  {
    id: 'skoda-citigo',
    makeId: 'skoda',
    name: 'Citigo (Elektro)',
    warranties: [VW_GROUP_2021],
    notes: [],
  },
  { id: 'skoda-enyaq', makeId: 'skoda', name: 'Enyaq', warranties: [VW_GROUP_2021], notes: [] },
  {
    id: 'smart-forfour',
    makeId: 'smart',
    name: 'forfour (Elektro)',
    warranties: [SMART_2022, SMART_2021, SMART_2019],
    notes: [SMART_RENTAL],
  },
  {
    id: 'smart-fortwo',
    makeId: 'smart',
    name: 'fortwo (Elektro)',
    warranties: [SMART_2022, SMART_2021, SMART_2019],
    notes: [SMART_RENTAL],
  },
  {
    id: 'tesla-model-3',
    makeId: 'tesla',
    name: 'Model 3',
    warranties: [
      adac({
        variant: 'Standard Range Plus',
        years: 8,
        km: 160_000,
        minCapacity: 70,
        exclusions: UPDATES,
        fromWebsite: true,
      }),
      adac({
        variant: 'Long Range und Performance',
        years: 8,
        km: 200_000,
        minCapacity: 70,
        exclusions: UPDATES,
        fromWebsite: true,
      }),
      ams({ variant: 'Normalversion', years: 8, km: 160_000, minCapacity: 70 }),
      ams({ variant: 'maximale Reichweite', years: 8, km: 192_000, minCapacity: null }),
    ],
    notes: [],
  },
  {
    id: 'tesla-model-s',
    makeId: 'tesla',
    name: 'Model S',
    warranties: [
      adac({ years: 8, km: 240_000, minCapacity: 70, exclusions: UPDATES, fromWebsite: true }),
      ams({ years: 8, km: 240_000, minCapacity: null }),
    ],
    notes: [],
  },
  { id: 'tesla-model-y', makeId: 'tesla', name: 'Model Y', warranties: [], notes: [] },
  {
    id: 'volvo-xc40',
    makeId: 'volvo',
    name: 'XC40 (Elektro)',
    warranties: [adac({ years: 8, km: 160_000, minCapacity: 70, exclusions: 'keine' })],
    notes: [],
  },
  {
    id: 'vw-golf',
    makeId: 'vw',
    name: 'Golf (Elektro)',
    warranties: [VW_GROUP_2021, STANDARD_2019],
    notes: [],
  },
  {
    id: 'vw-id-3',
    makeId: 'vw',
    name: 'ID.3',
    warranties: [VW_GROUP_2021, STANDARD_2019],
    notes: [],
  },
  { id: 'vw-id-4', makeId: 'vw', name: 'ID.4', warranties: [VW_GROUP_2021], notes: [] },
  {
    id: 'vw-up',
    makeId: 'vw',
    name: 'up! (Elektro)',
    warranties: [VW_GROUP_2021, STANDARD_2019],
    notes: [],
  },
];

const BY_ID = new Map(BATTERY_MODELS.map((model) => [model.id, model]));

export function batteryModel(id: string | null | undefined): BatteryModel | null {
  return id ? (BY_ID.get(id) ?? null) : null;
}

/** What the ADAC says in general, for models without a statement of their own. */
export const GENERAL_WARRANTY = {
  text: 'Bei den meisten Herstellern hat sich eine Garantie von acht Jahren oder 160.000 km durchgesetzt. Ein Garantiefall liegt vor, wenn die Restkapazität unter eine vom Hersteller festgelegte Grenze fällt – meistens 70 % der nutzbaren Kapazität.',
  source: ADAC_USED_EV,
} as const;

/** What the ADAC says about passing the warranty on to the next owner. */
export const WARRANTY_TRANSFER = {
  text: 'Üblicherweise ist die Garantie an das Fahrzeug gebunden. Einige Hersteller verlangen, dass die noch bestehenden Ansprüche an den Käufer abgetreten werden – halte das im Kaufvertrag fest.',
  source: ADAC_BATTERY,
} as const;

/** What the warranty usually requires, whatever the table names as exclusions. */
export const WARRANTY_CONDITIONS = {
  text: 'Die Garantie setzt meist voraus, dass das Auto rechtzeitig nach Herstellervorschrift gewartet wurde. Unsachgemäße Arbeiten oder Instandsetzungen und Nachrüstungen können sie ausschließen – auch eine Anhängerkupplung, wenn ab Werk keine Anhängelast in der Zulassungsbescheinigung eingetragen ist.',
  source: ADAC_BATTERY,
} as const;

/** Rented batteries: what a buyer of such a car has to do. */
export const RENTED_BATTERY = {
  text: 'Bei vielen frühen Elektroautos wurde der Akku nur gemietet. Wer so ein Auto kauft, muss den Mietvertrag übernehmen oder den Akku beim Hersteller zum Restwert kaufen – im März 2022 meist zwischen 1.000 und 6.000 Euro. Seit 2021 bot kein Hersteller mehr Neuwagen mit Miet-Akku an (Stand März 2022).',
  source: AMS_RENTAL,
  /**
   * Cars first registered up to this year may have one: Renault sold the Zoe with
   * a rented battery until November 2020, and a car ordered then may have been
   * registered in 2021.
   */
  untilYear: 2021,
} as const;

/** The ADAC's guide values: the state of health a battery should at least have. */
export const SOH_GUIDE: readonly { km: number; soh: number }[] = [
  { km: 50_000, soh: 92 },
  { km: 100_000, soh: 88 },
  { km: 150_000, soh: 84 },
  { km: 200_000, soh: 80 },
];

export interface YearMonth {
  year: number;
  /** 1 to 12. */
  month: number;
}

/** „05/2021“, „5.2021“, „5,2021“, „2021-05“, „05 2021“, „052021“ or „15.05.2021“; null otherwise. */
export function parseYearMonth(text: string): YearMonth | null {
  const value = text.trim();
  const monthFirst =
    /^(\d{1,2})\s*[./,\s-]\s*(\d{4})$/.exec(value) ??
    /^(\d{2})(\d{4})$/.exec(value) ??
    // Field B of the registration certificate: day, month, year.
    /^\d{1,2}\.(\d{1,2})\.(\d{4})$/.exec(value);
  const yearFirst = /^(\d{4})-(\d{1,2})$/.exec(value);
  const [year, month] = monthFirst
    ? [Number(monthFirst[2]), Number(monthFirst[1])]
    : yearFirst
      ? [Number(yearFirst[1]), Number(yearFirst[2])]
      : [NaN, NaN];
  if (!Number.isInteger(year) || month < 1 || month > 12 || year < 1990 || year > 2100) return null;
  return { year, month };
}

const monthIndex = ({ year, month }: YearMonth) => year * 12 + month - 1;
const fromIndex = (index: number): YearMonth => ({
  year: Math.floor(index / 12),
  month: (index % 12) + 1,
});
const parseMonth = (month: string): YearMonth => ({
  year: Number(month.slice(0, 4)),
  month: Number(month.slice(5, 7)),
});

export const toYearMonth = (date: Date): YearMonth => ({
  year: date.getFullYear(),
  month: date.getMonth() + 1,
});

export type WarrantyState =
  /** The statement is for cars first registered later. */
  | { kind: 'not-applicable'; from: YearMonth }
  /** Counted from the first registration, both limits are still ahead. */
  | { kind: 'running'; until: YearMonth; kmLeft: number | null }
  | { kind: 'expired'; reason: 'time' | 'km'; until: YearMonth };

/**
 * Where a car stands under a warranty statement, counted from its first
 * registration. Without a mileage only the time is checked.
 */
export function warrantyState(
  warranty: BatteryWarranty,
  firstRegistration: YearMonth,
  km: number | null,
  today: YearMonth,
): WarrantyState {
  if (warranty.fromRegistration) {
    const from = parseMonth(warranty.fromRegistration);
    if (monthIndex(firstRegistration) < monthIndex(from)) return { kind: 'not-applicable', from };
  }
  const until = fromIndex(monthIndex(firstRegistration) + warranty.years * 12);
  if (monthIndex(today) >= monthIndex(until)) return { kind: 'expired', reason: 'time', until };
  if (km !== null && km >= warranty.km) return { kind: 'expired', reason: 'km', until };
  return { kind: 'running', until, kmLeft: km === null ? null : warranty.km - km };
}

export type SohVerdict =
  /** At or above the guide value for this mileage (the next lower point). */
  | { kind: 'above'; point: { km: number; soh: number } }
  /** Between the guide values of the two points around the mileage. */
  | { kind: 'between'; lower: { km: number; soh: number }; upper: { km: number; soh: number } }
  /** Below the guide value of the next higher point, or below 80 % beyond 200.000 km. */
  | { kind: 'below'; point: { km: number; soh: number } };

/**
 * A stated state of health against the ADAC's guide values. Below 50.000 km
 * the value for 50.000 km applies, beyond 200.000 km the one for 200.000 km;
 * in between the two values around the mileage frame it.
 */
export function sohVerdict(km: number, soh: number): SohVerdict {
  const first = SOH_GUIDE[0]!;
  const last = SOH_GUIDE[SOH_GUIDE.length - 1]!;
  if (km <= first.km)
    return soh >= first.soh ? { kind: 'above', point: first } : { kind: 'below', point: first };
  if (km >= last.km)
    return soh >= last.soh ? { kind: 'above', point: last } : { kind: 'below', point: last };
  const exact = SOH_GUIDE.find((point) => point.km === km);
  if (exact)
    return soh >= exact.soh ? { kind: 'above', point: exact } : { kind: 'below', point: exact };
  const upperIndex = SOH_GUIDE.findIndex((point) => point.km > km);
  const upper = SOH_GUIDE[upperIndex]!;
  const lower = SOH_GUIDE[upperIndex - 1]!;
  if (soh >= lower.soh) return { kind: 'above', point: lower };
  if (soh < upper.soh) return { kind: 'below', point: upper };
  return { kind: 'between', lower, upper };
}

/** Statements newest first; the order of the data otherwise. */
export function warrantiesNewestFirst(model: BatteryModel): BatteryWarranty[] {
  return [...model.warranties].sort((a, b) => b.asOf.localeCompare(a.asOf));
}

/** The questions for the seller of a used electric car, from the ADAC's advice. */
export function batterySellerQuestions(firstRegistration: YearMonth | null): string[] {
  return [
    'Gibt es ein aktuelles Batteriezertifikat oder Prüfprotokoll – von wann und mit welchem Akkuzustand (SoH)?',
    'Gab es Schäden am Akku oder Reparaturen?',
    'Gibt es Nachweise über die Wartungen in der Werkstatt?',
    'Wurden alle Rückrufe und Software-Updates in der Werkstatt gemacht?',
    'Stand das Auto einmal längere Zeit mit fast leerem Akku?',
    'Ab wann läuft die Garantie auf den Akku, und geht sie auf mich über?',
    ...(firstRegistration === null || firstRegistration.year <= RENTED_BATTERY.untilYear
      ? ['Gehört der Akku zum Auto, oder ist er gemietet?']
      : []),
    'Welche Ladekabel und welches Zubehör gehören zum Auto?',
  ];
}

/** The models grouped by make, makes and models in alphabetical order, for a picker. */
export function batteryModelsByMake(): {
  makeId: string;
  makeName: string;
  models: BatteryModel[];
}[] {
  const groups = new Map<string, BatteryModel[]>();
  for (const model of BATTERY_MODELS)
    groups.set(model.makeId, [...(groups.get(model.makeId) ?? []), model]);
  return [...groups]
    .map(([makeId, models]) => ({
      makeId,
      makeName: makeById(makeId)?.name ?? makeId,
      models: [...models].sort((a, b) => a.name.localeCompare(b.name, 'de')),
    }))
    .sort((a, b) => a.makeName.localeCompare(b.makeName, 'de'));
}
