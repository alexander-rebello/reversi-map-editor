import { useEffect, useRef, useState } from "react";
import { DIRECTION_LABELS, MAX_MAP_SIZE, MAX_PLAYERS, clamp, createGrid, parseMapDocument, resizeGrid, serializeMapDocument, type Direction, type MapDocument, type Transition, type TileToken } from "./mapFormat";
import "./styles.css";

const starterDocument: MapDocument = {
	settings: {
		players: 8,
		overrideStones: 0,
		bombRadius: 0,
		defaultBombs: 0,
		rows: 12,
		cols: 12,
	},
	grid: createGrid(12, 12),
	transitions: [],
	extraLines: [],
};

const specialTiles: Array<{ token: TileToken; label: string; hint: string }> = [
	{ token: "0", label: "0", hint: "Empty tile" },
	{ token: "-", label: "Hole", hint: "Blocked tile" },
	{ token: "b", label: "B", hint: "Bonus tile" },
	{ token: "c", label: "C", hint: "Choice tile" },
	{ token: "i", label: "I", hint: "Inversion tile" },
	{ token: "x", label: "X", hint: "Expansion tile" },
];

const DIRECTIONS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

type DraftTransition = {
	x1: string;
	y1: string;
	d1: Direction;
	x2: string;
	y2: string;
	d2: Direction;
};

type RectDrag = {
	start: { row: number; col: number };
	end: { row: number; col: number };
};

function buildFilename(): string {
	return "reversi-plus-plus.map";
}

