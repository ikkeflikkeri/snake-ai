import { createBoard } from './board';
import { drawBoard } from './render';
import './style.css';

const CELL_SIZE = 24;

const canvas = document.querySelector<HTMLCanvasElement>('#board');
const context = canvas?.getContext('2d');
if (!canvas || !context) {
  throw new Error('The board canvas is not available');
}

const board = createBoard(20, 20);
canvas.width = board.columns * CELL_SIZE;
canvas.height = board.rows * CELL_SIZE;
drawBoard(context, board, CELL_SIZE);
