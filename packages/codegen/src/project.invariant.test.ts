import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import type { CSSModule } from '@css-modules-kit/core';
import { expect, test, vi } from 'vite-plus/test';
import { createLogger, type Logger } from './logger/logger.js';
import { createProject, type Project } from './project.js';
import { createIFF } from './test/fixture.js';

const files: Record<string, string> = {
  'src/a.module.css': '.a_2 { composes: missing; }',
  'src/removed.module.css': '.f_1 {}',
};

/** The CSS modules that depend on `a.module.css` and `removed.module.css`. There is a CSS module for each kind of dependency. */
const dependentFiles: Record<
  | `${CSSModule['tokenImporters'][number]['type']} token importer`
  | `${CSSModule['tokenReferences'][number]['type']} token reference`,
  { path: string; text: string }
> = {
  'external token reference': {
    path: 'src/e.module.css',
    text: '.e_1 { composes: a_1 a_2 from "./a.module.css"; composes: f_1 from "./removed.module.css"; }',
  },
  'local token reference': {
    path: 'src/d.module.css',
    text: '@import "./b.module.css"; .d_1 { composes: a_1 a_2 f_1; }',
  },
  'named token importer': {
    path: 'src/c.module.css',
    text: '@value a_1, a_2 from "./a.module.css"; @value f_1 from "./removed.module.css"; @value c_1: red;',
  },
  'all token importer': {
    path: 'src/b.module.css',
    text: '@import "./a.module.css"; @import "./removed.module.css"; .b_1 {}',
  },
};

const changes: { path: string; text?: string }[] = [
  ...Object.values(dependentFiles),
  {
    path: 'src/a.module.css',
    text: '@import "./b.module.css";\n@value c_1 from "@/c.module.css";\n.a_1 { composes: b_1 missing; }',
  },
  { path: 'src/removed.module.css' },
  { path: 'src/e.module.css' },
  { path: 'src/e.module.css', text: dependentFiles['external token reference'].text.replace('e_1', 'e_2') },
];

test('returns the same results as a new project after each change', async () => {
  const iff = await createIFF({
    'tsconfig.json': JSON.stringify({
      compilerOptions: { paths: { '@/*': ['./src/*'] } },
      cmkOptions: { enabled: true },
    }),
    ...files,
  });

  /** Does the same as the watch mode after a change. */
  async function run(project: Project, logger: Logger): Promise<{ dtsFiles: string[]; outputs: string[] }> {
    await project.emitDtsFiles();
    const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    for (const diagnostic of project.getDiagnostics()) logger.logDiagnostics([diagnostic]);
    const outputs = write.mock.calls.map(([output]) => String(output)).toSorted();
    write.mockRestore();
    const paths = (await readdir(iff.join('generated/src'))).toSorted();
    const dtsFiles = await Promise.all(paths.map(async (path) => readFile(iff.join('generated/src', path), 'utf-8')));
    return { dtsFiles, outputs };
  }

  const project = createProject({ project: iff.rootDir });
  const logger = createLogger(iff.rootDir, true);
  let results = await run(project, logger);
  for (const { path, text } of changes) {
    const fileName = iff.join(path);
    if (text === undefined) {
      await rm(fileName);
      project.removeFile(fileName);
    } else {
      await writeFile(fileName, text);
      if (path in files) project.updateFile(fileName);
      else project.addFile(fileName);
    }
    results = await run(project, logger);
    const newProject = createProject({ project: iff.rootDir });
    expect(results, path).toStrictEqual(await run(newProject, createLogger(iff.rootDir, true)));
  }
  // `a_2`, `f_1`, `missing` and `./removed.module.css` do not exist.
  expect(results.outputs).toHaveLength(8);
});

test('changes the generated file if one of the boolean options changes', async () => {
  async function run(cmkOptions: Record<string, boolean>) {
    const iff = await createIFF({
      'tsconfig.json': JSON.stringify({ cmkOptions }),
      'a.module.css': '@keyframes a {} .b { --c: red; container-name: d; }',
    });
    const project = createProject({ project: iff.rootDir });
    await project.emitDtsFiles();
    const [path] = await readdir(iff.join('generated'));
    return { config: project.config, dtsFile: { path, text: await readFile(iff.join('generated', path!), 'utf-8') } };
  }
  const { config, dtsFile } = await run({});
  for (const [name, value] of Object.entries(config)) {
    // `createProject` ignores `enabled`, and only ts-plugin uses `prioritizeNamedImports`.
    if (typeof value !== 'boolean' || name === 'enabled' || name === 'prioritizeNamedImports') continue;
    expect((await run({ [name]: !value })).dtsFile, name).not.toStrictEqual(dtsFile);
  }
});
