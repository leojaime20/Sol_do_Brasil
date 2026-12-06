import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openScannedTrack } from '../src/openScannedTrack';

const track = 'https://open.spotify.com/track/7EknynLJTt9YMm1HL37s5D';
const assign = vi.fn();
let events: EventTarget;

beforeEach(() => {
  vi.useFakeTimers();
  assign.mockClear();
  events = new EventTarget();
  vi.stubGlobal('window', Object.assign(new EventTarget(), { location: { assign }, setTimeout, clearTimeout }));
  vi.stubGlobal('document', Object.assign(events, { hidden: false }));
  vi.stubGlobal('navigator', { userAgent: 'iPhone' });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('tenta a faixa no Spotify e abre a mesma faixa na web se a página continuar visível', () => {
  openScannedTrack(track);
  expect(assign).toHaveBeenCalledWith('spotify:track:7EknynLJTt9YMm1HL37s5D');
  vi.runAllTimers();
  expect(assign).toHaveBeenLastCalledWith(track);
});

it('cancela o redirecionamento quando o celular troca para o Spotify', () => {
  openScannedTrack(track);
  Object.assign(events, { hidden: true });
  events.dispatchEvent(new Event('visibilitychange'));
  Object.assign(events, { hidden: false });
  vi.runAllTimers();
  expect(assign).toHaveBeenCalledTimes(1);
});

it('direciona o Android ao pacote Spotify com a URL de retorno da própria faixa', () => {
  vi.stubGlobal('navigator', { userAgent: 'Android Chrome/145' });
  openScannedTrack(track);
  const intent = assign.mock.calls[0][0];
  expect(intent).toContain('intent://open.spotify.com/track/7EknynLJTt9YMm1HL37s5D');
  expect(intent).toContain('package=com.spotify.music;');
  expect(intent).toContain(encodeURIComponent(track));
  window.dispatchEvent(new Event('pagehide'));
  vi.runAllTimers();
  expect(assign).toHaveBeenCalledTimes(1);
});
