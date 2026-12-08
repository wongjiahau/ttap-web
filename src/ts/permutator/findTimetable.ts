const sortBy = require("lodash.sortby");
import { RawSlot } from "../model/rawSlot";
import { Timetable, newTimetable } from "../model/timetable";
import { ParseRawSlotToSlot } from "../parser/parseRawSlotToSlot";
import { ParseSlotToBigSlot } from "../parser/parseSlotToBigSlot";
import { ParseSlotToTinySlot } from "../parser/parseSlotToTinySlot";
import {
  FindTimetableVisualizer,
  NullFindTimetableVisualizer,
} from "./findTimetableVisualizer";
import { AppendMatrix } from "./matrix";
import { Partitionize } from "./partitionize";
import { IOptimizedSlot } from "./tinySlot";

const LIMIT = 1000000;
const NUMBER_OF_DAYS_PER_WEEK = 7;

/**
 * Depth-first search with backtracking over one slot per partition
 * (a partition is all slots of one subject type, e.g. a subject's lectures).
 *
 * Hot loop is allocation-free: the occupied day-time matrix of every depth
 * lives in one preallocated Int32Array, and each slot only stores the
 * non-zero cells of its own matrix, so checking and appending touch at most
 * a few cells instead of the whole (up to 7 x 14 weeks) matrix.
 * Arrays are only allocated when a complete timetable is found.
 */
export function FindTimetable(
  input: IOptimizedSlot[],
  disableClashChecking = false,
  visualizer?: FindTimetableVisualizer<IOptimizedSlot>
): Timetable[] {
  if (!visualizer) {
    visualizer = new NullFindTimetableVisualizer();
  }
  if (input.length === 0) {
    throw new Error("Input slots should not be an empty array");
  }
  if (input.length === 1) {
    let resultMatrix = [0, 0, 0, 0, 0, 0, 0];
    resultMatrix = AppendMatrix(resultMatrix, input[0].DayTimeMatrix);
    return [newTimetable(input[0].SlotIds, resultMatrix)];
  }
  const isVisualizing = !(visualizer instanceof NullFindTimetableVisualizer);
  const result = new Array<Timetable>();
  const partitioned = sortBy(Partitionize(input), [
    "length",
  ]) as IOptimizedSlot[][];
  visualizer.plotPartition(
    partitioned,
    partitioned.map((x) => x[0].PartitionGroup)
  );

  const depth = partitioned.length;
  const last = depth - 1;
  let width = NUMBER_OF_DAYS_PER_WEEK;
  for (let i = 0; i < input.length; i++) {
    width = Math.max(width, input[i].DayTimeMatrix.length);
  }

  // Sparse form of every slot's matrix: the indices and values of its non-zero cells
  const cellIndices: Int32Array[][] = [];
  const cellValues: Int32Array[][] = [];
  for (let d = 0; d < depth; d++) {
    cellIndices.push([]);
    cellValues.push([]);
    for (let j = 0; j < partitioned[d].length; j++) {
      const matrix = partitioned[d][j].DayTimeMatrix;
      const indices: number[] = [];
      const values: number[] = [];
      for (let k = 0; k < matrix.length; k++) {
        if ((matrix[k] | 0) !== 0) {
          indices.push(k);
          values.push(matrix[k] | 0);
        }
      }
      cellIndices[d].push(Int32Array.from(indices));
      cellValues[d].push(Int32Array.from(values));
    }
  }

  // occupied[d * width ... (d + 1) * width) is the matrix of the first d chosen slots
  const occupied = new Int32Array((depth + 1) * width);
  const chosen = new Int32Array(depth);
  const upperLimits = partitioned.map((x) => x.length - 1);
  let ptr = 0;
  while (true) {
    const choice = chosen[ptr];
    if (isVisualizing && ptr > 0) {
      const previousSlot = partitioned[ptr - 1][chosen[ptr - 1]];
      visualizer.connect(previousSlot, partitioned[ptr][choice]); // this is for animation purpose
    }
    const indices = cellIndices[ptr][choice];
    const values = cellValues[ptr][choice];
    const offset = ptr * width;
    let clashed = false;
    if (!disableClashChecking) {
      for (let k = 0; k < indices.length; k++) {
        if ((occupied[offset + indices[k]] & values[k]) !== 0) {
          clashed = true;
          break;
        }
      }
    }
    if (!clashed && ptr < last) {
      const nextOffset = offset + width;
      occupied.copyWithin(nextOffset, offset, nextOffset);
      for (let k = 0; k < indices.length; k++) {
        occupied[nextOffset + indices[k]] |= values[k];
      }
      ptr++;
      continue;
    }
    if (!clashed) {
      result.push(
        buildTimetable(
          partitioned,
          chosen,
          occupied,
          offset,
          indices,
          values,
          width
        )
      );
      if (result.length >= LIMIT) {
        // if too much timetable just return the result
        visualizer.increaseSearchedPathCount();
        return result;
      }
    }
    visualizer.increaseSearchedPathCount();
    // Backtrack to the next untried choice
    while (true) {
      if (chosen[ptr] < upperLimits[ptr]) {
        chosen[ptr]++;
        break;
      }
      chosen[ptr] = 0;
      if (ptr === 0) {
        return result;
      }
      ptr--;
    }
  }
}

function buildTimetable(
  partitioned: IOptimizedSlot[][],
  chosen: Int32Array,
  occupied: Int32Array,
  offset: number,
  lastIndices: Int32Array,
  lastValues: Int32Array,
  width: number
): Timetable {
  // Deepest slot first, same order as the previous concat-based implementation
  const slotUids: number[] = [];
  for (let d = chosen.length - 1; d >= 0; d--) {
    const ids = partitioned[d][chosen[d]].SlotIds;
    for (let k = 0; k < ids.length; k++) {
      slotUids.push(ids[k]);
    }
  }
  const dayTimeMatrix = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < width; i++) {
    dayTimeMatrix[i % NUMBER_OF_DAYS_PER_WEEK] |= occupied[offset + i];
  }
  for (let k = 0; k < lastIndices.length; k++) {
    dayTimeMatrix[lastIndices[k] % NUMBER_OF_DAYS_PER_WEEK] |= lastValues[k];
  }
  return { SlotUids: slotUids, DayTimeMatrix: dayTimeMatrix };
}

export function FindTimetableWithoutConsideringWeekNumber(
  rawSlots: RawSlot[],
  disableClashChecking = false,
  visualizer?: FindTimetableVisualizer<IOptimizedSlot>
): Timetable[] {
  return FindTimetable(
    ParseSlotToTinySlot(ParseRawSlotToSlot(rawSlots)),
    disableClashChecking,
    visualizer
  );
}

export function FindTimetableByConsideringWeekNumber(
  rawSlots: RawSlot[],
  disableClashChecking = false,
  visualizer?: FindTimetableVisualizer<IOptimizedSlot>
): Timetable[] {
  return FindTimetable(
    ParseSlotToBigSlot(ParseRawSlotToSlot(rawSlots)),
    disableClashChecking,
    visualizer
  );
}
