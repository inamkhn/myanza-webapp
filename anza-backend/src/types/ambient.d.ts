declare module 'graphql-ws/use/ws' {
  export const useServer: any;
}

declare module 'ws' {
  export class WebSocketServer {
    constructor(options: any);
    on(event: string, listener: (...args: any[]) => void): void;
    close(cb?: (err?: any) => void): void;
  }
  const _default: any;
  export default _default;
} 