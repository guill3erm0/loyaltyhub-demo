export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (
    !url ||
    url !== process.env.DATABASE_URL ||
    !/^\/loyaltyhub_test_[a-f0-9]{20}$/.test(new URL(url).pathname)
  ) {
    throw new Error('Use npm test to create an isolated LoyaltyHub database.');
  }
  return url;
}
