// Checks your real Groq key with two sample messages (uses 2 requests)
import { isAbusive } from '../src/ai/moderation.js';

const samples = [
  ['What a brilliant cover drive!', false],
  ['You are a worthless idiot, get lost', true],
];
let passed = true;
for (const [text, expected] of samples) {
  try {
    const result = await isAbusive(text);
    console.log(`"${text}" -> ${result ? 'BLOCKED' : 'allowed'}`);
    passed &&= result === expected;
  } catch (error) {
    console.log(error.message);
    passed = false;
    break;
  }
}
console.log(passed ? 'PASS: moderation works' : 'FAIL: see the message above');
process.exit(passed ? 0 : 1);
