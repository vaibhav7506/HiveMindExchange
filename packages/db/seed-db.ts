import { db } from './index.ts';
import { markets } from './schema.ts';

async function seedDatabase() {
  try {
    console.log('Seeding markets...');

    // Check if markets already exist
    const existingMarkets = await db.select().from(markets);
    if (existingMarkets.length > 0) {
      console.log('Markets already exist, skipping seed');
      return;
    }

    // Insert sample markets
    await db.insert(markets).values([
      {
        title: "Will Bitcoin reach $100,000 by end of 2026?",
        description: "This market resolves to YES if Bitcoin (BTC) trades at or above $100,000 on any major exchange before December 31, 2026.",
        resolutionDescription: "Resolves based on Bitcoin price on major exchanges",
        yesOrderbook: {},
        noOrderbook: {},
        totalQty: 0,
        lmsrB: 1000,
        lmsrQYes: 0,
        lmsrQNo: 0,
      },
      {
        title: "Will Ethereum 2.0 fully launch by Q2 2026?",
        description: "This market resolves to YES if Ethereum completes its full transition to proof-of-stake and all planned upgrades are implemented by June 30, 2026.",
        resolutionDescription: "Resolves based on Ethereum network upgrades",
        yesOrderbook: {},
        noOrderbook: {},
        totalQty: 0,
        lmsrB: 1000,
        lmsrQYes: 0,
        lmsrQNo: 0,
      },
      {
        title: "Will Solana's market cap exceed $100B in 2026?",
        description: "This market resolves to YES if Solana's total market capitalization reaches or exceeds $100 billion at any point during 2026.",
        resolutionDescription: "Resolves based on Solana market cap data",
        yesOrderbook: {},
        noOrderbook: {},
        totalQty: 0,
        lmsrB: 1000,
        lmsrQYes: 0,
        lmsrQNo: 0,
      },
    ]);

    console.log('Sample markets seeded successfully!');
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
}

seedDatabase();
