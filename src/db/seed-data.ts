import { and, count, eq, isNotNull } from "drizzle-orm";
import { db } from "./index";
import { alerts, branches, customers, feedback, jobs } from "./schema";
import { normalizePhone } from "../lib/utils";

function daysAgo(days: number, hoursOffset = 10): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hoursOffset, Math.floor((days * 17) % 50), 0, 0);
  return d;
}

function minutesAgo(mins: number): Date {
  return new Date(Date.now() - mins * 60 * 1000);
}

export const SEED_JOB_PLATES: Record<string, string> = {
  job_demo_1: "LND-482-EP",
  job_demo_2: "KJA-904-BK",
  job_demo_3_prev: "SMK-319-GJ",
  job_demo_3: "SMK-319-GJ",
  job_04: "KJA-217-DQ",
  job_05: "LSD-658-HR",
  job_06: "EKY-773-FM",
  job_07: "FKJ-145-CN",
  job_08: "APP-892-EL",
  job_09: "LND-530-KT",
  job_10: "SMK-412-BW",
  job_11: "AGL-761-AP",
  job_12: "EKY-209-JX",
  job_13: "KJA-558-CV",
  job_14: "FKJ-624-DN",
  job_15: "LND-815-GR",
  job_16: "LSD-340-BK",
  job_17: "EKY-491-HT",
  job_18: "AAA-128-FS",
  job_19: "SMK-786-EP",
  job_20: "LND-603-DM",
  job_21: "EKY-940-KL",
  job_22: "MUS-274-AG",
  job_23: "KJA-381-HW",
  job_24: "LND-119-CJ",
  job_25: "APP-507-DR",
  job_open_1: "KJA-732-MN",
  job_open_2: "LND-815-GR",
  job_open_3: "LSD-340-BK",
};

export function getSeedActiveJobs() {
  return [
    {
      id: "job_active_1",
      branchId: "br_ikeja",
      customerId: "cust_05",
      plateNumber: "FKJ-624-DN",
      serviceDone: "Brake Pad Replacement & Wheel Balancing",
      jobStatus: "in_progress",
      checkedInBy: "Tobi (Front Desk)",
      checkedInAt: minutesAgo(28),
      completedBy: null,
      completedAt: null,
      feedbackToken: "active-ikeja-amina-01",
      feedbackRequestStatus: "pending",
      feedbackRequestSentAt: null,
      airtableRecordId: "recJob030",
    },
    {
      id: "job_active_2",
      branchId: "br_ikeja",
      customerId: "cust_10",
      plateNumber: "AGL-761-AP",
      serviceDone: "Engine Diagnostics & Tune-Up",
      jobStatus: "in_progress",
      checkedInBy: "Tobi (Front Desk)",
      checkedInAt: minutesAgo(95),
      completedBy: null,
      completedAt: null,
      feedbackToken: "active-ikeja-sadiq-02",
      feedbackRequestStatus: "pending",
      feedbackRequestSentAt: null,
      airtableRecordId: "recJob031",
    },
    {
      id: "job_active_3",
      branchId: "br_lekki",
      customerId: "cust_06",
      plateNumber: "EKY-491-HT",
      serviceDone: "Full Synthetic Oil Change",
      jobStatus: "in_progress",
      checkedInBy: "Adaeze (Front Desk)",
      checkedInAt: minutesAgo(18),
      completedBy: null,
      completedAt: null,
      feedbackToken: "active-lekki-kemi-03",
      feedbackRequestStatus: "pending",
      feedbackRequestSentAt: null,
      airtableRecordId: "recJob032",
    },
    {
      id: "job_active_4",
      branchId: "br_lekki",
      customerId: "cust_15",
      plateNumber: "LND-603-DM",
      serviceDone: "AC Compressor Repair & Gas Refill",
      jobStatus: "in_progress",
      checkedInBy: "Adaeze (Front Desk)",
      checkedInAt: minutesAgo(130),
      completedBy: null,
      completedAt: null,
      feedbackToken: "active-lekki-uchechi-04",
      feedbackRequestStatus: "pending",
      feedbackRequestSentAt: null,
      airtableRecordId: "recJob033",
    },
    {
      id: "job_active_5",
      branchId: "br_surulere",
      customerId: "cust_08",
      plateNumber: "SMK-412-BW",
      serviceDone: "Wheel Alignment & Tire Rotation",
      jobStatus: "in_progress",
      checkedInBy: "Dami (Front Desk)",
      checkedInAt: minutesAgo(42),
      completedBy: null,
      completedAt: null,
      feedbackToken: "active-surulere-nneka-05",
      feedbackRequestStatus: "pending",
      feedbackRequestSentAt: null,
      airtableRecordId: "recJob034",
    },
    {
      id: "job_active_6",
      branchId: "br_surulere",
      customerId: "cust_19",
      plateNumber: "SMK-786-EP",
      serviceDone: "Suspension & Shock Absorber Replacement",
      jobStatus: "in_progress",
      checkedInBy: "Dami (Front Desk)",
      checkedInAt: minutesAgo(155),
      completedBy: null,
      completedAt: null,
      feedbackToken: "active-surulere-amaka-06",
      feedbackRequestStatus: "pending",
      feedbackRequestSentAt: null,
      airtableRecordId: "recJob035",
    },
  ];
}

