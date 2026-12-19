import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Local fallback when Supabase credentials are not configured in this environment.
function createLocalSupabaseMock() {
  const SESSION_KEY = 'bloom_mock_session';
  const USERS_KEY = 'bloom_mock_users';
  const TABLE_PREFIX = 'bloom_mock_table_';
  const listeners = new Set();

  const readJSON = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

  const writeJSON = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota / access errors in restricted frames
    }
  };

  const makeId = () =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `id_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  const hashPassword = async (password) => {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const bytes = new TextEncoder().encode(password);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    return `local_${password.length}_${btoa(unescape(encodeURIComponent(password)))}`;
  };

  const getSessionSync = () => readJSON(SESSION_KEY, null);

  const notify = (event, session) => {
    listeners.forEach((cb) => {
      try {
        cb(event, session);
      } catch (err) {
        console.error('Auth listener error:', err);
      }
    });
  };

  const readTable = (table) => readJSON(`${TABLE_PREFIX}${table}`, []);
  const writeTable = (table, rows) => writeJSON(`${TABLE_PREFIX}${table}`, rows);

  const pickColumns = (row, cols) => {
    if (!cols || cols.trim() === '*') return { ...row };
    const fields = cols.split(',').map((c) => c.trim()).filter(Boolean);
    const out = {};
    fields.forEach((f) => {
      out[f] = row[f];
    });
    return out;
  };

  const createQueryBuilder = (table) => {
    let op = 'select';
    let selectCols = '*';
    let upsertPayload = null;
    let onConflict = '';
    const filters = [];
    const orders = [];
    let mode = 'many'; // 'many' | 'single' | 'maybeSingle'

    const execute = () => {
      let rows = readTable(table);
      const matches = (row) => filters.every(([col, val]) => row[col] === val);

      if (op === 'upsert') {
        const items = Array.isArray(upsertPayload) ? upsertPayload : [upsertPayload];
        const conflictCols = onConflict
          ? onConflict.split(',').map((c) => c.trim()).filter(Boolean)
          : ['id'];
        const saved = [];

        items.forEach((item) => {
          if (!item || typeof item !== 'object') return;
          const idx = rows.findIndex((existing) =>
            conflictCols.every((c) => item[c] !== undefined && existing[c] === item[c])
          );
          if (idx >= 0) {
            const updated = { ...rows[idx], ...item };
            rows[idx] = updated;
            saved.push(updated);
          } else {
            const created = { id: item.id || makeId(), ...item };
            rows.push(created);
            saved.push(created);
          }
        });

        writeTable(table, rows);
        let result = saved;
        if (filters.length) result = result.filter(matches);
        result = result.map((r) => pickColumns(r, selectCols));

        if (mode === 'single') {
          return Promise.resolve(
            result.length
              ? { data: result[0], error: null }
              : { data: null, error: { message: 'Row not found' } }
          );
        }
        if (mode === 'maybeSingle') {
          return Promise.resolve({ data: result[0] ?? null, error: null });
        }
        return Promise.resolve({ data: result, error: null });
      }

      if (op === 'delete') {
        const kept = rows.filter((r) => !matches(r));
        const deleted = rows.filter(matches);
        writeTable(table, kept);
        return Promise.resolve({ data: deleted, error: null });
      }

      let result = rows.filter(matches);
      orders.forEach(({ col, ascending }) => {
        result = [...result].sort((a, b) => {
          const av = a[col] ?? '';
          const bv = b[col] ?? '';
          if (av < bv) return ascending ? -1 : 1;
          if (av > bv) return ascending ? 1 : -1;
          return 0;
        });
      });
      result = result.map((r) => pickColumns(r, selectCols));

      if (mode === 'single') {
        return Promise.resolve(
          result.length
            ? { data: result[0], error: null }
            : { data: null, error: { message: 'Row not found' } }
        );
      }
      if (mode === 'maybeSingle') {
        return Promise.resolve({ data: result[0] ?? null, error: null });
      }
      return Promise.resolve({ data: result, error: null });
    };

    const builder = {
      select(cols = '*') {
        selectCols = cols;
        return builder;
      },
      eq(col, val) {
        filters.push([col, val]);
        return builder;
      },
      order(col, opts = {}) {
        orders.push({ col, ascending: opts.ascending !== false });
        return builder;
      },
      upsert(payload, opts = {}) {
        op = 'upsert';
        upsertPayload = payload;
        onConflict = opts.onConflict || '';
        return builder;
      },
      delete() {
        op = 'delete';
        return builder;
      },
      single() {
        mode = 'single';
        return execute();
      },
      maybeSingle() {
        mode = 'maybeSingle';
        return execute();
      },
      then(onFulfilled, onRejected) {
        return execute().then(onFulfilled, onRejected);
      },
      catch(onRejected) {
        return execute().catch(onRejected);
      },
    };

    return builder;
  };

  console.warn(
    '[Bloom] Supabase env vars not set — running with local browser storage fallback.'
  );

  return {
    auth: {
      async getSession() {
        return { data: { session: getSessionSync() }, error: null };
      },
      async getUser() {
        const session = getSessionSync();
        return { data: { user: session?.user ?? null }, error: null };
      },
      onAuthStateChange(callback) {
        listeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe() {
                listeners.delete(callback);
              },
            },
          },
        };
      },
      async signUp({ email, password, options }) {
        const normalizedEmail = (email || '').trim().toLowerCase();
        const users = readJSON(USERS_KEY, []);
        if (users.some((u) => u.email === normalizedEmail)) {
          return {
            data: { user: null, session: null },
            error: { message: 'An account with this email already exists. Please log in.' },
          };
        }
        const user = {
          id: makeId(),
          email: normalizedEmail,
          user_metadata: options?.data || {},
        };
        const passwordHash = await hashPassword(password || '');
        users.push({ ...user, passwordHash });
        writeJSON(USERS_KEY, users);

        const session = { user, access_token: `local_${makeId()}` };
        writeJSON(SESSION_KEY, session);
        notify('SIGNED_IN', session);
        return { data: { user, session }, error: null };
      },
      async signInWithPassword({ email, password }) {
        const normalizedEmail = (email || '').trim().toLowerCase();
        const users = readJSON(USERS_KEY, []);
        const found = users.find((u) => u.email === normalizedEmail);
        const passwordHash = await hashPassword(password || '');
        if (!found || found.passwordHash !== passwordHash) {
          return {
            data: { user: null, session: null },
            error: { message: 'Invalid email or password. If you are new, please sign up first.' },
          };
        }
        const user = {
          id: found.id,
          email: found.email,
          user_metadata: found.user_metadata || {},
        };
        const session = { user, access_token: `local_${makeId()}` };
        writeJSON(SESSION_KEY, session);
        notify('SIGNED_IN', session);
        return { data: { user, session }, error: null };
      },
      async updateUser({ data }) {
        const session = getSessionSync();
        if (!session?.user) {
          return { data: { user: null }, error: { message: 'Not signed in.' } };
        }
        const mergedMeta = { ...(session.user.user_metadata || {}), ...(data || {}) };
        const updatedUser = { ...session.user, user_metadata: mergedMeta };
        const updatedSession = { ...session, user: updatedUser };
        writeJSON(SESSION_KEY, updatedSession);

        const users = readJSON(USERS_KEY, []);
        const idx = users.findIndex((u) => u.id === updatedUser.id);
        if (idx >= 0) {
          users[idx] = { ...users[idx], user_metadata: mergedMeta };
          writeJSON(USERS_KEY, users);
        }
        notify('USER_UPDATED', updatedSession);
        return { data: { user: updatedUser }, error: null };
      },
      async signOut() {
        localStorage.removeItem(SESSION_KEY);
        notify('SIGNED_OUT', null);
        return { error: null };
      },
    },
    from(table) {
      return createQueryBuilder(table);
    },
  };
}

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey)
  : createLocalSupabaseMock();