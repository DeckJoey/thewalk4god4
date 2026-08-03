// netlify/functions/admin-data.js
//
// Returns the raw-but-scoped data the dashboard needs to draw its charts.
// Reads the last N days of gifts/events/subscriptions from Netlify Blobs.
//
// All day/key reads are fired in parallel (not one-at-a-time in a loop) —
// with 30-180 days times several keys, sequential awaits made this endpoint
// very slow. Batching them concurrently cuts load time dramatically.
//
// Query param: ?days=30 (default 30, max 180)

const auth = require('./lib/auth');

function dateKeysForRange(days) {
  const keys = [];
  const now = new Date();
  for (let i = 0; i < days; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

// Fetches the same key prefix across every day in parallel, tags each
// record with which day it came from, and flattens into one array.
async function fetchAcrossDays(store, prefix, dayKeys) {
  const results = await Promise.all(
    dayKeys.map(async (day) => {
      const records = await store.get(`${prefix}:${day}`, { type: 'json' });
      return records ? records.map((r) => ({ ...r, day })) : [];
    })
  );
  return results.flat();
}

exports.handler = async function (event) {
  const me = await auth.authenticate(event);
  if (!me) return auth.json(401, { ok: false, error: 'Not logged in.' });

  const days = Math.min(parseInt((event.queryStringParameters || {}).days, 10) || 30, 180);
  const dayKeys = dateKeysForRange(days);
  const store = auth.getBlobStore('adminEvents');

  const result = { ok: true };

  try {
    const fetches = [];

    if (auth.requirePermission(me, 'viewGiving')) {
      fetches.push(
        fetchAcrossDays(store, 'gifts', dayKeys).then((v) => (result.gifts = v)),
        fetchAcrossDays(store, 'subscriptions', dayKeys).then((v) => (result.subscriptions = v)),
        fetchAcrossDays(store, 'alerts', dayKeys).then((v) => (result.alerts = v))
      );
    }

    if (auth.requirePermission(me, 'viewSocial')) {
      fetches.push(
        fetchAcrossDays(store, 'events', dayKeys).then((v) => (result.events = v)),
        fetchAcrossDays(store, 'pageviews', dayKeys).then((v) => (result.pageViews = v))
      );
    }

    // Run every day/key combination concurrently instead of one at a time.
    await Promise.all(fetches);

    return auth.json(200, result);
  } catch (err) {
    console.error(err);
    return auth.json(500, { ok: false, error: 'Could not load dashboard data.' });
  }
};
