import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMagi2EditQuote,
  toCustomerMagi2EditQuote,
} from '../server/config/magi2EditPricing.js';

function expectedCredits(wholesaleUsd, { usdToInr = 95, creditRealizedValueInr = 0.8696 } = {}) {
  return Math.ceil((wholesaleUsd * 1.05 * usdToInr) / creditRealizedValueInr);
}

test('Magic 2 EditTable quotes use Tein rates and add one 5% uplift', () => {
  const plain720 = calculateMagi2EditQuote({ resolution: '720p', outputDuration: 5 });
  assert.equal(plain720.wholesaleUsd, 5 * 0.0456);
  assert.equal(plain720.markupPct, 5);
  assert.equal(plain720.credits, expectedCredits(5 * 0.0456));

  const reference720 = calculateMagi2EditQuote({
    resolution: '720p', outputDuration: 5, referenceVideoDurations: [5],
  });
  assert.equal(reference720.referenceSeconds, 5);
  assert.equal(reference720.billableSeconds, 10);
  assert.equal(reference720.wholesaleUsd, 10 * 0.0276);
  assert.equal(reference720.credits, expectedCredits(10 * 0.0276));

  const shortReference720 = calculateMagi2EditQuote({
    resolution: '720p', outputDuration: 5, referenceVideoDurations: [1],
  });
  assert.equal(shortReference720.billableSeconds, 5 * (5 / 3));

  const plain1080 = calculateMagi2EditQuote({ resolution: '1080p', outputDuration: 5 });
  const reference1080 = calculateMagi2EditQuote({
    resolution: '1080p', outputDuration: 5, referenceVideoDurations: [12],
  });
  assert.equal(plain1080.wholesaleUsd, 5 * 0.086);
  assert.equal(reference1080.referenceSeconds, 12);
  assert.equal(reference1080.billableSeconds, 5);
  assert.equal(reference1080.wholesaleUsd, plain1080.wholesaleUsd);
  assert.equal(reference1080.credits, plain1080.credits);

  assert.equal(toCustomerMagi2EditQuote(reference720).credits, reference720.credits);
  assert.equal('wholesaleUsd' in toCustomerMagi2EditQuote(reference720), false);
});

test('Magic 2 edit quotes use configured currency and credit conversion', () => {
  const quote = calculateMagi2EditQuote(
    { resolution: '1080p', outputDuration: 5 },
    { usdToInr: 100, creditRealizedValueInr: 1 },
  );
  assert.equal(quote.credits, Math.ceil(5 * 0.086 * 1.05 * 100));
});

test('Magic 2 edit quotes reject UHD and unknown resolutions', () => {
  assert.throws(
    () => calculateMagi2EditQuote({ resolution: '1080p-uhd', outputDuration: 5 }),
    { code: 'UNSUPPORTED_RESOLUTION' },
  );
});
