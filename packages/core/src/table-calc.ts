export interface TableCalculation {
  fullTables: number;
  remainder: number;
  totalTablesCeil: number;
  displayText: string;
}

/**
 * Calculates full tables and remainder seats for a given headcount.
 * Example: headcount=12, seatsPerTable=10 ->
 *   { fullTables: 1, remainder: 2, totalTablesCeil: 2, displayText: "1 โต๊ะ + เศษ 2" }
 */
export function calculateTables(
  headcount: number,
  seatsPerTable = 10
): TableCalculation {
  const safeSeats = Number.isInteger(seatsPerTable) && seatsPerTable > 0 ? seatsPerTable : 10;
  const safeHeadcount = Number.isFinite(headcount) && headcount > 0 ? Math.floor(headcount) : 0;

  if (safeHeadcount === 0) {
    return {
      fullTables: 0,
      remainder: 0,
      totalTablesCeil: 0,
      displayText: "ยังไม่มีผู้แจ้ง",
    };
  }

  const fullTables = Math.floor(safeHeadcount / safeSeats);
  const remainder = safeHeadcount % safeSeats;
  const totalTablesCeil = Math.ceil(safeHeadcount / safeSeats);

  let displayText: string;
  if (fullTables > 0 && remainder > 0) {
    displayText = `${fullTables} โต๊ะ + เศษ ${remainder}`;
  } else if (fullTables > 0) {
    displayText = `${fullTables} โต๊ะ`;
  } else {
    displayText = `เศษ ${remainder} คน`;
  }

  return {
    fullTables,
    remainder,
    totalTablesCeil,
    displayText,
  };
}

export interface EventTableSummary {
  totalHeadcount: number;
  respondedGroups: number;
  totalGroups: number;
  /** Minimum tables if all remainder seats across groups are merged together */
  combinedTablesCeil: number;
  /** Sum of full tables dedicated to individual groups */
  dedicatedFullTables: number;
  /** Sum of remainder seats across groups */
  totalRemainderSeats: number;
  /** Maximum tables if every group with headcount > 0 gets its own rounded-up tables */
  perGroupTablesCeil: number;
  /** Suggested tables: dedicated full tables + ceil(total remainder seats / seatsPerTable) */
  estimatedTables: number;
}

export function calculateEventTableSummary(
  headcounts: number[],
  seatsPerTable = 10
): EventTableSummary {
  const safeSeats = Number.isInteger(seatsPerTable) && seatsPerTable > 0 ? seatsPerTable : 10;

  let totalHeadcount = 0;
  let respondedGroups = 0;
  let dedicatedFullTables = 0;
  let totalRemainderSeats = 0;
  let perGroupTablesCeil = 0;

  for (const rawCount of headcounts) {
    const count = Number.isFinite(rawCount) && rawCount > 0 ? Math.floor(rawCount) : 0;
    if (count > 0) {
      respondedGroups += 1;
      totalHeadcount += count;
      const calc = calculateTables(count, safeSeats);
      dedicatedFullTables += calc.fullTables;
      totalRemainderSeats += calc.remainder;
      perGroupTablesCeil += calc.totalTablesCeil;
    }
  }

  const combinedTablesCeil = totalHeadcount > 0 ? Math.ceil(totalHeadcount / safeSeats) : 0;
  const estimatedTables =
    dedicatedFullTables + (totalRemainderSeats > 0 ? Math.ceil(totalRemainderSeats / safeSeats) : 0);

  return {
    totalHeadcount,
    respondedGroups,
    totalGroups: headcounts.length,
    combinedTablesCeil,
    dedicatedFullTables,
    totalRemainderSeats,
    perGroupTablesCeil,
    estimatedTables,
  };
}
