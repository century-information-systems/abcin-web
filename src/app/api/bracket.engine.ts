import {
  BracketEntrant,
  BracketMatch,
  BracketSide,
  GroupStanding,
  GroupStandingRow,
} from './models/bracket.model';

/**
 * The M10b bracket engine. Pure functions over a flat match list, so the same
 * code can run in the browser fixtures today and be ported to the API later
 * without changing the shape the screens consume.
 *
 * Rules the plan pins down:
 *  - single elimination pads to the next power of two with byes, and every
 *    match's `next_match_id` points at its parent;
 *  - double elimination adds a losers bracket plus a grand final, with the
 *    losing player dropping through `loser_next_match_id`;
 *  - round robin gives every pair within a group a match, keeps
 *    `next_match_id` null, and standings come from the completed results.
 */
export interface IdSource {
  next(): number;
}

export interface GenerateOptions {
  groupSize?: number;
}

function blankMatch(
  id: number,
  side: BracketSide,
  round: number,
  slot: number,
  groupName: string | null = null,
): BracketMatch {
  return {
    id,
    side,
    round,
    slot,
    group_name: groupName,
    player_a_id: null,
    player_b_id: null,
    winner_id: null,
    score: null,
    next_match_id: null,
    loser_next_match_id: null,
    is_bye: false,
  };
}

function nextPowerOfTwo(count: number): number {
  let size = 2;

  while (size < count) {
    size *= 2;
  }

  return size;
}

/**
 * Standard seed order for a bracket of `size` slots: 1 meets the weakest seed,
 * so padding with byes lands them against the top seeds rather than clustering
 * every bye at the bottom of the draw.
 */
function seedOrder(size: number): number[] {
  let order = [1];

  while (order.length < size) {
    const round = order.length * 2;
    const next: number[] = [];

    for (const seed of order) {
      next.push(seed, round + 1 - seed);
    }

    order = next;
  }

  return order;
}

function advance(match: BracketMatch, byId: Map<number, BracketMatch>): void {
  if (match.winner_id === null || match.next_match_id === null) {
    return;
  }

  const parent = byId.get(match.next_match_id);

  if (!parent) {
    return;
  }

  if (parent.side === 'grand_final') {
    if (match.side === 'losers') {
      parent.player_b_id = match.winner_id;
    } else {
      parent.player_a_id = match.winner_id;
    }

    return;
  }

  if (parent.player_a_id === null) {
    parent.player_a_id = match.winner_id;
  } else {
    parent.player_b_id = match.winner_id;
  }
}

function dropLoser(match: BracketMatch, byId: Map<number, BracketMatch>): void {
  if (match.winner_id === null || match.loser_next_match_id === null) {
    return;
  }

  const loser = match.player_a_id === match.winner_id ? match.player_b_id : match.player_a_id;

  if (loser === null) {
    return;
  }

  const parent = byId.get(match.loser_next_match_id);

  if (!parent) {
    return;
  }

  if (parent.player_a_id === null) {
    parent.player_a_id = loser;
  } else {
    parent.player_b_id = loser;
  }
}

/**
 * Single elimination. A first-round match with one empty slot is a bye: the
 * real player advances without playing and the card says so.
 */
export function generateSingleElimination(
  entrants: BracketEntrant[],
  ids: IdSource,
  side: BracketSide = 'winners',
): BracketMatch[] {
  const size = nextPowerOfTwo(Math.max(2, entrants.length));
  const roundCount = Math.round(Math.log2(size));
  const grid: BracketMatch[][] = [];

  for (let round = 1; round <= roundCount; round += 1) {
    const count = size / 2 ** round;
    grid.push(
      Array.from({length: count}, (_, index) => blankMatch(ids.next(), side, round, index + 1)),
    );
  }

  for (let index = 0; index < grid.length - 1; index += 1) {
    for (const match of grid[index]) {
      const parent = grid[index + 1][Math.floor((match.slot - 1) / 2)];

      if (parent) {
        match.next_match_id = parent.id;
      }
    }
  }

  const order = seedOrder(size);
  const firstRound = grid[0];

  if (firstRound) {
    firstRound.forEach((match, index) => {
      const seedA = order[index * 2];
      const seedB = order[index * 2 + 1];
      match.player_a_id = seedA !== undefined && seedA <= entrants.length ? entrants[seedA - 1]?.id ?? null : null;
      match.player_b_id = seedB !== undefined && seedB <= entrants.length ? entrants[seedB - 1]?.id ?? null : null;
    });
  }

  const matches = grid.flat();
  const byId = new Map(matches.map((match) => [match.id, match]));

  for (const match of firstRound ?? []) {
    if ((match.player_a_id === null) !== (match.player_b_id === null)) {
      match.winner_id = match.player_a_id ?? match.player_b_id;
      match.is_bye = true;
      match.score = 'Bye';
      advance(match, byId);
    }
  }

  return matches;
}

