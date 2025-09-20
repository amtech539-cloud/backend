import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const bidders = await prisma.registeredBidder.createMany({
    data: [
      {
        name: 'Alice Johnson',
        email: 'alice@example.com',
        phone: '9876543210',
        verified: true,
      },
      {
        name: 'Bob Smith',
        email: 'bob@example.com',
        phone: '9123456780',
        verified: false,
      },
      {
        name: 'Charlie Brown',
        email: 'charlie@example.com',
        phone: '9988776655',
        verified: true,
      },
    ],
    skipDuplicates: true,
  });

  console.log(`${bidders.count} bidders inserted`);
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());
