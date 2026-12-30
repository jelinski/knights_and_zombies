/**
 * Plays many matches between simulated players and prints how balanced the
 * characters are. It uses the real engine, so run it after changing any number
 * in js/engine/characters.js:
 *
 *   npm run balance            100 matches per pairing
 *   npm run balance -- 400     more matches, less noise
 *   npm run balance -- 400 plain   without potions and auras
 *
 * The simulated players think like the computer opponent, see
 * js/engine/strategy.js. They are decent, not brilliant, so treat the output as
 * a guide.
 */
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { CHARACTER_IDS } from '../js/engine/characters.js';
import { DRAW, createMatch, resolveRound } from '../js/engine/engine.js';
import { nextRandom } from '../js/engine/rng.js';
import { planRound } from '../js/engine/strategy.js';

function simulatePair({ first, second, matches, seed, extras }) {
  let rng = seed;
  const random = () => {
    const result = nextRandom(rng);
    rng = result.state;
    return result.value;
  };

  const report = { first, second, wins: 0, draws: 0, rounds: 0, use: [{}, {}] };
  for (let n = 0; n < matches; n += 1) {
    let state = createMatch({ characters: [first, second], seed: Math.floor(random() * 2 ** 31), extras });
    while (state.winner === null) {
      const chosen = planRound(state, random);
      chosen.forEach((plan, who) => plan.forEach((id) => {
        report.use[who][id] = (report.use[who][id] || 0) + 1;
      }));
      report.rounds += 1;
      state = resolveRound(state, chosen, true).state;
    }
    if (state.winner === DRAW) report.draws += 1;
    report.wins += state.winner === DRAW ? 0.5 : Number(state.winner === 0);
  }
  return report;
}

async function main() {
  const matches = Number(process.argv[2]) || 100;
  const extras = process.argv[3] !== 'plain';
  const batch = 20;
  const jobs = [];
  CHARACTER_IDS.forEach((first, i) => CHARACTER_IDS.slice(i).forEach((second) => {
    for (let done = 0; done < matches; done += batch) {
      jobs.push({ first, second, extras, matches: Math.min(batch, matches - done), seed: jobs.length * 7919 + 1 });
    }
  }));
  const total = jobs.length;
  const reports = [];
  const workers = Math.max(1, Math.min(total, 10, os.availableParallelism() - 2));
  await Promise.all(Array.from({ length: workers }, () => new Promise((resolve, reject) => {
    const worker = new Worker(fileURLToPath(import.meta.url));
    const next = () => {
      const job = jobs.pop();
      if (job) worker.postMessage(job);
      else worker.terminate().then(resolve);
    };
    worker.on('message', (report) => { reports.push(report); next(); });
    worker.on('error', reject);
    next();
  })));

  const wins = {};
  const sum = (key) => reports.reduce((all, report) => all + report[key], 0);
  for (const a of CHARACTER_IDS) {
    wins[a] = {};
    for (const b of CHARACTER_IDS) {
      const same = reports.filter((r) => r.first === a && r.second === b);
      const swapped = reports.filter((r) => r.first === b && r.second === a);
      const list = same.length ? same : swapped;
      const share = list.reduce((all, r) => all + r.wins, 0) / matches;
      wins[a][b] = same.length ? share : 1 - share;
    }
  }
  const percent = (value) => `${Math.round(value * 100)}%`.padStart(8);
  console.log(`${matches} matches per pairing ${extras ? 'with' : 'without'} potions and auras, ${(sum('rounds') / (matches * 15)).toFixed(1)} rounds on average,`
    + `${percent(sum('draws') / (matches * 15))} draws\n`);
  console.log(`win rate of ↓ vs →${CHARACTER_IDS.map((id) => id.padStart(8)).join('')}   average`);
  for (const a of CHARACTER_IDS) {
    const rivals = CHARACTER_IDS.filter((b) => b !== a);
    const average = rivals.reduce((all, b) => all + wins[a][b], 0) / rivals.length;
    console.log(a.padEnd(18) + CHARACTER_IDS.map((b) => percent(wins[a][b])).join('') + percent(average).padStart(10));
  }
  console.log('\nhow often each command is used');
  for (const id of CHARACTER_IDS) {
    const use = {};
    reports.forEach((r) => [r.first, r.second].forEach((name, who) => {
      if (name === id) Object.entries(r.use[who]).forEach(([k, v]) => { use[k] = (use[k] || 0) + v; });
    }));
    const all = Object.values(use).reduce((a, b) => a + b, 0);
    console.log(id.padEnd(8), Object.entries(use).sort((x, y) => y[1] - x[1])
      .map(([k, v]) => `${k} ${Math.round((v / all) * 100)}%`).join('  '));
  }
}

if (isMainThread) {
  await main();
} else {
  parentPort.on('message', (job) => parentPort.postMessage(simulatePair(job)));
}