export async function seedDatabase(): Promise<{ seeded: boolean; counts?: Record<string, number> }> {
  const existing = await db.select({ value: count() }).from(branches);
  if ((existing[0]?.value ?? 0) > 0) {
    // One-time idempotent upgrade for pre-existing DBs that predate plate_number & job_status
    const missingPlates = await db
      .select({ id: jobs.id, completedAt: jobs.completedAt, completedBy: jobs.completedBy })
      .from(jobs)
      .where(eq(jobs.plateNumber, ""));

    if (missingPlates.length > 0) {
      for (const row of missingPlates) {
        const plate = SEED_JOB_PLATES[row.id] ?? `KJA-${row.id.slice(-3).toUpperCase()}-NG`;
        const isCompleted = row.completedAt !== null;
        const checkedInAt = row.completedAt
          ? new Date(row.completedAt.getTime() - 2 * 60 * 60 * 1000)
          : new Date();
        await db
          .update(jobs)
          .set({
            plateNumber: plate,
            jobStatus: isCompleted ? "completed" : "in_progress",
            checkedInAt,
            checkedInBy: row.completedBy ?? "Front Desk",
          })
          .where(and(eq(jobs.id, row.id), eq(jobs.plateNumber, "")));
      }

      // Ensure any row with completedAt populated is marked completed
      await db
        .update(jobs)
        .set({ jobStatus: "completed" })
        .where(and(isNotNull(jobs.completedAt), eq(jobs.jobStatus, "in_progress")));

      // Seed the 6 active in-progress vehicles on first upgrade
      const activeJobs = getSeedActiveJobs();
      await db
        .insert(jobs)
        .values(
          activeJobs.map((j) => ({
            ...j,
            createdAt: j.checkedInAt,
          }))
        )
        .onConflictDoNothing();
    }

    return { seeded: false };
  }

  const branchRecords = [
    {
      id: "br_ikeja",
      slug: "ikeja",
      name: "Ikeja",
      address: "42 Allen Avenue, Ikeja, Lagos",
      phone: "+234 800 288 6101",
      managerName: "Babatunde Ogunleye",
      airtableRecordId: "recBrIkeja001",
      createdAt: daysAgo(180),
    },
    {
      id: "br_lekki",
      slug: "lekki",
      name: "Lekki",
      address: "18 Admiralty Way, Lekki Phase 1, Lagos",
      phone: "+234 800 288 6102",
      managerName: "Ngozi Eze",
      airtableRecordId: "recBrLekki002",
      createdAt: daysAgo(180),
    },
    {
      id: "br_surulere",
      slug: "surulere",
      name: "Surulere",
      address: "76 Adeniran Ogunsanya Street, Surulere, Lagos",
      phone: "+234 800 288 6103",
      managerName: "Segun Lawal",
      airtableRecordId: "recBrSurul003",
      createdAt: daysAgo(180),
    },
  ];

  await db.insert(branches).values(branchRecords).onConflictDoNothing();

  const rawCustomers = [
    // 3 Mandatory Demo Cases
    {
      id: "cust_demo_1",
      name: "Chidinma Okafor",
      phone: "+234 803 412 8891",
      email: "chidinma.okafor@gmail.com",
      homeBranchId: "br_lekki",
    },
    {
      id: "cust_demo_2",
      name: "Tunde Adebayo",
      phone: "+234 809 554 2210",
      email: "tunde.adebayo@outlook.com",
      homeBranchId: "br_ikeja",
    },
    {
      id: "cust_demo_3",
      name: "Folake Balogun",
      phone: "+234 812 778 9034",
      email: "folake.balogun@yahoo.com",
      homeBranchId: "br_surulere",
    },
    // Additional realistic Lagos customers
    {
      id: "cust_04",
      name: "Emeka Nwosu",
      phone: "+234 802 331 7742",
      email: "emeka.nwosu@gmail.com",
      homeBranchId: "br_lekki",
    },
    {
      id: "cust_05",
      name: "Amina Yusuf",
      phone: "+234 816 904 1185",
      email: "amina.yusuf@gmail.com",
      homeBranchId: "br_ikeja",
    },
    {
      id: "cust_06",
      name: "Kemi Adeyemi",
      phone: "+234 805 612 3390",
      email: "kemi.adeyemi@icloud.com",
      homeBranchId: "br_lekki",
    },
    {
      id: "cust_07",
      name: "Ibrahim Musa",
      phone: "+234 703 821 4459",
      email: "ibrahim.musa@gmail.com",
      homeBranchId: "br_ikeja",
    },
    {
      id: "cust_08",
      name: "Nneka Udeh",
      phone: "+234 813 229 6618",
      email: "nneka.udeh@company.ng",
      homeBranchId: "br_surulere",
    },
    {
      id: "cust_09",
      name: "Olumide Fashola",
      phone: "+234 803 998 1023",
      email: "olumide.f@gmail.com",
      homeBranchId: "br_lekki",
    },
    {
      id: "cust_10",
      name: "Sadiq Bello",
      phone: "+234 818 447 5521",
      email: "sadiq.bello@gmail.com",
      homeBranchId: "br_ikeja",
    },
    {
      id: "cust_11",
      name: "Yetunde Bakare",
      phone: "+234 806 115 8832",
      email: "yetunde.bakare@yahoo.com",
      homeBranchId: "br_surulere",
    },
    {
      id: "cust_12",
      name: "Chukwudi Ezeaku",
      phone: "+234 814 776 3109",
      email: "c.ezeaku@gmail.com",
      homeBranchId: "br_lekki",
    },
    {
      id: "cust_13",
      name: "Funmilayo Coker",
      phone: "+234 802 885 4190",
      email: "funmi.coker@gmail.com",
      homeBranchId: "br_surulere",
    },
    {
      id: "cust_14",
      name: "Damilola Ajayi",
      phone: "+234 708 334 9920",
      email: "damilola.ajayi@outlook.com",
      homeBranchId: "br_ikeja",
    },
    {
      id: "cust_15",
      name: "Uchechi Ibe",
      phone: "+234 803 661 2478",
      email: "uchechi.ibe@gmail.com",
      homeBranchId: "br_lekki",
    },
    {
      id: "cust_16",
      name: "Wale Shittu",
      phone: "+234 810 502 7734",
      email: "wale.shittu@gmail.com",
      homeBranchId: "br_surulere",
    },
    {
      id: "cust_17",
      name: "Zainab Abdullahi",
      phone: "+234 809 114 6682",
      email: "zainab.a@gmail.com",
      homeBranchId: "br_ikeja",
    },
    {
      id: "cust_18",
      name: "Gbenga Olatunji",
      phone: "+234 815 993 2041",
      email: "gbenga.olatunji@yahoo.com",
      homeBranchId: "br_lekki",
    },
    {
      id: "cust_19",
      name: "Amaka Obi",
      phone: "+234 803 240 5199",
      email: "amaka.obi@gmail.com",
      homeBranchId: "br_surulere",
    },
    {
      id: "cust_20",
      name: "Rotimi Williams",
      phone: "+234 807 654 1122",
      email: "rotimi.w@lagosfirm.ng",
      homeBranchId: "br_lekki",
    },
    {
      id: "cust_21",
      name: "Bisi Onabanjo",
      phone: "+234 802 419 8830",
      email: "bisi.onabanjo@gmail.com",
      homeBranchId: "br_ikeja",
    },
    {
      id: "cust_22",
      name: "Kelechi Anyanwu",
      phone: "+234 812 309 4417",
      email: "kelechi.a@gmail.com",
      homeBranchId: "br_surulere",
    },
    {
      id: "cust_23",
      name: "Temitope Alabi",
      phone: "+234 806 882 1504",
      email: "temitope.alabi@gmail.com",
      homeBranchId: "br_ikeja",
    },
    {
      id: "cust_24",
      name: "Hauwa Garba",
      phone: "+234 706 441 9088",
      email: "hauwa.garba@gmail.com",
      homeBranchId: "br_lekki",
    },
    {
      id: "cust_25",
      name: "Femi Kuti-Martins",
      phone: "+234 803 771 5309",
      email: "femi.martins@gmail.com",
      homeBranchId: "br_surulere",
    },
    {
      id: "cust_26",
      name: "Ogechi Nnamdi",
      phone: "+234 817 204 6811",
      email: "ogechi.nnamdi@gmail.com",
      homeBranchId: "br_ikeja",
    },
  ];

  await db
    .insert(customers)
    .values(
      rawCustomers.map((c, idx) => ({
        ...c,
        phoneNormalized: normalizePhone(c.phone),
        airtableRecordId: `recCust${String(idx + 1).padStart(3, "0")}`,
        createdAt: daysAgo(60 - Math.min(idx, 50)),
      }))
    )
    .onConflictDoNothing();

  const jobRecords = [
    // --- Demo Cases ---
    {
      id: "job_demo_1",
      branchId: "br_lekki",
      customerId: "cust_demo_1",
      serviceDone: "Full Synthetic Oil Change & AC Servicing",
      completedBy: "Adaeze (Front Desk)",
      completedAt: daysAgo(1, 13),
      feedbackToken: "tok-lekki-chidinma-01",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(1, 14),
    },
    {
      id: "job_demo_2",
      branchId: "br_ikeja",
      customerId: "cust_demo_2",
      serviceDone: "Brake Pad Replacement & Wheel Balancing",
      completedBy: "Tobi (Front Desk)",
      completedAt: daysAgo(1, 16),
      feedbackToken: "tok-ikeja-tunde-02",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(1, 17),
    },
    {
      id: "job_demo_3_prev",
      branchId: "br_surulere",
      customerId: "cust_demo_3",
      serviceDone: "Wheel Alignment & Tire Rotation",
      completedBy: "Dami (Front Desk)",
      completedAt: daysAgo(24, 15),
      feedbackToken: "tok-surulere-folake-prev",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(24, 16),
    },
    {
      id: "job_demo_3",
      branchId: "br_surulere",
      customerId: "cust_demo_3",
      serviceDone: "Full Interior & Exterior Detailing",
      completedBy: "Dami (Front Desk)",
      completedAt: daysAgo(0, 9),
      feedbackToken: "tok-surulere-folake-03",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(0, 10),
    },

    // --- Open Manager Alerts (botched job mildly worded, high severity) ---
    {
      id: "job_04",
      branchId: "br_ikeja",
      customerId: "cust_07",
      serviceDone: "Engine Diagnostics & Tune-Up",
      completedBy: "Tobi (Front Desk)",
      completedAt: daysAgo(2, 14),
      feedbackToken: "tok-ikeja-ibrahim-04",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(2, 15),
    },
    {
      id: "job_05",
      branchId: "br_surulere",
      customerId: "cust_11",
      serviceDone: "AC Compressor Repair & Gas Refill",
      completedBy: "Dami (Front Desk)",
      completedAt: daysAgo(3, 17),
      feedbackToken: "tok-surulere-yetunde-05",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(3, 18),
    },
    {
      id: "job_06",
      branchId: "br_lekki",
      customerId: "cust_09",
      serviceDone: "Suspension & Shock Absorber Replacement",
      completedBy: "Adaeze (Front Desk)",
      completedAt: daysAgo(5, 16),
      feedbackToken: "tok-lekki-olumide-06",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(5, 17),
    },

    // --- Resolved Manager Alerts ---
    {
      id: "job_07",
      branchId: "br_ikeja",
      customerId: "cust_14",
      serviceDone: "Transmission Fluid Flush",
      completedBy: "Tobi (Front Desk)",
      completedAt: daysAgo(12, 15),
      feedbackToken: "tok-ikeja-damilola-07",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(12, 16),
    },
    {
      id: "job_08",
      branchId: "br_surulere",
      customerId: "cust_16",
      serviceDone: "Radiator Flush & Cooling System Service",
      completedBy: "Dami (Front Desk)",
      completedAt: daysAgo(19, 14),
      feedbackToken: "tok-surulere-wale-08",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(19, 15),
    },

    // --- Private Queue (pending + sent) ---
    {
      id: "job_09",
      branchId: "br_lekki",
      customerId: "cust_12",
      serviceDone: "Battery Replacement & Electrical Check",
      completedBy: "Adaeze (Front Desk)",
      completedAt: daysAgo(3, 12),
      feedbackToken: "tok-lekki-chukwudi-09",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(3, 13),
    },
    {
      id: "job_10",
      branchId: "br_surulere",
      customerId: "cust_08",
      serviceDone: "Full Synthetic Oil Change",
      completedBy: "Dami (Front Desk)",
      completedAt: daysAgo(4, 15),
      feedbackToken: "tok-surulere-nneka-10",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(4, 16),
    },
    {
      id: "job_11",
      branchId: "br_ikeja",
      customerId: "cust_10",
      serviceDone: "Wheel Alignment & Tire Rotation",
      completedBy: "Tobi (Front Desk)",
      completedAt: daysAgo(7, 13),
      feedbackToken: "tok-ikeja-sadiq-11",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(7, 14),
    },
    {
      id: "job_12",
      branchId: "br_lekki",
      customerId: "cust_18",
      serviceDone: "Pre-Purchase / Roadworthiness Inspection",
      completedBy: "Adaeze (Front Desk)",
      completedAt: daysAgo(14, 11),
      feedbackToken: "tok-lekki-gbenga-12",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(14, 12),
    },
    {
      id: "job_13",
      branchId: "br_ikeja",
      customerId: "cust_17",
      serviceDone: "Full Interior & Exterior Detailing",
      completedBy: "Tobi (Front Desk)",
      completedAt: daysAgo(35, 16),
      feedbackToken: "tok-ikeja-zainab-13",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(35, 17),
    },

    // --- Ready to Post (pending + posted) ---
    {
      id: "job_14",
      branchId: "br_ikeja",
      customerId: "cust_05",
      serviceDone: "Full Synthetic Oil Change",
      completedBy: "Tobi (Front Desk)",
      completedAt: daysAgo(2, 11),
      feedbackToken: "tok-ikeja-amina-14",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(2, 12),
    },
    {
      id: "job_15",
      branchId: "br_lekki",
      customerId: "cust_04",
      serviceDone: "Full Interior & Exterior Detailing",
      completedBy: "Adaeze (Front Desk)",
      completedAt: daysAgo(4, 14),
      feedbackToken: "tok-lekki-emeka-15",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(4, 15),
    },
    {
      id: "job_16",
      branchId: "br_surulere",
      customerId: "cust_13",
      serviceDone: "Brake Pad Replacement & Wheel Balancing",
      completedBy: "Dami (Front Desk)",
      completedAt: daysAgo(6, 12),
      feedbackToken: "tok-surulere-funmi-16",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(6, 13),
    },
    {
      id: "job_17",
      branchId: "br_lekki",
      customerId: "cust_06",
      serviceDone: "AC Compressor Repair & Gas Refill",
      completedBy: "Adaeze (Front Desk)",
      completedAt: daysAgo(9, 15),
      feedbackToken: "tok-lekki-kemi-17",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(9, 16),
    },
    {
      id: "job_18",
      branchId: "br_ikeja",
      customerId: "cust_21",
      serviceDone: "Battery Replacement & Electrical Check",
      completedBy: "Tobi (Front Desk)",
      completedAt: daysAgo(11, 10),
      feedbackToken: "tok-ikeja-bisi-18",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(11, 11),
    },
    {
      id: "job_19",
      branchId: "br_surulere",
      customerId: "cust_19",
      serviceDone: "Engine Diagnostics & Tune-Up",
      completedBy: "Dami (Front Desk)",
      completedAt: daysAgo(16, 13),
      feedbackToken: "tok-surulere-amaka-19",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(16, 14),
    },
    {
      id: "job_20",
      branchId: "br_lekki",
      customerId: "cust_15",
      serviceDone: "Wheel Alignment & Tire Rotation",
      completedBy: "Adaeze (Front Desk)",
      completedAt: daysAgo(21, 12),
      feedbackToken: "tok-lekki-uchechi-20",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(21, 13),
    },
    {
      id: "job_21",
      branchId: "br_lekki",
      customerId: "cust_20",
      serviceDone: "Full Synthetic Oil Change",
      completedBy: "Adaeze (Front Desk)",
      completedAt: daysAgo(33, 14),
      feedbackToken: "tok-lekki-rotimi-21",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(33, 15),
    },
    {
      id: "job_22",
      branchId: "br_surulere",
      customerId: "cust_22",
      serviceDone: "Pre-Purchase / Roadworthiness Inspection",
      completedBy: "Dami (Front Desk)",
      completedAt: daysAgo(39, 11),
      feedbackToken: "tok-surulere-kelechi-22",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(39, 12),
    },

    // --- Needs Human Review (low confidence) ---
    {
      id: "job_23",
      branchId: "br_ikeja",
      customerId: "cust_23",
      serviceDone: "Suspension & Shock Absorber Replacement",
      completedBy: "Tobi (Front Desk)",
      completedAt: daysAgo(1, 11),
      feedbackToken: "tok-ikeja-temitope-23",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(1, 12),
    },
    {
      id: "job_24",
      branchId: "br_lekki",
      customerId: "cust_24",
      serviceDone: "Full Synthetic Oil Change",
      completedBy: "Adaeze (Front Desk)",
      completedAt: daysAgo(2, 16),
      feedbackToken: "tok-lekki-hauwa-24",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(2, 17),
    },
    {
      id: "job_25",
      branchId: "br_surulere",
      customerId: "cust_25",
      serviceDone: "Radiator Flush & Cooling System Service",
      completedBy: "Dami (Front Desk)",
      completedAt: daysAgo(4, 10),
      feedbackToken: "tok-surulere-femi-25",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(4, 11),
    },

    // --- Recent jobs awaiting customer submission (for testing /feedback/[token] & Complete a Job) ---
    {
      id: "job_open_1",
      branchId: "br_ikeja",
      customerId: "cust_26",
      serviceDone: "Full Synthetic Oil Change",
      completedBy: "Tobi (Front Desk)",
      completedAt: daysAgo(0, 8),
      feedbackToken: "demo-ikeja-feedback",
      feedbackRequestStatus: "sent",
      feedbackRequestSentAt: daysAgo(0, 8),
    },
    {
      id: "job_open_2",
      branchId: "br_lekki",
      customerId: "cust_04",
      serviceDone: "Wheel Alignment & Tire Rotation",
      completedBy: "Adaeze (Front Desk)",
      completedAt: daysAgo(0, 7),
      feedbackToken: "demo-lekki-feedback",
      feedbackRequestStatus: "pending",
      feedbackRequestSentAt: null,
    },
    {
      id: "job_open_3",
      branchId: "br_surulere",
      customerId: "cust_13",
      serviceDone: "Battery Replacement & Electrical Check",
      completedBy: "Dami (Front Desk)",
      completedAt: daysAgo(0, 6),
      feedbackToken: "demo-surulere-feedback",
      feedbackRequestStatus: "pending",
      feedbackRequestSentAt: null,
    },
  ];

  const activeJobs = getSeedActiveJobs();

  await db
    .insert(jobs)
    .values([
      ...jobRecords.map((j, idx) => {
        const checkedInAt = new Date(j.completedAt.getTime() - 2 * 60 * 60 * 1000);
        return {
          ...j,
          plateNumber: SEED_JOB_PLATES[j.id] ?? "KJA-100-AA",
          jobStatus: "completed",
          checkedInBy: j.completedBy,
          checkedInAt,
          airtableRecordId: `recJob${String(idx + 1).padStart(3, "0")}`,
          createdAt: checkedInAt,
        };
      }),
      ...activeJobs.map((j) => ({
        ...j,
        createdAt: j.checkedInAt,
      })),
    ])
    .onConflictDoNothing();

  const feedbackRecords = [
    // =========================================================================
    // DEMO CASE 1: Happy customer -> Ready to Post
    // =========================================================================
    {
      id: "fb_demo_1",
      jobId: "job_demo_1",
      branchId: "br_lekki",
      customerId: "cust_demo_1",
      channel: "form",
      message:
        "Honestly the smoothest car service I have had in Lagos. I dropped off my Corolla at the Admiralty Way branch at 9:30 AM and was back on the road by midday. The waiting lounge was spotless, the advisor showed me the old cabin filter before replacing it, and the final bill matched the quote to the last naira. My AC is ice cold now!",
      sentimentScore: 91,
      severity: 1,
      confidence: 97,
      reason: null,
      route: "ready_to_post",
      status: "pending",
      draftReply:
        "Thank you so much, Chidinma! We're delighted our Lekki team kept everything transparent, comfortable, and right on schedule. Enjoy the icy-cold AC and safe drives around Lagos!",
      aiNotes: "Strong positive praise covering turnaround time, transparency, and service quality.",
      isDemoCase: true,
      demoLabel: "Demo Case 1: Happy Customer",
      submittedAt: daysAgo(1, 15),
    },

    // =========================================================================
    // DEMO CASE 2: First-time mild complaint about a delay -> Private Queue
    // =========================================================================
    {
      id: "fb_demo_2",
      jobId: "job_demo_2",
      branchId: "br_ikeja",
      customerId: "cust_demo_2",
      channel: "form",
      message:
        "The mechanics did a neat job on my brakes and the car stops firmly now, which I appreciate. My only gripe is that I was promised 2:00 PM pickup, and I ended up waiting until almost 4:15 PM before the car was ready. A quick call ahead of time would have saved me rushing through Ikeja traffic to get there early.",
      sentimentScore: -28,
      severity: 2,
      confidence: 92,
      reason: "delay",
      route: "private_queue",
      status: "pending",
      draftReply:
        "Hi Tunde, thank you for choosing our Ikeja branch and for letting us know about the wait. We're glad the brakes feel solid, though keeping you waiting past the 2:00 PM estimate—especially after navigating Ikeja traffic—is not the standard we aim for. I've flagged this with our service advisor so we send proactive WhatsApp or phone updates whenever a bay runs behind. We'd love to offer a complimentary exterior wash on your next visit. — AutoPulse Ikeja",
      aiNotes: "First-time complaint from this phone number. Mild delay frustration; repair quality praised.",
      isDemoCase: true,
      demoLabel: "Demo Case 2: First-Time Mild Delay",
      submittedAt: daysAgo(1, 19),
    },

    // =========================================================================
    // DEMO CASE 3: Prior mild complaint (3 weeks ago) + New mild complaint -> Manager Alert
    // =========================================================================
    {
      id: "fb_demo_3_prev",
      jobId: "job_demo_3_prev",
      branchId: "br_surulere",
      customerId: "cust_demo_3",
      channel: "email",
      message:
        "Good afternoon. The alignment feels fine on the road, though nobody updated me when the power went off briefly and it took an extra hour past the time I was told. Otherwise staff were polite.",
      sentimentScore: -24,
      severity: 2,
      confidence: 89,
      reason: "delay",
      route: "private_queue",
      status: "sent",
      draftReply:
        "Hello Folake, thank you for your patience during the brief delay at Surulere. We apologize for not updating you sooner during the changeover and have reminded the desk to keep waiting customers informed. Thank you for trusting us with your vehicle!",
      aiNotes: "Prior mild complaint from +234 812 778 9034.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(24, 18),
    },
    {
      id: "fb_demo_3",
      jobId: "job_demo_3",
      branchId: "br_surulere",
      customerId: "cust_demo_3",
      channel: "form",
      message:
        "The outside polish looks nice and the team was courteous as usual, but when I got home I noticed the back seat carpet still had crumbs under the mat and the dashboard console was slightly dusty. Not a huge deal, just expected a bit more attention to detail for the full package.",
      sentimentScore: -22,
      severity: 2,
      confidence: 90,
      reason: "customer_service",
      route: "manager_alert",
      status: "pending",
      draftReply:
        "Dear Folake, this is Segun, Branch Manager at AutoPulse Surulere. Thank you for coming back to us—and I'm genuinely sorry we fell short on the interior finish, especially after the delay during your last visit. You shouldn't have to settle for 'almost done.' I'd like to personally arrange a complimentary 30-minute interior re-touch and vacuum at a time that suits you this week, at no cost. Please reply with a convenient slot or call me directly.",
      aiNotes:
        "Mildly worded (severity 2), automatically escalated to Manager Alert because +234 812 778 9034 left negative feedback on a previous visit.",
      isDemoCase: true,
      demoLabel: "Demo Case 3: Repeat Customer (Mild)",
      submittedAt: daysAgo(0, 11),
    },

    // =========================================================================
    // Other Open Manager Alerts (botched job mildly worded, high severity)
    // =========================================================================
    {
      id: "fb_04",
      jobId: "job_04",
      branchId: "br_ikeja",
      customerId: "cust_07",
      channel: "form",
      message:
        "Everyone at the Ikeja desk was very respectful and helpful. However, the check-engine light came right back on this morning on Third Mainland Bridge and there is still a faint misfire when accelerating, so I think the root issue wasn't fully fixed.",
      sentimentScore: -35,
      severity: 3,
      confidence: 93,
      reason: "botched_job",
      route: "manager_alert",
      status: "pending",
      draftReply:
        "Hello Ibrahim, thank you for reaching out right away. I'm Babatunde, Manager at AutoPulse Ikeja. While I'm glad our desk team treated you well, having the check-engine light and misfire return after a tune-up is unacceptable. Please bring the vehicle back at your earliest convenience—we'll prioritize a full senior-technician re-diagnosis at zero charge and get it sorted properly.",
      aiNotes: "Politely worded (severity 3), escalated to Manager Alert because reason is botched_job.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(2, 17),
    },
    {
      id: "fb_05",
      jobId: "job_05",
      branchId: "br_surulere",
      customerId: "cust_11",
      channel: "email",
      message:
        "I am extremely disappointed. I paid over ₦185,000 for AC compressor repair and gas refill on Tuesday and by Thursday evening in Lekki-Epe traffic it was blowing pure hot air again. Nobody picked up the branch line when I called twice. I need this fixed urgently or a refund.",
      sentimentScore: -84,
      severity: 5,
      confidence: 98,
      reason: "botched_job",
      route: "manager_alert",
      status: "pending",
      draftReply:
        "Dear Yetunde, I sincerely apologize for the AC failure after your repair and for the unanswered calls—that is completely frustrating, especially in Lagos traffic. I am Segun, Branch Manager at Surulere, and I am taking personal ownership of this. I've reserved our lead AC technician first thing tomorrow morning for a full warranty inspection at no cost to you. Please let me know what time works best and I will meet you personally.",
      aiNotes: "Severe complaint (5/5) + botched repair + unanswered follow-up calls.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(3, 19),
    },
    {
      id: "fb_06",
      jobId: "job_06",
      branchId: "br_lekki",
      customerId: "cust_09",
      channel: "form",
      message:
        "The work itself seems okay, but the service advisor who handled my handover was surprisingly rude and dismissive when I asked to see the replaced shock absorbers. I expect much better professionalism at the prices Lekki charges.",
      sentimentScore: -71,
      severity: 4,
      confidence: 94,
      reason: "staff_attitude",
      route: "manager_alert",
      status: "pending",
      draftReply:
        "Dear Olumide, thank you for speaking up. Asking to inspect replaced parts is completely your right, and I am truly sorry you were met with anything less than warmth and respect at our Lekki branch. I am addressing this directly with our front-of-house team today. Please reach out if I can follow up personally—we value your trust and want your next visit to feel effortless.",
      aiNotes: "High severity (4/5) complaint regarding staff attitude during handover.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(5, 19),
    },

    // =========================================================================
    // Resolved Manager Alerts
    // =========================================================================
    {
      id: "fb_07",
      jobId: "job_07",
      branchId: "br_ikeja",
      customerId: "cust_14",
      channel: "email",
      message:
        "After the transmission flush yesterday I noticed a small dark fluid spot under my garage this morning. Could someone check if the drain plug gasket was seated properly?",
      sentimentScore: -48,
      severity: 3,
      confidence: 91,
      reason: "botched_job",
      route: "manager_alert",
      status: "acted_on",
      draftReply:
        "Hi Damilola, thank you for flagging that immediately. Please let us inspect the drain plug right away—we can either send a mobile tech to your location today or prioritize you at our Ikeja bay at no cost.",
      aiNotes: "Escalated due to botched_job risk (fluid leak post-flush).",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(12, 18),
    },
    {
      id: "fb_08",
      jobId: "job_08",
      branchId: "br_surulere",
      customerId: "cust_16",
      channel: "form",
      message:
        "Very unhappy with the surprise extra charges added to my invoice without calling me first. The original estimate was ₦45,000 and I was told ₦78,000 at pickup.",
      sentimentScore: -76,
      severity: 4,
      confidence: 95,
      reason: "price",
      route: "manager_alert",
      status: "acted_on",
      draftReply:
        "Hello Wale, I apologize for the unapproved jump in your invoice. Our policy requires customer sign-off before any additional parts are fitted. I would like to review the itemized receipt with you today and make this right.",
      aiNotes: "High severity (4/5) pricing transparency issue.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(19, 17),
    },

    // =========================================================================
    // Private Queue (pending + sent)
    // =========================================================================
    {
      id: "fb_09",
      jobId: "job_09",
      branchId: "br_lekki",
      customerId: "cust_12",
      channel: "form",
      message:
        "Fast installation and polite technician, just felt the battery price was noticeably higher than what I later saw for the exact same brand in Victoria Island. Would help to mention warranty benefits up front.",
      sentimentScore: -19,
      severity: 2,
      confidence: 88,
      reason: "price",
      route: "private_queue",
      status: "pending",
      draftReply:
        "Hi Chukwudi, thanks for visiting our Lekki branch and sharing candid feedback! Our battery pricing includes the 18-month direct replacement warranty and alternator health test, though we should have explained that clearly before you paid. We're glad the installation was quick and appreciate you choosing us.",
      aiNotes: "Mild price sensitivity, first-time negative feedback.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(3, 15),
    },
    {
      id: "fb_10",
      jobId: "job_10",
      branchId: "br_surulere",
      customerId: "cust_08",
      channel: "email",
      message:
        "Service was okay, though the reception area AC wasn't cooling well and the POS terminal failed twice so checkout took longer than expected.",
      sentimentScore: -25,
      severity: 2,
      confidence: 87,
      reason: "customer_service",
      route: "private_queue",
      status: "pending",
      draftReply:
        "Hello Nneka, thank you for letting us know! We've had the lounge AC unit serviced this week and added a backup POS terminal so checkout stays smooth even when network dips. We appreciate your patience and hope your next visit at Surulere is much more comfortable.",
      aiNotes: "Mild lounge comfort and POS checkout friction.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(4, 18),
    },
    {
      id: "fb_11",
      jobId: "job_11",
      branchId: "br_ikeja",
      customerId: "cust_10",
      channel: "form",
      message:
        "Wheel alignment is spot on now. Just took about 50 minutes longer than the 1-hour slot because a lift got delayed ahead of mine.",
      sentimentScore: -16,
      severity: 1,
      confidence: 90,
      reason: "delay",
      route: "private_queue",
      status: "sent",
      draftReply:
        "Hi Sadiq, glad the alignment feels great! Sorry about the extra 50-minute wait while we cleared the bay ahead of you. We're tightening our appointment buffers in Ikeja to keep slots accurate.",
      aiNotes: "Minor delay complaint, already sent.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(7, 16),
    },
    {
      id: "fb_12",
      jobId: "job_12",
      branchId: "br_lekki",
      customerId: "cust_18",
      channel: "form",
      message:
        "Good thorough inspection report, though I had to follow up twice on WhatsApp to receive the PDF copy after leaving.",
      sentimentScore: -21,
      severity: 2,
      confidence: 86,
      reason: "customer_service",
      route: "private_queue",
      status: "sent",
      draftReply:
        "Hi Gbenga, thank you for flagging that! You shouldn't have to chase us for your inspection report. We've updated our handover checklist so PDFs go out before keys are returned.",
      aiNotes: "Mild follow-up delay on inspection PDF.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(14, 15),
    },
    {
      id: "fb_13",
      jobId: "job_13",
      branchId: "br_ikeja",
      customerId: "cust_17",
      channel: "form",
      message:
        "Nice wash overall, but it took almost 4 hours because the detailing team looked short-staffed on Saturday morning.",
      sentimentScore: -31,
      severity: 2,
      confidence: 89,
      reason: "delay",
      route: "private_queue",
      status: "sent",
      draftReply:
        "Hello Zainab, thank you for your honest note. Saturdays can get busy at Ikeja and we've added extra detailing hands for weekend mornings so turnaround stays brisk.",
      aiNotes: "Weekend detailing delay (previous 30-day window).",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(35, 19),
    },

    // =========================================================================
    // Ready to Post (pending + posted)
    // =========================================================================
    {
      id: "fb_14",
      jobId: "job_14",
      branchId: "br_ikeja",
      customerId: "cust_05",
      channel: "form",
      message:
        "Very impressed with the Ikeja workshop! Tobi at the front desk checked me in within two minutes, showed me the exact oil spec recommended for my Honda CR-V, and finished before my lunch break ended. Clean bays and zero pushy upselling.",
      sentimentScore: 86,
      severity: 1,
      confidence: 96,
      reason: null,
      route: "ready_to_post",
      status: "pending",
      draftReply: null,
      aiNotes: "Authentic positive review highlighting staff speed and honesty.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(2, 13),
    },
    {
      id: "fb_15",
      jobId: "job_15",
      branchId: "br_lekki",
      customerId: "cust_04",
      channel: "form",
      message:
        "My SUV looks showroom fresh again. They removed stubborn coffee stains from the beige leather seats I thought were permanent. Worth every naira and the Lekki team even parked it in the shade for pickup.",
      sentimentScore: 94,
      severity: 1,
      confidence: 98,
      reason: null,
      route: "ready_to_post",
      status: "pending",
      draftReply: null,
      aiNotes: "Enthusiastic praise for detailing quality.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(4, 17),
    },
    {
      id: "fb_16",
      jobId: "job_16",
      branchId: "br_surulere",
      customerId: "cust_13",
      channel: "email",
      message:
        "Thank you to the Surulere crew for fixing the squeaking brakes quickly before my weekend trip to Ibadan. Calm atmosphere, fair pricing, and very respectful mechanics.",
      sentimentScore: 82,
      severity: 1,
      confidence: 94,
      reason: null,
      route: "ready_to_post",
      status: "pending",
      draftReply: null,
      aiNotes: "Positive email reply praising speed, price, and courtesy.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(6, 15),
    },
    {
      id: "fb_17",
      jobId: "job_17",
      branchId: "br_lekki",
      customerId: "cust_06",
      channel: "form",
      message:
        "Great experience as always at Lekki. They diagnosed the AC relay issue properly instead of telling me to buy a brand-new compressor. Saved me so much money—definitely my go-to garage.",
      sentimentScore: 89,
      severity: 1,
      confidence: 97,
      reason: null,
      route: "ready_to_post",
      status: "posted",
      draftReply: null,
      aiNotes: "Trust and integrity highlight.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(9, 17),
    },
    {
      id: "fb_18",
      jobId: "job_18",
      branchId: "br_ikeja",
      customerId: "cust_21",
      channel: "form",
      message:
        "Quick battery swap and they also checked my alternator charging rate for free. Neat, organized, and very reassuring for someone who knows nothing about car engines!",
      sentimentScore: 79,
      severity: 1,
      confidence: 93,
      reason: null,
      route: "ready_to_post",
      status: "posted",
      draftReply: null,
      aiNotes: "Warm praise for clarity and thoroughness.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(11, 13),
    },
    {
      id: "fb_19",
      jobId: "job_19",
      branchId: "br_surulere",
      customerId: "cust_19",
      channel: "form",
      message:
        "Finally found a reliable auto shop in Surulere. They printed out the diagnostic scan, explained everything in plain English, and kept my car spotless inside.",
      sentimentScore: 85,
      severity: 1,
      confidence: 95,
      reason: null,
      route: "ready_to_post",
      status: "posted",
      draftReply: null,
      aiNotes: "Positive testimonial for Surulere branch.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(16, 16),
    },
    {
      id: "fb_20",
      jobId: "job_20",
      branchId: "br_lekki",
      customerId: "cust_15",
      channel: "form",
      message:
        "Steering pulls zero percent now—drives like new! Polite staff, quick WhatsApp updates, and strong Wi-Fi while I took a work call in the lounge.",
      sentimentScore: 88,
      severity: 1,
      confidence: 95,
      reason: null,
      route: "ready_to_post",
      status: "posted",
      draftReply: null,
      aiNotes: "Great remote-worker friendly review.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(21, 14),
    },
    {
      id: "fb_21",
      jobId: "job_21",
      branchId: "br_lekki",
      customerId: "cust_20",
      channel: "form",
      message:
        "Consistent quality on my third visit this year. In and out in 45 minutes with a complimentary windshield top-up.",
      sentimentScore: 80,
      severity: 1,
      confidence: 94,
      reason: null,
      route: "ready_to_post",
      status: "posted",
      draftReply: null,
      aiNotes: "Repeat happy customer (previous 30-day window).",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(33, 16),
    },
    {
      id: "fb_22",
      jobId: "job_22",
      branchId: "br_surulere",
      customerId: "cust_22",
      channel: "form",
      message:
        "Super thorough pre-purchase inspection. Spotted a worn bushing the seller didn't mention and helped me negotiate a better deal.",
      sentimentScore: 84,
      severity: 1,
      confidence: 96,
      reason: null,
      route: "ready_to_post",
      status: "posted",
      draftReply: null,
      aiNotes: "Strong positive review (previous 30-day window).",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(39, 13),
    },

    // =========================================================================
    // Needs Human Review (low confidence < 65)
    // =========================================================================
    {
      id: "fb_23",
      jobId: "job_23",
      branchId: "br_ikeja",
      customerId: "cust_23",
      channel: "form",
      message:
        "Una try sha, the car dey glide well now, no wahala... only say the bill nearly scatter my weekend budget lol. We go see next time.",
      sentimentScore: 8,
      severity: 2,
      confidence: 46,
      reason: "price",
      route: "needs_human_review",
      status: "pending",
      draftReply: null,
      aiNotes:
        "Mixed Nigerian Pidgin sentiment: praises ride quality but jokes about price. AI confidence 46% — human should confirm if positive or mild price concern.",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(1, 14),
    },
    {
      id: "fb_24",
      jobId: "job_24",
      branchId: "br_lekki",
      customerId: "cust_24",
      channel: "form",
      message: "It was fine. Could be better, could be worse.",
      sentimentScore: 0,
      severity: 1,
      confidence: 39,
      reason: null,
      route: "needs_human_review",
      status: "pending",
      draftReply: null,
      aiNotes:
        "Too brief and ambiguous to determine sentiment or complaint reason reliably (confidence 39%).",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(2, 18),
    },
    {
      id: "fb_25",
      jobId: "job_25",
      branchId: "br_surulere",
      customerId: "cust_25",
      channel: "email",
      message:
        "Thanks, wow didn't expect to spend my whole Friday with you guys haha, at least the tea was warm and the mechanic knows his stuff. Tell Musa thanks for checking the hose.",
      sentimentScore: 5,
      severity: 2,
      confidence: 52,
      reason: "delay",
      route: "needs_human_review",
      status: "pending",
      draftReply: null,
      aiNotes:
        "Possible light sarcasm about wait time mixed with genuine gratitude for technician Musa (confidence 52%).",
      isDemoCase: false,
      demoLabel: null,
      submittedAt: daysAgo(4, 13),
    },
  ];

  await db
    .insert(feedback)
    .values(
      feedbackRecords.map((f, idx) => ({
        ...f,
        airtableRecordId: `recFb${String(idx + 1).padStart(3, "0")}`,
        updatedAt: f.submittedAt,
      }))
    )
    .onConflictDoNothing();

  const alertRecords = [
    {
      id: "al_demo_3",
      feedbackId: "fb_demo_3",
      branchId: "br_surulere",
      customerId: "cust_demo_3",
      triggers: ["repeat_complaint"],
      status: "open",
      resolutionNote: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: daysAgo(0, 11),
    },
    {
      id: "al_04",
      feedbackId: "fb_04",
      branchId: "br_ikeja",
      customerId: "cust_07",
      triggers: ["botched_job"],
      status: "open",
      resolutionNote: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: daysAgo(2, 17),
    },
    {
      id: "al_05",
      feedbackId: "fb_05",
      branchId: "br_surulere",
      customerId: "cust_11",
      triggers: ["high_severity", "botched_job"],
      status: "open",
      resolutionNote: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: daysAgo(3, 19),
    },
    {
      id: "al_06",
      feedbackId: "fb_06",
      branchId: "br_lekki",
      customerId: "cust_09",
      triggers: ["high_severity"],
      status: "open",
      resolutionNote: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: daysAgo(5, 19),
    },
    {
      id: "al_07",
      feedbackId: "fb_07",
      branchId: "br_ikeja",
      customerId: "cust_14",
      triggers: ["botched_job"],
      status: "resolved",
      resolutionNote:
        "Called Damilola within 20 minutes. Replaced the crush washer on the transmission drain plug the same afternoon at zero cost, road-tested, and confirmed zero leaks. Customer was very appreciative.",
      resolvedBy: "Babatunde Ogunleye (Branch Manager)",
      resolvedAt: daysAgo(11, 16),
      createdAt: daysAgo(12, 18),
    },
    {
      id: "al_08",
      feedbackId: "fb_08",
      branchId: "br_surulere",
      customerId: "cust_16",
      triggers: ["high_severity"],
      status: "resolved",
      resolutionNote:
        "Reviewed itemized invoice with Wale—two coolant hoses were added without written approval. Issued a ₦15,000 goodwill credit and updated our branch rule requiring WhatsApp estimate confirmation above ₦10,000.",
      resolvedBy: "Segun Lawal (Branch Manager)",
      resolvedAt: daysAgo(18, 12),
      createdAt: daysAgo(19, 17),
    },
  ];

  await db
    .insert(alerts)
    .values(
      alertRecords.map((a, idx) => ({
        ...a,
        airtableRecordId: `recAl${String(idx + 1).padStart(3, "0")}`,
      }))
    )
    .onConflictDoNothing();

  return {
    seeded: true,
    counts: {
      branches: branchRecords.length,
      customers: rawCustomers.length,
      jobs: jobRecords.length + activeJobs.length,
      feedback: feedbackRecords.length,
      alerts: alertRecords.length,
    },
  };
}
