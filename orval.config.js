const { defineConfig } = require('orval');

// `api:check` points this at a temporary folder next to the committed one.
const output = process.env.ORVAL_OUTPUT ?? 'src/api/generated';

module.exports = defineConfig({
  menty: {
    input: '../menty-api/openapi.json',
    output: {
      target: `${output}/endpoints.ts`,
      schemas: `${output}/model`,
      client: 'react-query',
      httpClient: 'fetch',
      clean: true,
      formatter: 'prettier',
      override: {
        // A type alone: the default const beside it trips `no-redeclare`.
        enumGenerationType: 'union',
        mutator: { path: 'src/api/http.ts', name: 'http' },
        // The mutator returns the body and throws `ApiError`, so a hook's `data`
        // is the DTO and its `error` is the error body.
        fetch: { includeHttpResponseReturnType: false },
      },
    },
  },
});
