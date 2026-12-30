/**
 * Plays many matches between simulated players and prints how balanced the
 * characters are. It uses the real engine, so run it after changing any number
 * in js/engine/characters.js:
 *
 *   npm run balance            100 matches per pairing
 *   npm run balance -- 400     more matches, less noise
 *
 * The simulated players try a handful of plans against each other every round,
 * keep improving the good ones and pick with the odds a careful player would.
 * They are decent, not brilliant, so treat the output as a guide.
 */
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { CHARACTER_IDS } from '../js/engine/characters.js';
import {
  DRAW, RULES, availableCommands, createMatch, inspectPlan, maxHp, resolveRound, suddenDeathDamage,
} from '../js/engine/engine.js';
import { nextRandom } from '../js/engine/rng.js';

const PLANS = 14;
const GENERATIONS = 3;
const SOLVER_STEPS = 60;

function simulatePair(first, second, matches, seed) {
  let rng = seed;
  const random = () => {
    const result = nextRandom(rng);
    rng = result.state;
    return result.value;
  };
  const pickFrom = (list) => list[Math.floor(random() * list.length)];

  /** Completes a list of wishes into a legal plan. */
  const makePlan = (fighter, wishes) => {
    const ids = availableCommands(fighter).map((command) => command.id);
    const plan = [];
    let used = 0;
    let wish = 0;
    while (used < RULES.slots) {
      let id = wish < wishes.length ? wishes[wish] : pickFrom(ids);
      wish += 1;
      let result = inspectPlan(fighter, [...plan, id]);
      for (let i = 0; !result.ok; i += 1) {
        id = i < 20 ? pickFrom(ids) : 'forward';
        result = inspectPlan(fighter, [...plan, id]);
      }
      plan.push(id);
      used = result.slots;
    }
    return plan;
  };

  const mutate = (fighter, plan) => {
    const ids = availableCommands(fighter).map((command) => command.id);
    const copy = [...plan];
    for (let i = random() < 0.5 ? 1 : 2; i > 0; i -= 1) copy[Math.floor(random() * copy.length)] = pickFrom(ids);
    if (random() < 0.3) {
      const [moved] = copy.splice(Math.floor(random() * copy.length), 1);
      copy.splice(Math.floor(random() * (copy.length + 1)), 0, moved);
    }
    return makePlan(fighter, copy);
  };

  const score = (state) => {
    if (state.winner === DRAW) return 0;
    if (state.winner !== null) return state.winner === 0 ? 1.5 : -1.5;
    const soon = suddenDeathDamage(state.round);
    const worth = state.fighters.map((f) => (
      (f.hp - f.poison * 0.8 - soon) / maxHp(f) + f.energy * 0.015 + (f.potion ? 0.08 : 0)
    ));
    return worth[0] - worth[1];
  };

  const solve = (matrix) => {
    const regret = [new Float64Array(PLANS), new Float64Array(PLANS)];
    const total = [new Float64Array(PLANS), new Float64Array(PLANS)];
    const odds = [new Float64Array(PLANS), new Float64Array(PLANS)];
    for (let step = 0; step < SOLVER_STEPS; step += 1) {
      for (let who = 0; who < 2; who += 1) {
        let sum = 0;
        for (let i = 0; i < PLANS; i += 1) sum += Math.max(0, regret[who][i]);
        for (let i = 0; i < PLANS; i += 1) {
          odds[who][i] = sum > 0 ? Math.max(0, regret[who][i]) / sum : 1 / PLANS;
          total[who][i] += odds[who][i];
        }
      }
      const gain = [new Float64Array(PLANS), new Float64Array(PLANS)];
      let value = 0;
      for (let i = 0; i < PLANS; i += 1) {
        for (let j = 0; j < PLANS; j += 1) {
          gain[0][i] += matrix[i][j] * odds[1][j];
          gain[1][j] -= matrix[i][j] * odds[0][i];
        }
        value += odds[0][i] * gain[0][i];
      }
      for (let i = 0; i < PLANS; i += 1) {
        regret[0][i] += gain[0][i] - value;
        regret[1][i] += gain[1][i] + value;
      }
    }
    return total;
  };

  const pickByOdds = (weights) => {
    let left = random() * SOLVER_STEPS;
    for (let i = 0; i < PLANS; i += 1) {
      left -= weights[i];
      if (left <= 0) return i;
    }
    return PLANS - 1;
  };

  const report = { first, second, wins: 0, draws: 0, rounds: 0, use: [{}, {}] };
  for (let n = 0; n < matches; n += 1) {
    let state = createMatch({ characters: [first, second], seed: Math.floor(random() * 2 ** 31) });
    while (state.winner === null) {
      const plans = state.fighters.map((f) => Array.from({ length: PLANS }, () => makePlan(f, [])));
      let odds;
      for (let generation = 0; generation < GENERATIONS; generation += 1) {
        if (generation) {
          for (let who = 0; who < 2; who += 1) {
            const order = [...odds[who].keys()].sort((a, b) => odds[who][b] - odds[who][a]);
            for (let i = PLANS >> 1; i < PLANS; i += 1) {
              plans[who][order[i]] = mutate(state.fighters[who], plans[who][order[Math.floor(random() * 5)]]);
            }
          }
        }
        odds = solve(plans[0].map((a) => plans[1].map((b) => score(resolveRound(state, [a, b], true).state))));
      }
      const chosen = [plans[0][pickByOdds(odds[0])], plans[1][pickByOdds(odds[1])]];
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
  const batch = 20;
  const jobs = [];
  CHARACTER_IDS.forEach((first, i) => CHARACTER_IDS.slice(i).forEach((second) => {
    for (let done = 0; done < matches; done += batch) {
      jobs.push({ first, second, matches: Math.min(batch, matches - done), seed: jobs.length * 7919 + 1 });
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
  console.log(`${matches} matches per pairing, ${(sum('rounds') / (matches * 15)).toFixed(1)} rounds on average,`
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
  parentPort.on('message', ({ first, second, matches, seed }) => {
    parentPort.postMessage(simulatePair(first, second, matches, seed));
  });
}
