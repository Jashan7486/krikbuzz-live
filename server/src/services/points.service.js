export const BUCKETS = ['0-5', '6-10', '11+'];

// The database enum names for the three buckets
export const TO_DB = { '0-5': 'ZERO_TO_FIVE', '6-10': 'SIX_TO_TEN', '11+': 'ELEVEN_PLUS' };

export const bucketFor = (runs) => (runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+');

// Exact bucket 10, next-door bucket 3, otherwise 0
export function pointsFor(predicted, runs) {
  const distance = Math.abs(BUCKETS.indexOf(predicted) - BUCKETS.indexOf(bucketFor(runs)));
  return [10, 3, 0][distance];
}

// Called inside the ball's transaction. Only unscored rows are touched,
// so an over can never be scored twice
export async function scoreOver(tx, { matchId, cycle, innings, over }, runs) {
  let scored = 0;
  for (const bucket of BUCKETS) {
    const { count } = await tx.prediction.updateMany({
      where: { matchId, cycle, innings, over, bucket: TO_DB[bucket], points: null },
      data: { points: pointsFor(bucket, runs), scoredAt: new Date() },
    });
    scored += count;
  }
  return scored;
}