function App() {
	const [document, setDocument] = useState<MapDocument>(starterDocument);
	const [selectedTile, setSelectedTile] = useState<TileToken>("0");
	const [isPainting, setIsPainting] = useState(false);
	const [tool, setTool] = useState<"paint" | "fill-rect">("paint");
	const [rectDrag, setRectDrag] = useState<RectDrag | null>(null);
	const [draftTransition, setDraftTransition] = useState<DraftTransition | null>(null);
	const [editingIndex, setEditingIndex] = useState<number | null>(null);
	const [editDraft, setEditDraft] = useState<DraftTransition | null>(null);
	const fileInputRef = useRef<HTMLInputElement | null>(null);

	// Refs so the window pointerup listener can read current values without stale closures
	const toolRef = useRef(tool);
	toolRef.current = tool;
	const rectDragRef = useRef(rectDrag);
	rectDragRef.current = rectDrag;
	const selectedTileRef = useRef(selectedTile);
	selectedTileRef.current = selectedTile;

	useEffect(() => {
		const commitFill = () => {
			if (toolRef.current === "fill-rect" && rectDragRef.current) {
				const { start, end } = rectDragRef.current;
				const minRow = Math.min(start.row, end.row);
				const maxRow = Math.max(start.row, end.row);
				const minCol = Math.min(start.col, end.col);
				const maxCol = Math.max(start.col, end.col);
				const tile = selectedTileRef.current;
				setDocument((curr) => {
					const nextGrid = curr.grid.map((r) => [...r]);
					for (let r = minRow; r <= maxRow; r++) {
						for (let c = minCol; c <= maxCol; c++) {
							nextGrid[r][c] = tile;
						}
					}
					return { ...curr, grid: nextGrid };
				});
				setRectDrag(null);
			}
			setIsPainting(false);
		};

		const cancelDrag = () => {
			setRectDrag(null);
			setIsPainting(false);
		};

		window.addEventListener("pointerup", commitFill);
		window.addEventListener("pointercancel", cancelDrag);
		window.addEventListener("blur", cancelDrag);

		return () => {
			window.removeEventListener("pointerup", commitFill);
			window.removeEventListener("pointercancel", cancelDrag);
			window.removeEventListener("blur", cancelDrag);
		};
	}, []); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect(() => {
		if (typeof selectedTile === "string" && selectedTile !== "0" && Number.isInteger(Number(selectedTile))) {
			const numericTile = Number(selectedTile);
			if (numericTile > document.settings.players) {
				setSelectedTile("0");
			}
		}
	}, [document.settings.players, selectedTile]);

	const updateSettings = (patch: Partial<MapDocument["settings"]>) => {
		setDocument((current) => {
			const nextSettings = { ...current.settings, ...patch };
			nextSettings.players = clamp(nextSettings.players, 1, MAX_PLAYERS);
			nextSettings.rows = clamp(nextSettings.rows, 1, MAX_MAP_SIZE);
			nextSettings.cols = clamp(nextSettings.cols, 1, MAX_MAP_SIZE);
			nextSettings.overrideStones = Math.max(0, nextSettings.overrideStones);
			nextSettings.bombRadius = Math.max(0, nextSettings.bombRadius);
			nextSettings.defaultBombs = Math.max(0, nextSettings.defaultBombs);
			return { ...current, settings: nextSettings, grid: resizeGrid(current.grid, nextSettings.rows, nextSettings.cols) };
		});
	};

	const paintCell = (rowIndex: number, colIndex: number, tile: TileToken) => {
		setDocument((current) => {
			const nextGrid = current.grid.map((row) => [...row]);
			nextGrid[rowIndex][colIndex] = tile;
			return { ...current, grid: nextGrid };
		});
	};

	const handleMapPointerDown = (rowIndex: number, colIndex: number) => {
		if (tool === "paint") {
			paintCell(rowIndex, colIndex, selectedTile);
		} else {
			setRectDrag({ start: { row: rowIndex, col: colIndex }, end: { row: rowIndex, col: colIndex } });
		}
		setIsPainting(true);
	};

	const handleMapPointerEnter = (rowIndex: number, colIndex: number) => {
		if (!isPainting) return;
		if (tool === "paint") {
			paintCell(rowIndex, colIndex, selectedTile);
		} else {
			setRectDrag((curr) => curr ? { ...curr, end: { row: rowIndex, col: colIndex } } : null);
		}
	};

	const isInRect = (row: number, col: number): boolean => {
		if (!rectDrag) return false;
		const minRow = Math.min(rectDrag.start.row, rectDrag.end.row);
		const maxRow = Math.max(rectDrag.start.row, rectDrag.end.row);
		const minCol = Math.min(rectDrag.start.col, rectDrag.end.col);
		const maxCol = Math.max(rectDrag.start.col, rectDrag.end.col);
		return row >= minRow && row <= maxRow && col >= minCol && col <= maxCol;
	};

	const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		if (!file) return;
		const text = await file.text();
		setDocument(parseMapDocument(text));
		setSelectedTile("0");
		event.target.value = "";
	};

	const handleDownload = () => {
		const blob = new Blob([serializeMapDocument(document)], { type: "text/plain;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const link = window.document.createElement("a");
		link.href = url;
		link.download = buildFilename();
		link.click();
		URL.revokeObjectURL(url);
	};

	const handleClear = () => {
		setDocument((current) => ({ ...current, grid: createGrid(current.settings.rows, current.settings.cols) }));
		setSelectedTile("0");
	};

	const addTransition = () => {
		if (!draftTransition) return;
		const t: Transition = {
			x1: Math.max(0, Number(draftTransition.x1) || 0),
			y1: Math.max(0, Number(draftTransition.y1) || 0),
			d1: draftTransition.d1,
			x2: Math.max(0, Number(draftTransition.x2) || 0),
			y2: Math.max(0, Number(draftTransition.y2) || 0),
			d2: draftTransition.d2,
		};
		setDocument((curr) => ({ ...curr, transitions: [...curr.transitions, t] }));
		setDraftTransition(null);
	};

	const removeTransition = (index: number) => {
		setDocument((curr) => ({ ...curr, transitions: curr.transitions.filter((_, i) => i !== index) }));
		if (editingIndex === index) { setEditingIndex(null); setEditDraft(null); }
	};

	const startEditing = (index: number, t: Transition) => {
		setDraftTransition(null);
		setEditingIndex(index);
		setEditDraft({ x1: String(t.x1), y1: String(t.y1), d1: t.d1, x2: String(t.x2), y2: String(t.y2), d2: t.d2 });
	};

	const saveEditedTransition = () => {
		if (editingIndex === null || !editDraft) return;
		const t: Transition = {
			x1: Math.max(0, Number(editDraft.x1) || 0),
			y1: Math.max(0, Number(editDraft.y1) || 0),
			d1: editDraft.d1,
			x2: Math.max(0, Number(editDraft.x2) || 0),
			y2: Math.max(0, Number(editDraft.y2) || 0),
			d2: editDraft.d2,
		};
		setDocument((curr) => {
			const transitions = [...curr.transitions];
			transitions[editingIndex] = t;
			return { ...curr, transitions };
		});
		setEditingIndex(null);
		setEditDraft(null);
	};

	return (
		<main className='app-shell'>
			<section className='hero-panel'>
				<p className='eyebrow'>Reversi++ map editor</p>
				<h1>Create and export a playable map file in the browser.</h1>
			</section>

			<section className='settings-tile'>
				<div className='settings-fields'>
					<div className='setting-group'>
						<label htmlFor='players'>Players</label>
						<input id='players' type='number' min={1} max={MAX_PLAYERS} value={document.settings.players} onChange={(e) => updateSettings({ players: Number(e.target.value) || 1 })} />
					</div>
					<div className='setting-group'>
						<label htmlFor='overrideStones'>Override stones</label>
						<input id='overrideStones' type='number' min={0} value={document.settings.overrideStones} onChange={(e) => updateSettings({ overrideStones: Number(e.target.value) || 0 })} />
					</div>
					<div className='setting-group'>
						<label htmlFor='bombRadius'>Bomb radius</label>
						<input id='bombRadius' type='number' min={0} value={document.settings.bombRadius} onChange={(e) => updateSettings({ bombRadius: Number(e.target.value) || 0 })} />
					</div>
					<div className='setting-group'>
						<label htmlFor='defaultBombs'>Default bombs</label>
						<input id='defaultBombs' type='number' min={0} value={document.settings.defaultBombs} onChange={(e) => updateSettings({ defaultBombs: Number(e.target.value) || 0 })} />
					</div>
					<div className='setting-group'>
						<label htmlFor='rows'>Rows</label>
						<input id='rows' type='number' min={1} max={MAX_MAP_SIZE} value={document.settings.rows} onChange={(e) => updateSettings({ rows: Number(e.target.value) || 1 })} />
					</div>
					<div className='setting-group'>
						<label htmlFor='cols'>Columns</label>
						<input id='cols' type='number' min={1} max={MAX_MAP_SIZE} value={document.settings.cols} onChange={(e) => updateSettings({ cols: Number(e.target.value) || 1 })} />
					</div>
				</div>

				<div className='settings-actions'>
					<button type='button' className='primary-button' onClick={handleDownload}>Download map</button>
					<button type='button' className='secondary-button' onClick={handleClear}>Clear grid</button>
					<button type='button' className='secondary-button' onClick={() => fileInputRef.current?.click()}>Load .map</button>
					<input ref={fileInputRef} type='file' accept='.map,.txt,text/plain' className='file-input' onChange={handleImport} />
				</div>
			</section>

			<section className='workspace-grid'>
				<section className='editor-panel'>
					<div className='panel-header'>
						<h2>Brush palette</h2>
						<div className='tool-switcher'>
							<button type='button' className={`tool-btn ${tool === "paint" ? "active" : ""}`} onClick={() => { setTool("paint"); setRectDrag(null); }}>
								Paint
							</button>
							<button type='button' className={`tool-btn ${tool === "fill-rect" ? "active" : ""}`} onClick={() => { setTool("fill-rect"); setRectDrag(null); }}>
								Fill rect
							</button>
						</div>
						<div className='map-stats'>
							<span>{document.settings.cols} × {document.settings.rows}</span>
							<span>Brush: {selectedTile === "0" ? "empty" : selectedTile === "-" ? "hole" : selectedTile}</span>
						</div>
					</div>

					<div className='palette-grid'>
						{specialTiles.map((entry) => (
							<button key={String(entry.token)} type='button' className={`palette-chip ${selectedTile === entry.token ? "active" : ""}`} onClick={() => setSelectedTile(entry.token)}>
								<span>{entry.label}</span>
								<small>{entry.hint}</small>
							</button>
						))}
						{Array.from({ length: document.settings.players }, (_, i) => String(i + 1)).map((token) => (
							<button key={token} type='button' className={`palette-chip player-chip player-${token} ${selectedTile === token ? "active" : ""}`} onClick={() => setSelectedTile(token as TileToken)}>
								<span>{token}</span>
								<small>Player {token}</small>
							</button>
						))}
					</div>

					<div className='map-shell'>
						<div className='map-scroll'>
							<div className='map-outer'>
								{/* top-left corner */}
								<div />
								{/* top col labels */}
								<div className='coord-row'>
									{Array.from({ length: document.settings.cols }, (_, i) => (
										<span key={i} className='coord-label'>{i}</span>
									))}
								</div>
								{/* top-right corner */}
								<div />

								{/* left row labels */}
								<div className='coord-col'>
									{Array.from({ length: document.settings.rows }, (_, i) => (
										<span key={i} className='coord-label'>{i}</span>
									))}
								</div>
								{/* map grid */}
								<div
									className={`map-grid${tool === "fill-rect" ? " tool-fill-rect" : ""}`}
									style={{ gridTemplateColumns: `repeat(${document.settings.cols}, 1fr)` }}
								>
									{document.grid.map((row, rowIndex) =>
										row.map((cell, colIndex) => {
											const inRect = tool === "fill-rect" && isPainting && isInRect(rowIndex, colIndex);
											return (
												<button
													key={`${rowIndex}-${colIndex}`}
													type='button'
													className={`cell cell-${cell}${selectedTile === cell && tool === "paint" ? " selected" : ""}${inRect ? " in-rect" : ""}`}
													onPointerDown={() => handleMapPointerDown(rowIndex, colIndex)}
													onPointerEnter={() => handleMapPointerEnter(rowIndex, colIndex)}
													aria-label={`Row ${rowIndex + 1}, column ${colIndex + 1}, ${cell}`}
												>
													{cell === "0" ? "" : cell}
												</button>
											);
										}),
									)}
								</div>
								{/* right row labels */}
								<div className='coord-col'>
									{Array.from({ length: document.settings.rows }, (_, i) => (
										<span key={i} className='coord-label'>{i}</span>
									))}
								</div>

								{/* bottom-left corner */}
								<div />
								{/* bottom col labels */}
								<div className='coord-row'>
									{Array.from({ length: document.settings.cols }, (_, i) => (
										<span key={i} className='coord-label'>{i}</span>
									))}
								</div>
								{/* bottom-right corner */}
								<div />
							</div>
						</div>
					</div>

					<div className='transitions-section'>
						<div className='transitions-header'>
							<h2>Transitions</h2>
							{!draftTransition && editingIndex === null && (
								<button type='button' className='add-transition-btn' onClick={() => setDraftTransition({ x1: "0", y1: "0", d1: 0, x2: "0", y2: "0", d2: 4 })}>
									+ Add
								</button>
							)}
						</div>

						{document.transitions.length === 0 && !draftTransition && (
							<p className='transitions-empty'>No transitions yet.</p>
						)}

						{document.transitions.length > 0 && (
							<div className='transition-list'>
								{document.transitions.map((t, i) =>
									editingIndex === i && editDraft ? (
										<div key={i} className='transition-add-form'>
											<div className='taf-side'>
												<input type='number' min={0} value={editDraft.x1} onChange={(e) => setEditDraft((d) => d && { ...d, x1: e.target.value })} placeholder='x' />
												<input type='number' min={0} value={editDraft.y1} onChange={(e) => setEditDraft((d) => d && { ...d, y1: e.target.value })} placeholder='y' />
												<select value={editDraft.d1} onChange={(e) => setEditDraft((d) => d && { ...d, d1: Number(e.target.value) as Direction })}>
													{DIRECTIONS.map((d) => <option key={d} value={d}>{DIRECTION_LABELS[d]}</option>)}
												</select>
											</div>
											<span className='t-arrow'>{'<->'}</span>
											<div className='taf-side'>
												<input type='number' min={0} value={editDraft.x2} onChange={(e) => setEditDraft((d) => d && { ...d, x2: e.target.value })} placeholder='x' />
												<input type='number' min={0} value={editDraft.y2} onChange={(e) => setEditDraft((d) => d && { ...d, y2: e.target.value })} placeholder='y' />
												<select value={editDraft.d2} onChange={(e) => setEditDraft((d) => d && { ...d, d2: Number(e.target.value) as Direction })}>
													{DIRECTIONS.map((d) => <option key={d} value={d}>{DIRECTION_LABELS[d]}</option>)}
												</select>
											</div>
											<div className='taf-actions'>
												<button type='button' className='primary-button' onClick={saveEditedTransition}>Save</button>
												<button type='button' className='secondary-button' onClick={() => { setEditingIndex(null); setEditDraft(null); }}>Cancel</button>
											</div>
										</div>
									) : (
										<div key={i} className='transition-row'>
											<span className='t-coord'>{t.x1}</span>
											<span className='t-coord'>{t.y1}</span>
											<span className='t-dir'>{DIRECTION_LABELS[t.d1]}</span>
											<span className='t-arrow'>{'<->'}</span>
											<span className='t-coord'>{t.x2}</span>
											<span className='t-coord'>{t.y2}</span>
											<span className='t-dir'>{DIRECTION_LABELS[t.d2]}</span>
											<button type='button' className='t-edit' onClick={() => startEditing(i, t)} aria-label='Edit transition'>✎</button>
											<button type='button' className='t-remove' onClick={() => removeTransition(i)} aria-label='Remove transition'>×</button>
										</div>
									)
								)}
							</div>
						)}

						{draftTransition && (
							<div className='transition-add-form'>
								<div className='taf-side'>
									<input type='number' min={0} value={draftTransition.x1} onChange={(e) => setDraftTransition((d) => d && { ...d, x1: e.target.value })} placeholder='x' />
									<input type='number' min={0} value={draftTransition.y1} onChange={(e) => setDraftTransition((d) => d && { ...d, y1: e.target.value })} placeholder='y' />
									<select value={draftTransition.d1} onChange={(e) => setDraftTransition((d) => d && { ...d, d1: Number(e.target.value) as Direction })}>
										{DIRECTIONS.map((d) => <option key={d} value={d}>{DIRECTION_LABELS[d]}</option>)}
									</select>
								</div>
								<span className='t-arrow'>{'<->'}</span>
								<div className='taf-side'>
									<input type='number' min={0} value={draftTransition.x2} onChange={(e) => setDraftTransition((d) => d && { ...d, x2: e.target.value })} placeholder='x' />
									<input type='number' min={0} value={draftTransition.y2} onChange={(e) => setDraftTransition((d) => d && { ...d, y2: e.target.value })} placeholder='y' />
									<select value={draftTransition.d2} onChange={(e) => setDraftTransition((d) => d && { ...d, d2: Number(e.target.value) as Direction })}>
										{DIRECTIONS.map((d) => <option key={d} value={d}>{DIRECTION_LABELS[d]}</option>)}
									</select>
								</div>
								<div className='taf-actions'>
									<button type='button' className='primary-button' onClick={addTransition}>Add</button>
									<button type='button' className='secondary-button' onClick={() => setDraftTransition(null)}>Cancel</button>
								</div>
							</div>
						)}
					</div>
				</section>
			</section>
		</main>
	);
}

export default App;
