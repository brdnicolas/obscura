import { describe, expect, it } from 'vitest';
import {
  buildTree,
  countNested,
  descendantAlbums,
  findNode,
  joinPath,
  pathKey,
  planRename,
  splitPath,
} from './index.js';

const album = (id: string, name: string) => ({ id, name });

describe('splitPath', () => {
  it('trims segments, collapses spaces and ignores empty segments', () => {
    expect(splitPath('  Voyages //  Japon /Tokyo  ')).toEqual(['Voyages', 'Japon', 'Tokyo']);
    expect(splitPath('Noël   2025')).toEqual(['Noël 2025']);
    expect(splitPath(' / ')).toEqual([]);
  });

  it('keys ignore case', () => {
    expect(pathKey(['Voyages', 'JAPON'])).toBe(pathKey(['voyages', 'japon']));
    expect(joinPath(['a', 'b'])).toBe('a/b');
  });
});

describe('buildTree', () => {
  const albums = [
    album('3', 'Voyages/Japon/Tokyo'),
    album('1', 'Famille'),
    album('4', 'voyages/japon /Kyoto'),
    album('2', 'Famille/Noël 2025'),
    album('5', 'Album 10'),
    album('6', 'Album 9'),
    album('7', '  '),
  ];
  const root = buildTree(albums);

  it('nests albums by path, sorted naturally, with virtual folders', () => {
    expect(root.children.map((n) => n.name)).toEqual(['Album 9', 'Album 10', 'Famille', 'Voyages']);
    const voyages = findNode(root, ['Voyages']);
    expect(voyages?.albums).toEqual([]); // virtual
    expect(voyages?.children.map((n) => n.name)).toEqual(['Japon']);
    expect(findNode(root, ['Voyages', 'Japon'])?.children.map((n) => n.name)).toEqual(['Kyoto', 'Tokyo']);
    expect(findNode(root, ['Famille'])?.albums.map((a) => a.id)).toEqual(['1']);
  });

  it('merges spellings that differ by case or spaces', () => {
    expect(findNode(root, ['VOYAGES', ' japon'.trim()])?.path).toEqual(['Voyages', 'Japon']);
  });

  it('finds nothing for an unknown path, the root for no path', () => {
    expect(findNode(root, ['Nope'])).toBeUndefined();
    expect(findNode(root, [])).toBe(root);
  });

  it('collects descendants and counts nested albums', () => {
    const voyages = findNode(root, ['Voyages']);
    expect(
      voyages &&
        descendantAlbums(voyages)
          .map((a) => a.id)
          .sort(),
    ).toEqual(['3', '4']);
    expect(voyages && countNested(voyages)).toBe(2);
    expect(countNested(root)).toBe(6);
  });

  it('keeps two albums with the same path on one node', () => {
    const tree = buildTree([album('a', 'Été'), album('b', 'été')]);
    expect(tree.children).toHaveLength(1);
    expect(tree.children[0]?.albums.map((a) => a.id)).toEqual(['b', 'a'].sort());
  });
});

describe('planRename', () => {
  const albums = [
    album('1', 'Voyages/Japon'),
    album('2', 'Voyages/Japon/Tokyo'),
    album('3', 'voyages/japon/Kyoto'),
    album('4', 'Voyages/Japonais'),
    album('5', 'Asie/Japon/Tokyo'),
  ];

  it('renames the folder and everything below it, nothing else', () => {
    const plan = planRename(albums, ['Voyages', 'Japon'], ['Asie', ' Japon ']);
    expect(plan.changes.map((c) => [c.album.id, c.to])).toEqual([
      ['1', 'Asie/Japon'],
      ['2', 'Asie/Japon/Tokyo'],
      ['3', 'Asie/Japon/Kyoto'],
    ]);
    expect(plan.conflicts).toEqual(['Asie/Japon/Tokyo']);
  });

  it('accepts a target written as one path', () => {
    const plan = planRename(albums, ['Voyages', 'Japonais'], ['Langues/Japonais']);
    expect(plan.changes.map((c) => c.to)).toEqual(['Langues/Japonais']);
    expect(plan.conflicts).toEqual([]);
  });

  it('does nothing for an empty source or target, or an unchanged name', () => {
    expect(planRename(albums, [], ['X']).changes).toEqual([]);
    expect(planRename(albums, ['Voyages'], ['  ']).changes).toEqual([]);
    expect(planRename([album('1', 'A/B')], ['A'], ['A']).changes).toEqual([]);
  });
});
