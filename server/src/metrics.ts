import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import type { Browser, CDPSession } from 'playwright';

/**
 * Memory sampler for the info page (modelled on live-buddy's status metrics).
 *
 * - Node: `process.memoryUsage()` (rss / heap), always available
 * - Browser: CDP `SystemInfo.getProcessInfo` PIDs summed via OS queries
 *   (CDP exposes no memory field); zero when the browser is not running
 * - System: `os.totalmem()` / `os.freemem()`
 *
 * Sampling is on-demand (each /api/metrics hit) plus a short in-memory series
 * so the page can draw a trend line without a background timer.
 */

export interface MemoryPoint {
	at: number;
	nodeRssBytes: number;
	browserBytes: number;
}

export interface MemorySnapshot {
	at: number;
	node: {
		rssBytes: number;
		heapUsedBytes: number;
		heapTotalBytes: number;
		externalBytes: number;
	};
	browser: {
		running: boolean;
		memoryBytes: number;
		processCount: number;
	};
	system: {
		totalBytes: number;
		freeBytes: number;
		usedBytes: number;
	};
	series: MemoryPoint[];
}

const SERIES_LENGTH = 120;
const series: MemoryPoint[] = [];

function pushSample(point: MemoryPoint): void {
	series.push(point);
	if (series.length > SERIES_LENGTH) series.splice(0, series.length - SERIES_LENGTH);
}

/** Sum physical memory of a PID set (bytes). Per-platform; 0 on failure. */
async function readProcessesMemory(pids: number[]): Promise<{ bytes: number; count: number }> {
	if (pids.length === 0) return { bytes: 0, count: 0 };
	if (process.platform === 'win32') return readWindowsMemory(pids);
	if (process.platform === 'darwin') return readDarwinMemory(pids);
	return readLinuxMemory(pids);
}

function readWindowsMemory(pids: number[]): Promise<{ bytes: number; count: number }> {
	return new Promise((resolve) => {
		// tasklist is a console-subsystem binary: windowsHide avoids a flash.
		execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 5000 }, (error, stdout) => {
			if (error) {
				resolve({ bytes: 0, count: 0 });
				return;
			}
			const wanted = new Set(pids);
			let bytes = 0;
			let count = 0;
			for (const line of stdout.split('\n')) {
				const matched = /^"([^"]*)","(\d+)","([^"]*)","([^"]*)","([^"]*)"/.exec(line.trim());
				if (!matched || !wanted.has(Number(matched[2]))) continue;
				const kb = Number.parseInt(matched[5].replace(/[^\d]/g, ''), 10);
				if (Number.isFinite(kb)) {
					bytes += kb * 1024;
					count++;
				}
			}
			resolve({ bytes, count });
		});
	});
}

function readDarwinMemory(pids: number[]): Promise<{ bytes: number; count: number }> {
	return new Promise((resolve) => {
		execFile('ps', ['-axo', 'rss=,pid='], { windowsHide: true, timeout: 5000 }, (error, stdout) => {
			if (error) {
				resolve({ bytes: 0, count: 0 });
				return;
			}
			const wanted = new Set(pids);
			let bytes = 0;
			let count = 0;
			for (const line of stdout.split('\n')) {
				const parts = line.trim().split(/\s+/);
				const rssKb = Number(parts[0]);
				const pid = Number(parts[1]);
				if (wanted.has(pid) && Number.isFinite(rssKb)) {
					bytes += rssKb * 1024;
					count++;
				}
			}
			resolve({ bytes, count });
		});
	});
}

function readLinuxMemory(pids: number[]): { bytes: number; count: number } {
	let bytes = 0;
	let count = 0;
	for (const pid of pids) {
		try {
			// /proc/<pid>/statm column 2 = resident pages
			const statm = readFileSync(`/proc/${pid}/statm`, 'utf8').split(' ');
			const pages = Number(statm[1] ?? 0);
			if (Number.isFinite(pages)) {
				bytes += pages * 4096;
				count++;
			}
		} catch {
			// process may have exited
		}
	}
	return { bytes, count };
}

async function sampleBrowser(browser: Browser | null): Promise<{ running: boolean; memoryBytes: number; processCount: number }> {
	if (!browser || !browser.isConnected()) return { running: false, memoryBytes: 0, processCount: 0 };
	let cdp: CDPSession | null = null;
	try {
		cdp = await browser.newBrowserCDPSession();
		const { processInfo } = (await cdp.send('SystemInfo.getProcessInfo')) as {
			processInfo: { id: number }[];
		};
		const pids = processInfo.map((p) => p.id);
		const { bytes, count } = await readProcessesMemory(pids);
		return { running: true, memoryBytes: bytes, processCount: count };
	} catch {
		return { running: true, memoryBytes: 0, processCount: 0 };
	} finally {
		await cdp?.detach().catch(() => { });
	}
}

/** Collect one snapshot; also appends to the rolling series. */
export async function sampleMemory(getBrowser: () => Browser | null): Promise<MemorySnapshot> {
	const mem = process.memoryUsage();
	const browser = await sampleBrowser(getBrowser());
	const total = os.totalmem();
	const free = os.freemem();
	const at = Date.now();
	pushSample({ at, nodeRssBytes: mem.rss, browserBytes: browser.memoryBytes });
	return {
		at,
		node: {
			rssBytes: mem.rss,
			heapUsedBytes: mem.heapUsed,
			heapTotalBytes: mem.heapTotal,
			externalBytes: mem.external,
		},
		browser,
		system: {
			totalBytes: total,
			freeBytes: free,
			usedBytes: total - free,
		},
		series: [...series],
	};
}
