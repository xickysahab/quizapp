import { io } from 'socket.io-client';
import { API_URL } from '../services/api';

export const socket = io(API_URL, {
  autoConnect: false,
  // Straight to a websocket: with the default, a thousand phones each make several
  // polling requests first. Networks that block websockets still fall back.
  transports: ['websocket', 'polling'],
  tryAllTransports: true,
});

/** Only a host screen brings its sign-in. An old one left on a phone would be refused. */
export function connectSocket(token?: string | null) {
  socket.auth = token ? { token } : {};
  if (!socket.connected) {
    socket.connect();
  }
}

/** Sends a host action and waits for the server to confirm it. */
export const ask = (action: string, ...args: unknown[]): Promise<{ ok: boolean }> =>
  socket
    .timeout(5000)
    .emitWithAck(action, ...args)
    .catch(() => ({ ok: false }));
