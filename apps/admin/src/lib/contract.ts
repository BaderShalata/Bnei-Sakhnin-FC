import type { paths } from '@sakhnin/api-contracts';

/**
 * The JSON a path answers with on success, straight from the generated contract.
 *
 * Pages that consume an endpoint should take their response type from here rather than
 * declaring their own view of it — a hand-declared interface is a guess the compiler
 * cannot check, and a field renamed in the API used to be caught by nobody until someone
 * opened the page. With this, the rename changes `openapi.json`, the regenerated types
 * change, and the page stops compiling.
 *
 * Only works for endpoints whose responses the contract actually models — see
 * `packages/api-contracts/README.md` for which those are. An endpoint without a response
 * model resolves to `never`, which fails loudly rather than quietly widening to `any`.
 */
export type ApiOk<
  P extends keyof paths,
  M extends keyof paths[P] & ('get' | 'post' | 'put' | 'patch' | 'delete') = 'get' &
    keyof paths[P],
> = paths[P][M] extends {
  responses: { 200: { content: { 'application/json': infer T } } };
}
  ? T
  : paths[P][M] extends {
        responses: { 201: { content: { 'application/json': infer T } } };
      }
    ? T
    : never;
