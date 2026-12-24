declare global {
  namespace Express {
    interface Request {
      /** Correlation id set per request (also echoed as x-request-id) */
      id: string;
    }
  }
}

export {};
