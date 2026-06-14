import { ApolloClient, InMemoryCache, split } from "@apollo/client";
import { getMainDefinition } from "@apollo/client/utilities";
import UploadHttpLink from "apollo-upload-client/UploadHttpLink.mjs";
import { GraphQLWsLink } from "@apollo/client/link/subscriptions";
import { createClient } from "graphql-ws";

// Custom fetch function that adds CSRF prevention headers for file uploads
const customFetch: typeof fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const options = init || {};
  
  // Check if this is a file upload request (multipart/form-data or FormData body)
  const headers = new Headers(options.headers);
  const contentType = headers.get("content-type") || "";
  const isFileUpload = contentType.includes("multipart/form-data") || 
                       (options.body instanceof FormData);
  
  // Add apollo-require-preflight header for file uploads to bypass CSRF check
  if (isFileUpload) {
    headers.set("apollo-require-preflight", "true");
  }
  
  return fetch(input, {
    ...options,
    headers,
    credentials: "include",
  });
};

// 1. HTTP link (queries + mutations, with upload support)
const httpLink = new UploadHttpLink({
  // uri: "http://localhost:4000/graphql",
  uri:`${process.env.NEXT_PUBLIC_API_URL}/graphql`,
  fetch: customFetch,
  credentials: "include",
});

// 2. WebSocket link (subscriptions) — must use ws:// or wss://, not http(s)
const getWsUrl = (): string => {
  const api = process.env.NEXT_PUBLIC_API_URL ?? "";
  if (api.startsWith("https://")) return api.replace("https://", "wss://");
  if (api.startsWith("http://")) return api.replace("http://", "ws://");
  return api ? `wss://${api}/graphql` : "";
};
const wsLink =
  typeof window !== "undefined" && getWsUrl()
    ? new GraphQLWsLink(
        createClient({
          url: getWsUrl().endsWith("/graphql") ? getWsUrl() : `${getWsUrl()}/graphql`,
        })
      )
    : null;

// 3. Split links: queries/mutations → httpLink, subscriptions → wsLink
const splitLink =
  typeof window !== "undefined" && wsLink != null
    ? split(
        ({ query }) => {
          const def = getMainDefinition(query);
          return (
            def.kind === "OperationDefinition" &&
            def.operation === "subscription"
          );
        },
        wsLink,
        httpLink
      )
    : httpLink;

// 4. Apollo client
const client = new ApolloClient({
  ssrMode: typeof window === "undefined", // ✅ only enable SSR on server
  link: splitLink,
  cache: new InMemoryCache(),
});

export default client;
