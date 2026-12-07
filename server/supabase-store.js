import { migrateState } from '../src/domain/state.js';

export class SupabaseStore {
  constructor({ url, secretKey, lookup = fetch }) {
    this.endpoint = new URL('/rest/v1/rpc/', url);
    this.secretKey = secretKey;
    this.lookup = lookup;
  }

  async rpc(name, args) {
    const response = await this.lookup(new URL(`sasago3_${name}`, this.endpoint), {
      method: 'POST',
      headers: {
        apikey: this.secretKey,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(4500),
      redirect: 'error',
    });
    if (!response.ok) throw new Error(`Game storage ${name} returned HTTP ${response.status}`);
    if (response.status !== 204) return response.json();
  }

  async get(player) {
    const state = await this.rpc('get', { p_player: player });
    return state ? migrateState(JSON.parse(state)) : null;
  }

  async create(player, state) {
    await this.rpc('create', {
      p_player: player,
      p_revision: state.revision,
      p_state: JSON.stringify(state),
    });
  }

  receipt(player, key) {
    return this.rpc('receipt', { p_player: player, p_key: key });
  }

  commit(player, expected, next, key, hash) {
    return this.rpc('commit', {
      p_player: player,
      p_expected: expected,
      p_revision: next.revision,
      p_state: JSON.stringify(next),
      p_key: key,
      p_hash: hash,
    });
  }

  takeRate(id, window, limit) {
    return this.rpc('take_rate', { p_id: id, p_window: window, p_limit: limit });
  }
}
