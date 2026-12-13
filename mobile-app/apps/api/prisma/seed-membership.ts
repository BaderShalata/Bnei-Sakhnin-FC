/**
 * Membership tiers.
 *
 * Three tiers, each with benefits that are actually enforced somewhere: the multiplier at the
 * loyalty ledger, the discount at shop checkout, and the priority window when a ticket hold is
 * taken. A tier whose benefits nothing reads would be a subscription the club cannot honour.
 *
 *   npm run db:seed-membership -w @sakhnin/api
 */
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

const prisma = new PrismaClient();

const TIERS = [
  {
    key: 'supporter',
    ar: 'عضوية المشجع',
    he: 'מנוי אוהד',
    en: 'Supporter',
    descriptionAr: 'نقاط مضاعفة وخصم في المتجر.',
    priceMinor: 12_000,
    loyaltyMultiplierBps: 125,
    shopDiscountPercent: 5,
    ticketPriorityHours: 0,
    allowsSeasonTicket: false,
  },
  {
    key: 'gold',
    ar: 'العضوية الذهبية',
    he: 'מנוי זהב',
    en: 'Gold',
    descriptionAr: 'أولوية شراء التذاكر قبل ٢٤ ساعة، ونقاط ×١٫٥.',
    priceMinor: 30_000,
    loyaltyMultiplierBps: 150,
    shopDiscountPercent: 10,
    ticketPriorityHours: 24,
    allowsSeasonTicket: false,
  },
  {
    key: 'season',
    ar: 'عضوية الموسم',
    he: 'מנוי עונתי',
    en: 'Season',
    descriptionAr: 'تذكرة موسم لكل مباريات الأرض، وأولوية ٤٨ ساعة.',
    priceMinor: 90_000,
    loyaltyMultiplierBps: 200,
    shopDiscountPercent: 15,
    ticketPriorityHours: 48,
    allowsSeasonTicket: true,
  },
];

async function main(): Promise<void> {
  for (const [index, t] of TIERS.entries()) {
    const existing = await prisma.membershipTier.findUnique({ where: { key: t.key } });
    if (existing) {
      console.log(`  ${t.key} already exists`);
      continue;
    }
    await prisma.membershipTier.create({
      data: {
        id: randomUUID(),
        key: t.key,
        priceMinor: t.priceMinor,
        durationDays: 365,
        loyaltyMultiplierBps: t.loyaltyMultiplierBps,
        shopDiscountPercent: t.shopDiscountPercent,
        ticketPriorityHours: t.ticketPriorityHours,
        allowsSeasonTicket: t.allowsSeasonTicket,
        sortOrder: index,
        translations: {
          create: [
            { id: randomUUID(), locale: 'ar', name: t.ar, description: t.descriptionAr },
            { id: randomUUID(), locale: 'he', name: t.he },
            { id: randomUUID(), locale: 'en', name: t.en },
          ],
        },
      },
    });
    console.log(
      `  ${t.key} — ₪${t.priceMinor / 100}, ×${t.loyaltyMultiplierBps / 100} points, ` +
        `${t.shopDiscountPercent}% off, ${t.ticketPriorityHours}h priority`,
    );
  }
  console.log('Membership tiers seeded.');
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
