import { createContext } from 'react';

/**
 * Between the faces list (info panel) and the photo: which face to outline on the photo, and how to
 * start drawing a new one. Absent for guests and in the trash.
 */
export interface FaceEdit {
  highlight: string | null;
  setHighlight: (faceId: string | null) => void;
  /** Starts drawing a box around a face Immich missed. */
  draw: () => void;
}

export const FaceEditContext = createContext<FaceEdit | null>(null);
