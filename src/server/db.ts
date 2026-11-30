import fs from 'fs';
import path from 'path';
import initSqlJs, { type Database as SqlJsDatabase } from 'sql.js';
import {
  DEMO_AUDIO_BRIEFINGS,
  DEMO_NEWS,
  DEMO_RESOURCES,
  INITIAL_COLLECTIONS,
  INITIAL_SAVED_IDS,
} from '../data/demoData.ts';
import type {
  LearningResource,
  LibraryCollection,
  ListeningHistoryEntry,
  NewsStory,
  RecentViewEntry,
  VoiceAudioBookmark,
  VoiceExplanationStyle,
  VoiceModeIntent,
  VoiceSessionSnapshot,
  VoiceTurn,
  AiLanguage,
} from '../types/elio.ts';

export type SavedItemSnapshot =
  | { kind: 'resource'; item: LearningResource }
  | { kind: 'news'; item: NewsStory };

export interface ElioDatabase {
  db: SqlJsDatabase | null;
  dbPath: string;
  status: 'connected' | 'error';
  errorMessage?: string;
  save(): void;
  close(): void;
}

function saveDatabase(db: SqlJsDatabase, dbPath: string): void {
  if (dbPath && dbPath !== ':memory:') {
    try {
      const data = db.export();
      const buffer = Buffer.from(data);
      const dir = path.dirname(dbPath);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(dbPath, buffer);
    } catch (err) {
      console.error('[ELIO DB] Failed to persist SQLite file via sql.js:', err);
    }
  }
}

function queryAllObjects<T>(db: SqlJsDatabase, sql: string, params: any[] = []): T[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const results: T[] = [];
  const cols = stmt.getColumnNames();
  while (stmt.step()) {
    const values = stmt.get();
    const obj: Record<string, unknown> = {};
    for (let i = 0; i < cols.length; i++) {
      const colName = cols[i];
      const val = values[i];
      obj[colName] = val;
      obj[colName.toLowerCase()] = val;
    }
    results.push(obj as T);
  }
  stmt.free();
  return results;
}

function queryGet<T>(db: SqlJsDatabase, sql: string, params: any[] = []): T | undefined {
  const rows = queryAllObjects<T>(db, sql, params);
  return rows[0];
}

function queryValues<T>(db: SqlJsDatabase, sql: string, params: any[] = []): T[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const results: T[] = [];
  while (stmt.step()) {
    const row = stmt.get();
    if (row.length > 0) {
      results.push(row[0] as T);
    }
  }
  stmt.free();
  return results;
}

function runQuery(db: SqlJsDatabase, sql: string, params: any[] = []): void {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  stmt.step();
  stmt.free();
}

