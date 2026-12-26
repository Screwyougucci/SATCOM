/// <reference types="vite/client" />

type ImageSource = {
  id: string; title: string; source: string; region: string;
  url: string; credit: string; description: string;
};
type IssPosition = {
  name: string; latitude: number; longitude: number; altitudeKm: number;
  velocityKmh: number; visibility: string; timestamp: number;
};
type Observation = {
  id: number | string; satellite: string; noradId?: number; station: string;
  status: string; start?: string; end?: string; waterfallUrl?: string; dataUrl?: string;
};
type CoreStatus = { available: boolean; message: string };

interface Window {
  satcommand: {
    getHealth: () => Promise<{ appVersion: string; core: CoreStatus }>;
    getImages: () => Promise<ImageSource[]>;
    getIssPosition: () => Promise<IssPosition>;
    getObservations: () => Promise<Observation[]>;
    downloadImage: (image: ImageSource) => Promise<{ saved: boolean; path?: string; canceled?: boolean }>;
    listLibrary: () => Promise<Array<{ name: string; dataUrl: string }>>;
    openExternal: (url: string) => Promise<boolean>;
  };
}