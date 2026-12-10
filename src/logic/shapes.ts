/** Block shapes inherited from the original Tetris game. Items and dungeon rooms are built from them. */
export type Matrix = number[][];
export type ShapeName = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L' | 'DOT' | 'BAR2' | 'BAR3' | 'CORNER' | 'SQUARE3';

export const SHAPES: Record<ShapeName, Matrix> = {
  I: [[1], [1], [1], [1]],
  O: [[1, 1], [1, 1]],
  T: [[1, 1, 1], [0, 1, 0]],
  S: [[0, 1, 1], [1, 1, 0]],
  Z: [[1, 1, 0], [0, 1, 1]],
  J: [[0, 1], [0, 1], [1, 1]],
  L: [[1, 0], [1, 0], [1, 1]],
  DOT: [[1]],
  BAR2: [[1], [1]],
  BAR3: [[1], [1], [1]],
  CORNER: [[1, 1], [1, 0]],
  SQUARE3: [[1, 1, 1], [1, 1, 1], [1, 1, 1]],
};

export const TETROMINOES: ShapeName[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

/** Rotates a matrix 90 degrees clockwise without changing the input. */
export function rotate(matrix: Matrix): Matrix {
  return matrix[0].map((_, column) => matrix.map((row) => row[column]).reverse());
}

export function rotateTimes(matrix: Matrix, times: number): Matrix {
  let result = matrix.map((row) => [...row]);
  for (let i = 0; i < ((times % 4) + 4) % 4; i++) result = rotate(result);
  return result;
}

/** Lists the [x, y] cells that are filled in a matrix. */
export function cellsOf(matrix: Matrix): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  matrix.forEach((row, y) => row.forEach((value, x) => { if (value) cells.push([x, y]); }));
  return cells;
}

export function sizeOf(matrix: Matrix): { width: number; height: number } {
  return { width: matrix[0].length, height: matrix.length };
}