/**
 * Double elimination: a winners bracket, a losers bracket that swallows each
 * loss, and a single grand final. The optional bracket-reset second final is
 * left out for now (TODO with the API: it only matters once the losers-bracket
 * winner takes the first final).
 */
export function generateDoubleElimination(
  entrants: BracketEntrant[],
  ids: IdSource,
): BracketMatch[] {
  const size = nextPowerOfTwo(Math.max(2, entrants.length));
  const winnersRounds = Math.round(Math.log2(size));

  if (winnersRounds < 2) {
    return generateSingleElimination(entrants, ids);
  }

  const winners = generateSingleElimination(entrants, ids, 'winners');
  const matches: BracketMatch[] = [...winners];

  const losersRoundCount = 2 * winnersRounds - 2;
  const losersGrid: BracketMatch[][] = [];
  let playersNext = size / 2;

  for (let round = 1; round <= losersRoundCount; round += 1) {
    let count: number;

    if (round === 1) {
      count = size / 4;
    } else if (round % 2 === 0) {
      const dropping = size / 2 ** (round / 2 + 1);
      count = (playersNext + dropping) / 2;
    } else {
      count = playersNext / 2;
    }

    playersNext = count;

    losersGrid.push(
      Array.from({length: count}, (_, index) => blankMatch(ids.next(), 'losers', round, index + 1)),
    );
  }

  const grandFinal = blankMatch(ids.next(), 'grand_final', 1, 1);

  // Losers-bracket progress: round 1 feeds the same slot in round 2 (the drop
  // round pairs it with a winners-bracket loser); after that each pair of
  // matches feeds one.
  losersGrid.forEach((round, index) => {
    const next = losersGrid[index + 1];

    for (const match of round) {
      if (next) {
        match.next_match_id = index === 0 ? next[match.slot - 1]?.id ?? null : next[Math.floor((match.slot - 1) / 2)]?.id ?? null;
      } else {
        match.next_match_id = grandFinal.id;
      }
    }
  });

  // Every winners-bracket match drops its loser into the losers bracket. The
  // first round feeds the opening losers round; later rounds feed the drop
  // round 2(w-1), which is also the last losers round for the final itself.
  for (const match of winners) {
    if (match.round === 1) {
      const target = losersGrid[0]?.[Math.floor((match.slot - 1) / 2)];

      if (target) {
        match.loser_next_match_id = target.id;
      }

      continue;
    }

    const target = losersGrid[2 * (match.round - 1) - 1]?.[match.slot - 1];

    if (target) {
      match.loser_next_match_id = target.id;
    }

    if (match.round === winnersRounds) {
      match.next_match_id = grandFinal.id;
    }
  }

  matches.push(...losersGrid.flat(), grandFinal);

  return matches;
}

/** Round robin: every pair inside a group, no parent matches. */
export function generateRoundRobin(
  entrants: BracketEntrant[],
  ids: IdSource,
  options: GenerateOptions = {},
): BracketMatch[] {
  const groupSize = Math.max(2, options.groupSize ?? 4);
  const groupCount = Math.max(1, Math.ceil(entrants.length / groupSize));
  const matches: BracketMatch[] = [];

  for (let group = 0; group < groupCount; group += 1) {
    const members = entrants.slice(group * groupSize, (group + 1) * groupSize);
    const groupName = String.fromCharCode(65 + group);
    let slot = 1;

    for (let first = 0; first < members.length; first += 1) {
      for (let second = first + 1; second < members.length; second += 1) {
        const match = blankMatch(ids.next(), 'group', 1, slot, groupName);
        match.player_a_id = members[first]?.id ?? null;
        match.player_b_id = members[second]?.id ?? null;
        matches.push(match);
        slot += 1;
      }
    }
  }

  return matches;
}

