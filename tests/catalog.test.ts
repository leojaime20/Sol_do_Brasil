import { describe, expect, it } from 'vitest';
import { filterSongs, parseQrYear, randomSong, songsForCatalog, validSong, type Song } from '../src/catalog';
import internationalCatalog from '../src/international-catalog.json';
import internationalPlaylist from '../src/international-playlist.json';
import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
const songs: Song[] = (parse(readFileSync(new URL('../data/musicas.csv',import.meta.url),'utf8'),{columns:true,bom:true,skip_empty_lines:true}) as Record<string,string>[]).map((row: Record<string,string>) => ({id:row.id,title:row.nome,artist:row.artista,year:Number(row.ano_real),spotifyUrl:row.link_da_faixa}));
describe('Acervo original', () => {
  it('preserva todos os registros e IDs do CSV', () => {
    expect(songs).toHaveLength(573);
    expect(new Set(songs.map(song => song.id)).size).toBe(573);
    expect(songs.every(validSong)).toBe(true);
    expect(Math.min(...songs.map(song=>song.year))).toBe(1960);
    expect(Math.max(...songs.map(song=>song.year))).toBe(2026);
  });
  it('preserva a entrada original de Leão', () => {
    const versions = songs.filter(song => song.id === '400');
    expect(versions.map(song => song.year)).toEqual([2020]);
  });
  it('busca sem distinguir maiúsculas e acentos e combina termos', () => {
    expect(filterSongs(songs,'MARILIA LEAO')).toHaveLength(1);
    expect(filterSongs(songs,'MARILIA LEAO',2020)).toHaveLength(1);
    expect(filterSongs(songs,'uma musica inexistente')).toHaveLength(0);
  });
  it('só retorna faixas do ano selecionado', () => {
    const results = filterSongs(songs,'',2000);
    expect(results).toHaveLength(4);
    expect(results.every(song=>song.year === 2000)).toBe(true);
  });
  it('sorteia sem repetir a faixa atual e trata anos com uma faixa', () => {
    expect(randomSong([songs[0],songs[1]],songs[0].id)?.id).toBe(songs[1].id);
    expect(randomSong([songs[0]],songs[0].id)).toBe(songs[0]);
    expect(randomSong([])).toBeUndefined();
  });
  it('rejeita links que não são faixas Spotify válidas', () => {
    expect(validSong({...songs[0],spotifyUrl:'javascript:alert(1)'})).toBe(false);
    expect(validSong({...songs[0],spotifyUrl:'https://open.spotify.com.evil/track/abc'})).toBe(false);
    expect(validSong({...songs[0],spotifyUrl:'https://open.spotify.com/search/Windy'})).toBe(false);
  });
});

describe('Catálogo internacional e mix', () => {
  const international = internationalCatalog as Song[];
  const playlist = internationalPlaylist as Song[];
  const allInternational = [...international, ...playlist];
  it('tem cinco faixas válidas por ano de 1960 a 2026 e fonte rastreável', () => {
    expect(international).toHaveLength(335);
    expect(new Set(international.map(song => song.id)).size).toBe(335);
    expect(international.every(song => validSong(song) && song.origin === 'international' && song.sourceUrl)).toBe(true);
    expect(international.find(song => song.title === 'Windy')?.spotifyUrl).toBe('https://open.spotify.com/track/3XvACX6sYu4bml5JdxGIaN');
    for (let year = 1960; year <= 2026; year++) expect(international.filter(song => song.year === year)).toHaveLength(5);
  });
  it('inclui as faixas novas da planilha sem repetir IDs ou links', () => {
    expect(playlist).toHaveLength(242);
    expect(playlist.every(song => validSong(song) && song.origin === 'international' && song.year >= 1960 && song.year <= 2026)).toBe(true);
    expect(new Set(allInternational.map(song => song.id)).size).toBe(allInternational.length);
    expect(new Set(playlist.map(song => song.spotifyUrl)).size).toBe(playlist.length);
    expect(playlist.every(song => !international.some(existing => existing.spotifyUrl === song.spotifyUrl))).toBe(true);
  });
  it('filtra cada modo e combina os dois acervos no mix', () => {
    expect(songsForCatalog(songs, allInternational, 'brazilian')).toHaveLength(songs.length);
    expect(songsForCatalog(songs, allInternational, 'international')).toHaveLength(allInternational.length);
    const mix = songsForCatalog(songs, allInternational, 'mix');
    expect(mix).toHaveLength(songs.length + allInternational.length);
    expect(new Set(mix.map(song => song.id)).size).toBe(mix.length);
    expect(filterSongs(mix, '', 2026)).toHaveLength(9);
  });
});

describe('Leitura do QR Code', () => {
  it('aceita apenas um ano de quatro dígitos', () => {
    expect(parseQrYear('1984')).toBe(1984);
    for (const value of ['84', ' 1984', '1984 ', 'ano 1984', 'https://site.test/1984', '19a4', '19845']) {
      expect(parseQrYear(value)).toBeUndefined();
    }
  });
  it('sorteia somente dentro do ano e do modo escolhido', () => {
    const year = parseQrYear('1984')!;
    const international = [...internationalCatalog, ...internationalPlaylist] as Song[];
    for (const mode of ['brazilian', 'international', 'mix'] as const) {
      const candidates = filterSongs(songsForCatalog(songs, international, mode), '', year);
      const picked = randomSong(candidates);
      expect(picked?.year).toBe(year);
      expect(candidates).toContainEqual(picked);
      if (mode !== 'mix') expect(picked?.origin ?? 'brazilian').toBe(mode);
    }
  });
  it('lê o ano da carta de 2026 e seleciona links diretos de faixas', () => {
    const year = parseQrYear('2026')!;
    const international = [...internationalCatalog, ...internationalPlaylist] as Song[];
    for (const mode of ['brazilian', 'international', 'mix'] as const) {
      const candidates = filterSongs(songsForCatalog(songs, international, mode), '', year);
      expect(candidates.length).toBeGreaterThan(0);
      expect(candidates.every(song => /^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]{22}$/.test(song.spotifyUrl))).toBe(true);
    }
  });
});
