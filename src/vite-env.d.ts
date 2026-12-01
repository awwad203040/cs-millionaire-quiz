/// <reference types="vite/client" />

export interface LocalUrlCandidate {
  name: string;
  ip: string;
  url: string;
}

export interface ServerInfo {
  ip: string;
  port: number;
  url: string;
  localUrl: string;
  localUrls?: LocalUrlCandidate[];
  onlineUrl?: string | null;
  tunnelStatus?: 'idle' | 'connecting' | 'verifying' | 'ready' | 'error';
  isOnline: boolean;
}

export interface PlayerInfo {
  id: string;
  name: string;
  teamId: 'teamA' | 'teamB' | 'audience';
  score?: number;
  streak?: number;
}

export interface ElectronAPI {
  isElectron?: boolean;
  downloadPdf: () => Promise<{ success: boolean; canceled?: boolean; filePath?: string; message?: string }>;
  openPdf: (customPath?: string) => Promise<{ success: boolean; filePath?: string; message?: string }>;
  showItemInFolder: (filePath: string) => Promise<{ success: boolean }>;
  selectAndReadPdf?: () => Promise<{ success?: boolean; canceled?: boolean; filePath?: string; fileName?: string; fileSize?: number; text?: string; pagesCount?: number; message?: string }>;
  parsePdfBuffer?: (buffer: ArrayBuffer) => Promise<{ success: boolean; text?: string; pagesCount?: number; message?: string }>;
  getServerInfo: () => Promise<ServerInfo>;
  startServer: () => Promise<ServerInfo>;
  restartTunnel?: () => Promise<ServerInfo>;
  updateGameState: (state: any) => Promise<{ success: boolean }>;
  onTeamAnswer: (callback: (data: { teamId: string; choice: number; playerName?: string; playerId?: string }) => void) => () => void;
  onAudienceVote: (callback: (data: Record<number, number>) => void) => () => void;
  onOnlineUrlReady: (callback: (url: string | null) => void) => () => void;
  onPlayersUpdated?: (callback: (players: PlayerInfo[]) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
