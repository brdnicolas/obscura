/**
 * Immich albums are flat; Obscura reads `/` in their names as folders: "Voyages/Japon/Tokyo" is the
 * album Tokyo inside Japon inside Voyages. Folders without an album of their own are virtual nodes.
 *
 * Names are compared loosely so the tree survives hand-typed names: spaces around segments and
 * repeated spaces are ignored, `//` does not create an empty folder, and case does not split a
 * folder in two ("voyages/Japon" and "Voyages/Japon" are the same node).
 */

export interface AlbumLike {
  id: string;
  name: string;
}

export interface TreeNode<A extends AlbumLike = AlbumLike> {
  /** Comparison key of the path, '' for the root. */
  key: string;
  /** Display name of the last segment ('' for the root). */
  name: string;
  /** Display segments from the root. */
  path: string[];
  /** Albums whose name is exactly this path (usually 0 or 1). Empty for a virtual node. */
  albums: A[];
  children: TreeNode<A>[];
}

const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });

/** "  Voyages // Japon /Tokyo  " → ["Voyages", "Japon", "Tokyo"]. */
export function splitPath(name: string): string[] {
  return name
    .split('/')
    .map((segment) => segment.normalize('NFC').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** Case- and accent-insensitive key of a path, used to merge and find nodes. */
export function pathKey(segments: readonly string[]): string {
  return segments.map((s) => s.normalize('NFC').toLocaleLowerCase('fr')).join('/');
}

export function joinPath(segments: readonly string[]): string {
  return segments.join('/');
}

export function buildTree<A extends AlbumLike>(albums: readonly A[]): TreeNode<A> {
  const root: TreeNode<A> = { key: '', name: '', path: [], albums: [], children: [] };
  const byKey = new Map<string, TreeNode<A>>([['', root]]);
  const spellings = new Map<string, string[]>();
  // Sorted first, so the display spelling of a folder is stable whatever Immich's order.
  const sorted = [...albums].sort((a, b) => collator.compare(a.name, b.name) || a.id.localeCompare(b.id));
  for (const album of sorted) {
    const segments = splitPath(album.name);
    if (segments.length === 0) continue;
    let parent = root;
    segments.forEach((segment, i) => {
      const path = [...parent.path, segment];
      const key = pathKey(path);
      let node = byKey.get(key);
      if (!node) {
        node = { key, name: segment, path, albums: [], children: [] };
        byKey.set(key, node);
        parent.children.push(node);
      }
      spellings.set(key, [...(spellings.get(key) ?? []), segment]);
      if (i === segments.length - 1) node.albums.push(album);
      parent = node;
    });
  }
  applySpellings(root, spellings);
  sortChildren(root);
  return root;
}

/** A folder typed several ways shows its most capitalised spelling ("Voyages" over "voyages"). */
function applySpellings<A extends AlbumLike>(node: TreeNode<A>, spellings: Map<string, string[]>): void {
  for (const child of node.children) {
    const options = spellings.get(child.key) ?? [child.name];
    child.name = options.reduce((best, s) => (capitals(s) > capitals(best) ? s : best));
    child.path = [...node.path, child.name];
    applySpellings(child, spellings);
  }
}

function capitals(text: string): number {
  return [...text].filter((c) => c !== c.toLocaleLowerCase('fr')).length;
}

function sortChildren<A extends AlbumLike>(node: TreeNode<A>): void {
  node.children.sort((a, b) => collator.compare(a.name, b.name));
  node.children.forEach(sortChildren);
}

export function findNode<A extends AlbumLike>(
  root: TreeNode<A>,
  segments: readonly string[],
): TreeNode<A> | undefined {
  let node: TreeNode<A> | undefined = root;
  for (let i = 0; node && i < segments.length; i++) {
    const key = pathKey(segments.slice(0, i + 1));
    node = node.children.find((child) => child.key === key);
  }
  return node;
}

/** The node's own albums, then every album below it (for "show all"). */
export function descendantAlbums<A extends AlbumLike>(node: TreeNode<A>): A[] {
  return [...node.albums, ...node.children.flatMap((child) => descendantAlbums(child))];
}

/** Number of albums below the node, its own excluded. */
export function countNested<A extends AlbumLike>(node: TreeNode<A>): number {
  return node.children.reduce((sum, child) => sum + child.albums.length + countNested(child), 0);
}

export interface RenameChange<A extends AlbumLike> {
  album: A;
  from: string;
  to: string;
}

export interface RenamePlan<A extends AlbumLike> {
  /** Every album that changes name, the node's own and those below it. */
  changes: RenameChange<A>[];
  /** New names that would land on an album outside the renamed branch. */
  conflicts: string[];
}

/**
 * Renaming a folder renames every album below it ("Voyages/Japon" → "Asie/Japon" also turns
 * "Voyages/Japon/Tokyo" into "Asie/Japon/Tokyo"). Computed first, shown as a preview, then applied.
 */
export function planRename<A extends AlbumLike>(
  albums: readonly A[],
  from: readonly string[],
  to: readonly string[],
): RenamePlan<A> {
  const fromKey = pathKey(from);
  const target = to.flatMap((segment) => splitPath(segment));
  if (from.length === 0 || target.length === 0) return { changes: [], conflicts: [] };

  const changes: RenameChange<A>[] = [];
  for (const album of albums) {
    const segments = splitPath(album.name);
    if (pathKey(segments.slice(0, from.length)) !== fromKey || segments.length < from.length) continue;
    const next = joinPath([...target, ...segments.slice(from.length)]);
    if (next !== album.name) changes.push({ album, from: album.name, to: next });
  }

  const moving = new Set(changes.map((c) => c.album.id));
  const staying = new Set(albums.filter((a) => !moving.has(a.id)).map((a) => pathKey(splitPath(a.name))));
  const conflicts = changes.map((c) => c.to).filter((name) => staying.has(pathKey(splitPath(name))));
  return { changes, conflicts };
}
