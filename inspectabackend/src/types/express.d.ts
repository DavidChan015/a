declare global {
  namespace Express {
    interface Request {
      userId?: number;
      uploadsPersisted?: boolean;
    }
  }
}

export {};
