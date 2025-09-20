import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Clear existing data
  await prisma.bid.deleteMany();
  await prisma.bidder.deleteMany();
  await prisma.inviteLink.deleteMany();
  await prisma.bidSession.deleteMany();
  await prisma.registeredBidder.deleteMany();

  // Create test registered bidders
  const registeredBidders = await Promise.all([
    prisma.registeredBidder.create({
      data: {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+1234567890',
        verified: true,
      },
    }),
    prisma.registeredBidder.create({
      data: {
        name: 'Jane Smith', 
        email: 'jane@example.com',
        phone: '+0987654321',
        verified: true,
      },
    }),
    prisma.registeredBidder.create({
      data: {
        name: 'Bob Johnson',
        email: 'bob@example.com',
        phone: '+1122334455',
        verified: true,
      },
    }),
  ]);

  console.log('✅ Created test registered bidders:', registeredBidders.length);

  // Create multiple test sessions with different dates within last 30 days
  const sessions: any[] = [];
  
  // Session 1 - 5 days ago
  const session1 = await prisma.bidSession.create({
    data: {
      title: 'iPhone 15 Pro Max Auction',
      description: 'Brand new iPhone 15 Pro Max 256GB - Test Session',
      category: 'ELECTRONICS',
      basePrice: 1000.0,
      timeLimit: 3600, 
      turnTime: 30,
      bidLimitPerUser: 5,
      status: 'COMPLETED',
      startTime: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    },
  });
  sessions.push(session1);

  // Session 2 - 10 days ago  
  const session2 = await prisma.bidSession.create({
    data: {
      title: 'Office Supplies Procurement',
      description: 'Bulk office supplies for Q4',
      category: 'SUPPLIES',
      basePrice: 2000.0,
      timeLimit: 3600,
      turnTime: 30,
      bidLimitPerUser: 5,
      status: 'COMPLETED',
      startTime: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
      createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
    },
  });
  sessions.push(session2);

  // Session 3 - 15 days ago
  const session3 = await prisma.bidSession.create({
    data: {
      title: 'IT Equipment Purchase',
      description: 'Laptops and monitors for office',
      category: 'ELECTRONICS',
      basePrice: 1500.0,
      timeLimit: 3600,
      turnTime: 30,
      bidLimitPerUser: 5,
      status: 'COMPLETED', 
      startTime: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000), // 15 days ago
      createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
    },
  });
  sessions.push(session3);

  console.log('✅ Created test sessions:', sessions.length);

  // Create bidders and bids for each session
  let totalBids = 0;
  let totalBidders = 0;

  for (const session of sessions) {
    // Create bidders for this session linked to registered bidders
    const sessionBidders = await Promise.all(
      registeredBidders.map(async (regBidder) => {
        return prisma.bidder.create({
          data: {
            sessionId: session.id,
            registeredBidderId: regBidder.id,
            name: regBidder.name,
            email: regBidder.email,
            phone: regBidder.phone,
            verified: true,
          },
        });
      })
    );

    // Create different bid amounts for each session
    const baseBidAmount = session.basePrice * 0.8; // Start at 80% of base price
    const bids = await Promise.all([
      // John's bids
      prisma.bid.create({
        data: {
          sessionId: session.id,
          bidderId: sessionBidders[0].id,
          amount: baseBidAmount + 50,
          proposal: `First bid from John for ${session.title}`,
          timestamp: new Date(session.createdAt.getTime() + 10 * 60 * 1000), // 10 min after session start
        },
      }),
      prisma.bid.create({
        data: {
          sessionId: session.id,
          bidderId: sessionBidders[0].id,
          amount: baseBidAmount,
          proposal: `Second bid from John - lower`,
          timestamp: new Date(session.createdAt.getTime() + 20 * 60 * 1000), // 20 min after
        },
      }),
      // Jane's bids
      prisma.bid.create({
        data: {
          sessionId: session.id,
          bidderId: sessionBidders[1].id,
          amount: baseBidAmount + 70,
          proposal: `First bid from Jane for ${session.title}`,
          timestamp: new Date(session.createdAt.getTime() + 15 * 60 * 1000), // 15 min after
        },
      }),
      prisma.bid.create({
        data: {
          sessionId: session.id,
          bidderId: sessionBidders[1].id,
          amount: baseBidAmount + 20,
          proposal: `Second bid from Jane - lower`,
          timestamp: new Date(session.createdAt.getTime() + 25 * 60 * 1000), // 25 min after
        },
      }),
      // Bob's bids
      prisma.bid.create({
        data: {
          sessionId: session.id,
          bidderId: sessionBidders[2].id,
          amount: baseBidAmount + 100,
          proposal: `First bid from Bob for ${session.title}`,
          timestamp: new Date(session.createdAt.getTime() + 5 * 60 * 1000), // 5 min after
        },
      }),
      prisma.bid.create({
        data: {
          sessionId: session.id,
          bidderId: sessionBidders[2].id,
          amount: baseBidAmount - 30,
          proposal: `Winning bid from Bob`,
          timestamp: new Date(session.createdAt.getTime() + 30 * 60 * 1000), // 30 min after
        },
      }),
    ]);

    // Update session analytics
    await prisma.bidSession.update({
      where: { id: session.id },
      data: {
        totalBids: bids.length,
        totalBidders: sessionBidders.length,
        lowestBid: Math.min(...bids.map(b => b.amount)),
        highestBid: Math.max(...bids.map(b => b.amount)),
        averageBid: bids.reduce((sum, b) => sum + b.amount, 0) / bids.length,
      },
    });

    totalBids += bids.length;
    totalBidders += sessionBidders.length;
    
    console.log(`✅ Created session ${session.title}: ${bids.length} bids, ${sessionBidders.length} bidders`);
  }

  console.log(`✅ Total created: ${totalBids} bids, ${totalBidders} bidders across ${sessions.length} sessions`);

  console.log('\n� Admin Panel: http://localhost:3000/admin-panel.html');
  console.log('� Document Verification: http://localhost:3000/document-verification.html');
  
  // Display test session URLs
  console.log('\n� Test Session URLs:');
  sessions.forEach((session, index) => {
    console.log(`${index + 1}. ${session.title}: http://localhost:3000/bid/${session.id}`);
  });
  
  // Display test credentials
  console.log('\n📝 Test Bidder Credentials:');
  console.log('1. Email: john@example.com, Phone: +1234567890');
  console.log('2. Email: jane@example.com, Phone: +0987654321');
  console.log('3. Email: bob@example.com, Phone: +1122334455');
  
  console.log('\n🎯 Analytics Test:');
  console.log('- Test Overview: http://localhost:3003/analytics/overview');
  console.log('- Test Savings: http://localhost:3003/analytics/savings?timeRange=30d&groupBy=week');
  console.log('- All sessions have completed status with basePrice and lowestBid for analytics');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
