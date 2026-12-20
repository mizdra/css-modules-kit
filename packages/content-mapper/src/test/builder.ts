export function buildTSConfigJSON(options?: unknown): string {
  return JSON.stringify({
    contentMappers: [
      {
        package: '@css-modules-kit/content-mapper',
        extensions: ['.css'],
        ...(options === undefined ? {} : { options }),
      },
    ],
  });
}
