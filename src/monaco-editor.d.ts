declare module 'monaco-editor/editor' {
  export * from 'monaco-editor/esm/vs/editor/editor.api';
}

declare module 'monaco-editor/editor/editor.api' {
  export * from 'monaco-editor/esm/vs/editor/editor.api';
}

declare module 'monaco-editor/language/json/monaco.contribution' {
  type JsonDiagnosticsOptions = {
    validate: boolean;
    allowComments: boolean;
    schemas: Array<{ uri: string; fileMatch: string[]; schema: unknown }>;
  };
  export const jsonDefaults: {
    setDiagnosticsOptions(options: JsonDiagnosticsOptions): void;
  };
}
