export const MAX_MAP_SIZE = 50;
export const MAX_PLAYERS = 8;

export type Direction = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const DIRECTION_LABELS: Record<Direction, string> = {
	0: "N",
	1: "NE",
	2: "E",
	3: "SE",
	4: "S",
	5: "SW",
	6: "W",
	7: "NW",
};

export type Transition = {
	x1: number;
	y1: number;
	d1: Direction;
	x2: number;
	y2: number;
	d2: Direction;
};

export type TileToken = "-" | "0" | "b" | "c" | "i" | "x" | `${number}`;

export type MapSettings = {
	players: number;
	overrideStones: number;
	bombRadius: number;
	defaultBombs: number;
	rows: number;
	cols: number;
};

export type MapDocument = {
	settings: MapSettings;
	grid: string[][];
	transitions: Transition[];
	extraLines: string[];
};

const allowedSpecialTokens = new Set(["-", "0", "b", "c", "i", "x"]);

export function clamp(value: number, minimum: number, maximum: number): number {
	return Math.min(maximum, Math.max(minimum, value));
}

export function createGrid(rows: number, cols: number, fill = "0"): string[][] {
	return Array.from({ length: rows }, () => Array.from({ length: cols }, () => fill));
}

export function resizeGrid(grid: string[][], rows: number, cols: number): string[][] {
	const nextGrid = createGrid(rows, cols);

	for (let row = 0; row < Math.min(rows, grid.length); row += 1) {
		for (let col = 0; col < Math.min(cols, grid[row].length); col += 1) {
			nextGrid[row][col] = grid[row][col];
		}
	}

	return nextGrid;
}

export function normalizeTileToken(token: string, players: number): string {
	if (allowedSpecialTokens.has(token)) {
		return token;
	}

	const numericValue = Number.parseInt(token, 10);
	if (Number.isInteger(numericValue) && numericValue >= 1 && numericValue <= players) {
		return String(numericValue);
	}

	return "0";
}

function parseInteger(value: string | undefined, fallback: number): number {
	if (!value) {
		return fallback;
	}

	const parsedValue = Number.parseInt(value, 10);
	return Number.isNaN(parsedValue) ? fallback : parsedValue;
}

function parseTransitionLine(line: string): Transition | null {
	const match = line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+<->\s+(\d+)\s+(\d+)\s+(\d+)$/);
	if (!match) return null;
	const [x1, y1, d1, x2, y2, d2] = match.slice(1).map(Number);
	if (d1 > 7 || d2 > 7) return null;
	return { x1, y1, d1: d1 as Direction, x2, y2, d2: d2 as Direction };
}

export function parseMapDocument(text: string): MapDocument {
	const normalizedText = text.replace(/\r/g, "");
	const lines = normalizedText.split("\n");

	const players = clamp(parseInteger(lines[0], 2), 1, MAX_PLAYERS);
	const overrideStones = Math.max(0, parseInteger(lines[1], 0));

	const bombParts = (lines[2] ?? "0 0").trim().split(/\s+/);
	const bombRadius = Math.max(0, parseInteger(bombParts[0], 0));
	const defaultBombs = Math.max(0, parseInteger(bombParts[1], 0));

	const dimensionParts = (lines[3] ?? "8 8").trim().split(/\s+/);
	const rows = clamp(parseInteger(dimensionParts[0], 8), 1, MAX_MAP_SIZE);
	const cols = clamp(parseInteger(dimensionParts[1], 8), 1, MAX_MAP_SIZE);

	const gridLines = lines.slice(4, 4 + rows);
	const grid = createGrid(rows, cols);

	for (let row = 0; row < rows; row += 1) {
		const tokens = (gridLines[row] ?? "")
			.trim()
			.split(/\s+/)
			.filter(Boolean)
			.map((token) => normalizeTileToken(token, players));

		for (let col = 0; col < cols; col += 1) {
			grid[row][col] = tokens[col] ?? "0";
		}
	}

	const remainingLines = lines.slice(4 + rows).filter((line) => line.trim().length > 0);
	const transitions: Transition[] = [];
	const extraLines: string[] = [];

	for (const line of remainingLines) {
		const t = parseTransitionLine(line);
		if (t) {
			transitions.push(t);
		} else {
			extraLines.push(line);
		}
	}

	return {
		settings: { players, overrideStones, bombRadius, defaultBombs, rows, cols },
		grid,
		transitions,
		extraLines,
	};
}

export function serializeMapDocument(document: MapDocument): string {
	const { settings, grid, transitions, extraLines } = document;
	const lines = [
		String(clamp(settings.players, 1, MAX_PLAYERS)),
		String(Math.max(0, settings.overrideStones)),
		`${Math.max(0, settings.bombRadius)} ${Math.max(0, settings.defaultBombs)}`,
		`${clamp(settings.rows, 1, MAX_MAP_SIZE)} ${clamp(settings.cols, 1, MAX_MAP_SIZE)}`,
		...grid.map((row) => row.map((cell) => normalizeTileToken(cell, settings.players)).join(" ")),
		...transitions.map((t) => `${t.x1} ${t.y1} ${t.d1} <-> ${t.x2} ${t.y2} ${t.d2}`),
		...extraLines,
	];

	return `${lines.join("\n")}\n`;
}
