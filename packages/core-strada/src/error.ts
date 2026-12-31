export class SystemError extends Error {
  code: string;
  constructor(code: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
  }
}

export class TsConfigFileNotFoundError extends SystemError {
  constructor() {
    super('TS_CONFIG_NOT_FOUND', 'No tsconfig.json found.');
  }
}
