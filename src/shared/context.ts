import { AsyncLocalStorage } from "node:async_hooks";

type RequestContext = Readonly<{
  requestId: string;
}>;

const requestContext = new AsyncLocalStorage<RequestContext>();

export type { RequestContext };

export { requestContext };
