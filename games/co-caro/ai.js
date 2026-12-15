// Web Worker: máy suy nghĩ ở luồng riêng để giao diện không bị đứng.
import { bestMove } from './logic.js';
self.onmessage = (e) => {
  const { board, me, level, id } = e.data;
  self.postMessage({ id, move: bestMove(board, me, level) });
};