/** Wins are worth three points; standings sort on points, then wins. */
export function standingsFor(
  matches: BracketMatch[],
  entrants: BracketEntrant[],
): GroupStanding[] {
  const names = new Map(entrants.map((entrant) => [entrant.id, entrant.name]));
  const groups = new Map<string, Map<number, GroupStandingRow>>();

  for (const match of matches) {
    if (match.side !== 'group' || match.group_name === null) {
      continue;
    }

    const table = groups.get(match.group_name) ?? new Map<number, GroupStandingRow>();
    groups.set(match.group_name, table);

    for (const id of [match.player_a_id, match.player_b_id]) {
      if (id !== null && !table.has(id)) {
        table.set(id, {
          entrant_id: id,
          name: names.get(id) ?? `Entry ${id}`,
          played: 0,
          won: 0,
          lost: 0,
          points: 0,
        });
      }
    }

    if (match.winner_id === null) {
      continue;
    }

    const loserId = match.player_a_id === match.winner_id ? match.player_b_id : match.player_a_id;
    const winner = table.get(match.winner_id);

    if (winner) {
      winner.played += 1;
      winner.won += 1;
      winner.points += 3;
    }

    const loser = loserId === null ? undefined : table.get(loserId);

    if (loser) {
      loser.played += 1;
      loser.lost += 1;
    }
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([groupName, table]) => ({
      group_name: groupName,
      rows: [...table.values()].sort(
        (a, b) => b.points - a.points || b.won - a.won || a.name.localeCompare(b.name),
      ),
    }));
}

/** Records a result and moves the winner (and, for double-elim, the loser). */
export function applyResult(
  matches: BracketMatch[],
  matchId: number,
  winnerId: number,
  score: string,
): BracketMatch[] {
  const updated = matches.map((match) => ({...match}));
  const byId = new Map(updated.map((match) => [match.id, match]));
  const target = byId.get(matchId);

  if (!target || (target.player_a_id !== winnerId && target.player_b_id !== winnerId)) {
    return updated;
  }

  target.winner_id = winnerId;
  target.score = score;
  target.is_bye = false;
  advance(target, byId);
  dropLoser(target, byId);

  return updated;
}

/** The top two of every group, seeded into a knockout stage. */
export function qualifiersFrom(standings: GroupStanding[]): BracketEntrant[] {
  const qualifiers: BracketEntrant[] = [];

  for (const group of standings) {
    for (const row of group.rows.slice(0, 2)) {
      qualifiers.push({id: row.entrant_id, name: row.name});
    }
  }

  return qualifiers;
}

/**
 * Undo a recorded result — the correction path. Clearing the winner alone would
 * leave a ghost in the next round, so every downstream slot that entrant fed is
 * emptied too, and any result already recorded there is un-recorded with it.
 * Returns the ids of the matches that ended up un-played, so the caller can drop
 * their game_results rows.
 */
export function clearResult(
  matches: BracketMatch[],
  matchId: number,
): {matches: BracketMatch[]; cleared: number[]} {
  const updated = matches.map((match) => ({...match}));
  const byId = new Map(updated.map((match) => [match.id, match]));
  const cleared: number[] = [];

  unplay(byId, matchId, cleared);

  return {matches: updated, cleared};
}

function unplay(byId: Map<number, BracketMatch>, matchId: number, cleared: number[]): void {
  const match = byId.get(matchId);

  if (!match || match.winner_id === null) {
    return;
  }

  const winnerId = match.winner_id;
  const loserId = match.player_a_id === winnerId ? match.player_b_id : match.player_a_id;

  match.winner_id = null;
  match.score = null;
  cleared.push(matchId);

  if (match.next_match_id !== null) {
    const parent = byId.get(match.next_match_id);

    if (parent) {
      // Un-play the parent first: it still holds this entrant, which is what
      // tells it which side it beat on the way up.
      unplay(byId, parent.id, cleared);
      clearSlot(parent, winnerId);
    }
  }

  if (loserId !== null && match.loser_next_match_id !== null) {
    const parent = byId.get(match.loser_next_match_id);

    if (parent) {
      unplay(byId, parent.id, cleared);
      clearSlot(parent, loserId);
    }
  }
}

function clearSlot(match: BracketMatch, entrantId: number): void {
  if (match.player_a_id === entrantId) {
    match.player_a_id = null;
  } else if (match.player_b_id === entrantId) {
    match.player_b_id = null;
  }
}
