import { immich } from '../../lib/immich';

function save(href: string, name: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  link.click();
}

/**
 * Downloads originals: one photo as its own file, several as zip files built by Immich (one per
 * 4 GiB). Resolves once every file has been handed to the browser.
 */
export async function downloadOriginals(ids: string[], fileName = ''): Promise<void> {
  if (ids.length === 1 && ids[0]) return save(immich.assetOriginalUrl(ids[0]), fileName);
  const day = new Date().toISOString().slice(0, 10);
  let part = 0;
  for await (const zip of immich.downloadZips(ids)) {
    part += 1;
    const url = URL.createObjectURL(zip);
    save(url, `obscura-${day}${part > 1 ? `-${part}` : ''}.zip`);
    // The browser has started reading it; free the memory a little later.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
