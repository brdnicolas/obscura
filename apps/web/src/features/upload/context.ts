import { createContext, useContext } from 'react';

export interface UploadApi {
  /** Opens the file picker; files go to the album on screen, if any. */
  pick: () => void;
}

export const UploadContext = createContext<UploadApi>({ pick: () => undefined });

export function useUpload() {
  return useContext(UploadContext);
}
