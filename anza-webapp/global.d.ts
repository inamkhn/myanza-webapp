declare module "apollo-upload-client/UploadHttpLink.mjs" {
  import { ApolloLink } from "@apollo/client";

  export interface UploadLinkOptions {
    uri?: string;
    fetch?: typeof fetch;
    headers?: Record<string, string>;
    credentials?: string;
  }

  export default class UploadHttpLink extends ApolloLink {
    constructor(options?: UploadLinkOptions);
  }
}

declare module "apollo-upload-client" {
  import { ApolloLink } from "@apollo/client";
  export interface UploadLinkOptions {
    uri?: string;
    fetch?: typeof fetch;
    headers?: Record<string, string>;
    credentials?: string;
  }
  export function createUploadLink(options?: UploadLinkOptions): ApolloLink;
}