export async function initializeDatabase(dbPath: string): Promise<ElioDatabase> {
  try {
    const SQL = await initSqlJs();
    let fileBuffer: Buffer | undefined = undefined;

    if (dbPath !== ':memory:' && fs.existsSync(dbPath)) {
      try {
        fileBuffer = fs.readFileSync(dbPath);
      } catch {
        // Start fresh if file cannot be read
      }
    }

    const db = fileBuffer ? new SQL.Database(fileBuffer) : new SQL.Database();

    db.exec(`
      CREATE TABLE IF NOT EXISTS saved_resources (
        resource_id TEXT PRIMARY KEY,
        saved_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS saved_items_meta (
        resource_id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        saved_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS collections (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS collection_items (
        collection_id TEXT NOT NULL,
        resource_id TEXT NOT NULL,
        added_at TEXT NOT NULL,
        PRIMARY KEY (collection_id, resource_id),
        FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS recent_views (
        item_id TEXT PRIMARY KEY,
        item_type TEXT NOT NULL,
        title TEXT NOT NULL,
        source TEXT NOT NULL,
        viewed_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS listening_history (
        audio_id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        kind TEXT NOT NULL,
        played_seconds INTEGER NOT NULL DEFAULT 0,
        played_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS voice_sessions (
        session_id TEXT PRIMARY KEY,
        topic TEXT NOT NULL,
        language TEXT NOT NULL,
        style TEXT NOT NULL,
        mode TEXT NOT NULL,
        lesson_step INTEGER NOT NULL DEFAULT 0,
        summary TEXT,
        history_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS voice_bookmarks (
        id TEXT PRIMARY KEY,
        topic TEXT NOT NULL,
        excerpt TEXT NOT NULL,
        note TEXT,
        language TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    seedInitialData(db, dbPath);

    return {
      db,
      dbPath,
      status: 'connected',
      save() {
        saveDatabase(db, dbPath);
      },
      close() {
        saveDatabase(db, dbPath);
        db.close();
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown sql.js initialization error';
    console.error('[ELIO DB] Failed to initialize sql.js:', message);
    return {
      db: null,
      dbPath,
      status: 'error',
      errorMessage: message,
      save() {},
      close() {},
    };
  }
}

function seedInitialData(db: SqlJsDatabase, dbPath: string): void {
  const alreadySeeded = queryGet<{ value: string }>(
    db,
    'SELECT value FROM app_meta WHERE key = ?',
    ['demo_seeded']
  );

  if (alreadySeeded) {
    return;
  }

  const now = new Date().toISOString();

  for (const resourceId of INITIAL_SAVED_IDS) {
    runQuery(
      db,
      'INSERT OR IGNORE INTO saved_resources (resource_id, saved_at) VALUES (?, ?)',
      [resourceId, now]
    );
  }

  for (const col of INITIAL_COLLECTIONS) {
    runQuery(
      db,
      'INSERT OR IGNORE INTO collections (id, name, description, created_at) VALUES (?, ?, ?, ?)',
      [col.id, col.name, col.description, col.createdAt]
    );
    for (const itemId of col.itemIds) {
      runQuery(
        db,
        'INSERT OR IGNORE INTO collection_items (collection_id, resource_id, added_at) VALUES (?, ?, ?)',
        [col.id, itemId, now]
      );
    }
  }

  const firstResource = DEMO_RESOURCES[0];
  const firstNews = DEMO_NEWS[0];
  if (firstResource) {
    runQuery(
      db,
      'INSERT OR IGNORE INTO recent_views (item_id, item_type, title, source, viewed_at) VALUES (?, ?, ?, ?, ?)',
      [firstResource.id, 'resource', firstResource.title, firstResource.source, now]
    );
  }
  if (firstNews) {
    runQuery(
      db,
      'INSERT OR IGNORE INTO recent_views (item_id, item_type, title, source, viewed_at) VALUES (?, ?, ?, ?, ?)',
      [firstNews.id, 'news', firstNews.headline, firstNews.source, now]
    );
  }

  const firstAudio = DEMO_AUDIO_BRIEFINGS[0];
  if (firstAudio) {
    runQuery(
      db,
      'INSERT OR IGNORE INTO listening_history (audio_id, title, kind, played_seconds, played_at) VALUES (?, ?, ?, ?, ?)',
      [firstAudio.id, firstAudio.title, firstAudio.kind, 145, now]
    );
  }

  runQuery(db, 'INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'demo_seeded',
    now,
  ]);

  saveDatabase(db, dbPath);
}

export function getSavedResourceIds(db: SqlJsDatabase): string[] {
  return queryValues<string>(
    db,
    'SELECT resource_id FROM saved_resources ORDER BY saved_at DESC'
  );
}

export function getSavedItemsMeta(db: SqlJsDatabase): Record<string, SavedItemSnapshot> {
  const rows = queryAllObjects<{
    resource_id: string;
    kind: 'resource' | 'news';
    payload_json: string;
  }>(db, 'SELECT resource_id, kind, payload_json FROM saved_items_meta');

  const map: Record<string, SavedItemSnapshot> = {};
  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.payload_json) as LearningResource | NewsStory;
      map[row.resource_id] =
        row.kind === 'news'
          ? { kind: 'news', item: parsed as NewsStory }
          : { kind: 'resource', item: parsed as LearningResource };
    } catch {
      // Skip corrupted snapshot entries safely
    }
  }
  return map;
}

export function toggleSavedResource(
  db: SqlJsDatabase,
  dbPath: string,
  resourceId: string,
  action?: 'save' | 'unsave',
  itemSnapshot?: SavedItemSnapshot
): {
  saved: boolean;
  savedIds: string[];
  savedItemsMeta: Record<string, SavedItemSnapshot>;
} {
  const existing = queryGet<{ resource_id: string }>(
    db,
    'SELECT resource_id FROM saved_resources WHERE resource_id = ?',
    [resourceId]
  );

  const shouldSave = action === 'save' ? true : action === 'unsave' ? false : !existing;
  const now = new Date().toISOString();

  if (shouldSave) {
    if (!existing) {
      runQuery(
        db,
        'INSERT INTO saved_resources (resource_id, saved_at) VALUES (?, ?)',
        [resourceId, now]
      );
    }
    if (itemSnapshot) {
      runQuery(
        db,
        `INSERT INTO saved_items_meta (resource_id, kind, payload_json, saved_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(resource_id) DO UPDATE SET
           kind = excluded.kind,
           payload_json = excluded.payload_json,
           saved_at = excluded.saved_at`,
        [resourceId, itemSnapshot.kind, JSON.stringify(itemSnapshot.item), now]
      );
    }
  } else if (!shouldSave && existing) {
    runQuery(db, 'DELETE FROM saved_resources WHERE resource_id = ?', [resourceId]);
    runQuery(db, 'DELETE FROM saved_items_meta WHERE resource_id = ?', [resourceId]);
  }

  saveDatabase(db, dbPath);

  return {
    saved: shouldSave,
    savedIds: getSavedResourceIds(db),
    savedItemsMeta: getSavedItemsMeta(db),
  };
}

export function getCollections(db: SqlJsDatabase): LibraryCollection[] {
  const rows = queryAllObjects<{
    id: string;
    name: string;
    description: string;
    created_at: string;
  }>(db, 'SELECT id, name, description, created_at FROM collections ORDER BY created_at DESC');

  return rows.map((row) => {
    const items = queryValues<string>(
      db,
      'SELECT resource_id FROM collection_items WHERE collection_id = ? ORDER BY added_at DESC',
      [row.id]
    );
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      itemIds: items,
      createdAt: row.created_at,
    };
  });
}

export function createCollection(
  db: SqlJsDatabase,
  dbPath: string,
  name: string,
  description: string
): LibraryCollection {
  const id = `col-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const createdAt = new Date().toISOString();
  runQuery(
    db,
    'INSERT INTO collections (id, name, description, created_at) VALUES (?, ?, ?, ?)',
    [id, name, description, createdAt]
  );
  saveDatabase(db, dbPath);

  return {
    id,
    name,
    description,
    itemIds: [],
    createdAt,
  };
}

export function assignResourceToCollection(
  db: SqlJsDatabase,
  dbPath: string,
  collectionId: string,
  resourceId: string
): LibraryCollection | null {
  const col = queryGet<{
    id: string;
    name: string;
    description: string;
    created_at: string;
  }>(db, 'SELECT id, name, description, created_at FROM collections WHERE id = ?', [
    collectionId,
  ]);

  if (!col) {
    return null;
  }

  runQuery(
    db,
    'INSERT OR IGNORE INTO collection_items (collection_id, resource_id, added_at) VALUES (?, ?, ?)',
    [collectionId, resourceId, new Date().toISOString()]
  );
  saveDatabase(db, dbPath);

  const items = queryValues<string>(
    db,
    'SELECT resource_id FROM collection_items WHERE collection_id = ? ORDER BY added_at DESC',
    [collectionId]
  );

  return {
    id: col.id,
    name: col.name,
    description: col.description,
    itemIds: items,
    createdAt: col.created_at,
  };
}

export function getRecentViews(db: SqlJsDatabase): RecentViewEntry[] {
  const rows = queryAllObjects<{
    item_id: string;
    item_type: 'resource' | 'news';
    title: string;
    source: string;
    viewed_at: string;
  }>(
    db,
    'SELECT item_id, item_type, title, source, viewed_at FROM recent_views ORDER BY viewed_at DESC LIMIT 12'
  );

  return rows.map((row) => ({
    itemId: row.item_id,
    itemType: row.item_type,
    title: row.title,
    source: row.source,
    viewedAt: row.viewed_at,
  }));
}

export function recordRecentView(
  db: SqlJsDatabase,
  dbPath: string,
  entry: Omit<RecentViewEntry, 'viewedAt'>
): RecentViewEntry[] {
  runQuery(
    db,
    `INSERT INTO recent_views (item_id, item_type, title, source, viewed_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(item_id) DO UPDATE SET
       item_type = excluded.item_type,
       title = excluded.title,
       source = excluded.source,
       viewed_at = excluded.viewed_at`,
    [entry.itemId, entry.itemType, entry.title, entry.source, new Date().toISOString()]
  );
  saveDatabase(db, dbPath);

  return getRecentViews(db);
}

export function getListeningHistory(db: SqlJsDatabase): ListeningHistoryEntry[] {
  const rows = queryAllObjects<{
    audio_id: string;
    title: string;
    kind: string;
    played_seconds: number;
    played_at: string;
  }>(
    db,
    'SELECT audio_id, title, kind, played_seconds, played_at FROM listening_history ORDER BY played_at DESC LIMIT 10'
  );

  return rows.map((row) => ({
    audioId: row.audio_id,
    title: row.title,
    kind: row.kind,
    playedSeconds: row.played_seconds,
    playedAt: row.played_at,
  }));
}

export function recordListeningProgress(
  db: SqlJsDatabase,
  dbPath: string,
  entry: Omit<ListeningHistoryEntry, 'playedAt'>
): ListeningHistoryEntry[] {
  runQuery(
    db,
    `INSERT INTO listening_history (audio_id, title, kind, played_seconds, played_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(audio_id) DO UPDATE SET
       title = excluded.title,
       kind = excluded.kind,
       played_seconds = excluded.played_seconds,
       played_at = excluded.played_at`,
    [
      entry.audioId,
      entry.title,
      entry.kind,
      Math.max(0, Math.floor(entry.playedSeconds)),
      new Date().toISOString(),
    ]
  );
  saveDatabase(db, dbPath);

  return getListeningHistory(db);
}

export function getLatestVoiceSession(db: SqlJsDatabase): VoiceSessionSnapshot | null {
  const row = queryGet<{
    session_id: string;
    topic: string;
    language: string;
    style: string;
    mode: string;
    lesson_step: number;
    summary: string | null;
    history_json: string;
    updated_at: string;
  }>(
    db,
    'SELECT session_id, topic, language, style, mode, lesson_step, summary, history_json, updated_at FROM voice_sessions ORDER BY updated_at DESC LIMIT 1'
  );

  if (!row) return null;

  let history: VoiceTurn[] = [];
  try {
    const parsed = JSON.parse(row.history_json);
    if (Array.isArray(parsed)) {
      history = parsed.slice(-20);
    }
  } catch {
    history = [];
  }

  return {
    sessionId: row.session_id,
    topic: row.topic,
    language: (row.language || 'English') as AiLanguage,
    style: (row.style || 'beginner') as VoiceExplanationStyle,
    mode: (row.mode || 'conversation') as VoiceModeIntent,
    lessonStep: Number(row.lesson_step) || 0,
    ...(row.summary ? { summary: row.summary } : {}),
    history,
    updatedAt: row.updated_at,
  };
}

export function upsertVoiceSession(
  db: SqlJsDatabase,
  dbPath: string,
  session: Omit<VoiceSessionSnapshot, 'updatedAt'>
): VoiceSessionSnapshot {
  const updatedAt = new Date().toISOString();
  const cleanHistory = (session.history ?? []).slice(-20);
  runQuery(
    db,
    `INSERT INTO voice_sessions (session_id, topic, language, style, mode, lesson_step, summary, history_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(session_id) DO UPDATE SET
       topic = excluded.topic,
       language = excluded.language,
       style = excluded.style,
       mode = excluded.mode,
       lesson_step = excluded.lesson_step,
       summary = excluded.summary,
       history_json = excluded.history_json,
       updated_at = excluded.updated_at`,
    [
      session.sessionId,
      session.topic,
      session.language,
      session.style,
      session.mode,
      Math.max(0, Math.floor(session.lessonStep || 0)),
      session.summary ?? null,
      JSON.stringify(cleanHistory),
      updatedAt,
    ]
  );
  saveDatabase(db, dbPath);

  return {
    ...session,
    history: cleanHistory,
    updatedAt,
  };
}

export function getVoiceBookmarks(db: SqlJsDatabase): VoiceAudioBookmark[] {
  const rows = queryAllObjects<{
    id: string;
    topic: string;
    excerpt: string;
    note: string | null;
    language: string;
    created_at: string;
  }>(
    db,
    'SELECT id, topic, excerpt, note, language, created_at FROM voice_bookmarks ORDER BY created_at DESC LIMIT 30'
  );

  return rows.map((row) => ({
    id: row.id,
    topic: row.topic,
    excerpt: row.excerpt,
    ...(row.note ? { note: row.note } : {}),
    language: (row.language || 'English') as AiLanguage,
    createdAt: row.created_at,
  }));
}

export function addVoiceBookmark(
  db: SqlJsDatabase,
  dbPath: string,
  input: Omit<VoiceAudioBookmark, 'id' | 'createdAt'>
): VoiceAudioBookmark[] {
  const id = `vb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const createdAt = new Date().toISOString();
  runQuery(
    db,
    'INSERT INTO voice_bookmarks (id, topic, excerpt, note, language, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, input.topic, input.excerpt, input.note ?? null, input.language, createdAt]
  );
  saveDatabase(db, dbPath);
  return getVoiceBookmarks(db);
}

export function deleteVoiceBookmark(
  db: SqlJsDatabase,
  dbPath: string,
  id: string
): VoiceAudioBookmark[] {
  runQuery(db, 'DELETE FROM voice_bookmarks WHERE id = ?', [id]);
  saveDatabase(db, dbPath);
  return getVoiceBookmarks(db);
}

