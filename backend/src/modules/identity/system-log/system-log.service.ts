import * as fs from 'node:fs';
import * as path from 'node:path';
import * as readline from 'node:readline';
import { Injectable } from '@nestjs/common';
import {
  APP_LOG_FILE_PATTERN,
  LOG_DIR,
  winstonLogger,
} from 'src/common/logger/winston.logger';
import type {
  LogSystemEventInput,
  SystemLogEntry,
  SystemLogLevel,
  SystemLogQuery,
} from './types/system-log.types';

// How many of the most recent lines the list ever parses. Reads start at
// the end of the newest file and stop here, so a page load costs the same
// whatever the size of the history on disk.
const MAX_LINES_READ = 5000;

const TAIL_CHUNK_BYTES = 64 * 1024;

/** Marks a line written by log() below, as opposed to one of the app's own
 * messages — the 24h "requests" counter counts only these. */
const REQUEST_KIND = 'request';

interface ParsedLine {
  entry: SystemLogEntry;
  isRequest: boolean;
}

@Injectable()
export class SystemLogService {
  /**
   * Called once per HTTP request by SystemLogInterceptor. Goes through the
   * app's Winston logger, into the same rotated file as every other log
   * line, rather than a second file of its own. Winston never throws on a
   * failed write, so a logging problem cannot take down the request it is
   * logging.
   */
  log(input: LogSystemEventInput): void {
    const { level, message, ...fields } = input;
    winstonLogger.log({ level, message, kind: REQUEST_KIND, ...fields });
  }

  /** The rotated log files, newest first. */
  private async listLogFiles(): Promise<{ file: string; mtimeMs: number }[]> {
    let names: string[];
    try {
      names = await fs.promises.readdir(LOG_DIR);
    } catch {
      return []; // No log directory yet — nothing has been written.
    }

    const files = await Promise.all(
      names
        .filter((name) => APP_LOG_FILE_PATTERN.test(name))
        .map(async (name) => {
          const file = path.join(LOG_DIR, name);
          const { mtimeMs } = await fs.promises.stat(file);
          return { file, mtimeMs };
        }),
    );

    return files.sort((a, b) => b.mtimeMs - a.mtimeMs);
  }

  /**
   * The last `maxLines` lines of a file, read backwards from its end in
   * chunks. Chunks are joined as bytes and decoded once, so a character
   * split across two chunks is never mangled.
   */
  private async readLastLines(file: string, maxLines: number): Promise<string[]> {
    const handle = await fs.promises.open(file, 'r');
    try {
      const { size } = await handle.stat();
      const chunks: Buffer[] = [];
      let position = size;
      let newlines = 0;

      while (position > 0 && newlines <= maxLines) {
        const length = Math.min(TAIL_CHUNK_BYTES, position);
        position -= length;
        const buffer = Buffer.alloc(length);
        await handle.read(buffer, 0, length, position);
        chunks.unshift(buffer);
        for (const byte of buffer) if (byte === 0x0a) newlines += 1;
      }

      let lines = Buffer.concat(chunks).toString('utf8').split('\n');
      // Stopped mid-file: the first line is only the tail end of one.
      if (position > 0) lines = lines.slice(1);
      return lines.filter(Boolean).slice(-maxLines);
    } finally {
      await handle.close();
    }
  }

  /**
   * One log line in the shape the page expects. App messages carry a
   * Nest context and no request fields; those fall back to the context as
   * the service and leave the request columns empty.
   */
  private parseLine(line: string): ParsedLine | null {
    let raw: Record<string, unknown>;
    try {
      raw = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return null; // A partially written line — skip it, not the whole read.
    }

    const text = (value: unknown) => (typeof value === 'string' ? value : null);
    const num = (value: unknown) => (typeof value === 'number' ? value : null);
    const level: SystemLogLevel =
      raw.level === 'error' || raw.level === 'warn' ? raw.level : 'info';
    const stack = Array.isArray(raw.stack)
      ? raw.stack.filter(Boolean).join('\n') || null
      : text(raw.stack);

    return {
      isRequest: raw.kind === REQUEST_KIND,
      entry: {
        level,
        service: text(raw.service) ?? text(raw.context) ?? 'app',
        message:
          typeof raw.message === 'string' ? raw.message : JSON.stringify(raw.message ?? ''),
        req_id: text(raw.req_id) ?? '',
        method: text(raw.method),
        path: text(raw.path),
        status_code: num(raw.status_code),
        duration_ms: num(raw.duration_ms),
        stack,
        user_id: num(raw.user_id),
        ip_address: text(raw.ip_address),
        created_at: text(raw.timestamp) ?? '',
      },
    };
  }

  /** The most recent lines across the rotated files, newest first. */
  private async readRecentEntries(): Promise<SystemLogEntry[]> {
    const entries: SystemLogEntry[] = [];

    for (const { file } of await this.listLogFiles()) {
      const remaining = MAX_LINES_READ - entries.length;
      if (remaining <= 0) break;

      const lines = await this.readLastLines(file, remaining);
      for (let i = lines.length - 1; i >= 0; i -= 1) {
        const parsed = this.parseLine(lines[i]);
        if (parsed) entries.push(parsed.entry);
      }
    }

    return entries;
  }

  async findAll(query: SystemLogQuery) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? query.limit : 25;
    const search = query.search?.toLowerCase();

    const all = await this.readRecentEntries();

    const filtered = all.filter((entry) => {
      if (query.level && entry.level !== query.level) return false;
      if (query.service && entry.service !== query.service) return false;
      if (query.since && new Date(entry.created_at) < query.since) {
        return false;
      }
      if (search) {
        const haystack =
          `${entry.message} ${entry.path ?? ''} ${entry.req_id} ${entry.service}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    const totalItems = filtered.length;
    const start = (page - 1) * limit;
    const data = filtered.slice(start, start + limit);

    return {
      data,
      meta: {
        itemsPerPage: limit,
        totalItems,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };
  }

  /**
   * Powers the header counters on the Logs système page (requests /
   * warnings / errors in the last 24h).
   *
   * Streams every file touched in the window line by line rather than
   * taking the capped tail the list uses: a busy day is more than 5000
   * requests, and a counter that stops at the list's cap would be wrong
   * exactly when it matters.
   */
  async getStats24h() {
    const since = Date.now() - 24 * 60 * 60 * 1000;
    let requests = 0;
    let warnings = 0;
    let errors = 0;

    for (const { file, mtimeMs } of await this.listLogFiles()) {
      if (mtimeMs < since) continue; // Nothing in it is recent enough.

      const lines = readline.createInterface({
        input: fs.createReadStream(file, 'utf8'),
        crlfDelay: Number.POSITIVE_INFINITY,
      });

      for await (const line of lines) {
        if (!line) continue;
        const parsed = this.parseLine(line);
        if (!parsed || new Date(parsed.entry.created_at).getTime() < since) continue;
        if (parsed.isRequest) requests += 1;
        if (parsed.entry.level === 'warn') warnings += 1;
        if (parsed.entry.level === 'error') errors += 1;
      }
    }

    return { requests, warnings, errors, since: new Date(since).toISOString() };
  }
}
