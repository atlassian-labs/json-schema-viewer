import React, { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { JsonSchema } from './schema';
import Spinner from '@atlaskit/spinner';
import EmptyState from '@atlaskit/empty-state';
import { addRecentlyViewedLink, shouldPersistSchemaUrl } from './recently-viewed';
import { RouteLocation } from './router-types';
import { readLimitedJson, validateSchemaInput } from './schema-input';

export type LoadSchemaProps = {
   location: RouteLocation;
   children: (schema: JsonSchema) => ReactNode;
};

export type LoadSchemaError = {
   message: string;
};

export type LoadSchemaState = {
   result?: ResultState;
};

export type ResultState = {
   currentUrl: string;
  schema?: JsonSchema;
  error?: LoadSchemaError;
}

class LoadSchemaWR extends React.PureComponent<LoadSchemaProps, LoadSchemaState> {
   private request?: AbortController;
   private timeout?: ReturnType<typeof setTimeout>;
   state: LoadSchemaState = {

   };

   componentDidUpdate(prevProps: LoadSchemaProps) {
      const url = this.getUrlFromProps();
      const previousUrl = this.getUrlFromProps(prevProps.location);
      if (url !== previousUrl) {
         if (url === null) {
            this.cancelRequest();
            this.setState({ result: undefined });
         } else {
            this.loadUrl(url);
         }
      }
   }

   componentDidMount() {
      const url = this.getUrlFromProps();
      if (url !== null) {
         this.loadUrl(url);
      }
   }

   componentWillUnmount() {
      this.cancelRequest();
   }

   private cancelRequest(): void {
      this.request?.abort();
      if (this.timeout !== undefined) clearTimeout(this.timeout);
   }

   private getUrlFromProps(location = this.props.location): string | null {
      const urlToFetch = new URLSearchParams(location.search);
      const outerUrl = new URLSearchParams(window.location.search);
      const queryUrl = urlToFetch.get('url') || outerUrl.get('url');
      if (queryUrl) return queryUrl;
      const schemaUrl = urlToFetch.get('schema-url') || outerUrl.get('schema-url');
      if (schemaUrl) return schemaUrl;
      const hash = location.hash || '';
      return new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash).get('schema-url');
   }

   private loadUrl(url: string): void {
      this.cancelRequest();
      const requestUrl = (() => {
         try { return new URL(url); } catch { return undefined; }
      })();
      const isLoopback = requestUrl && ['localhost', '127.0.0.1', '[::1]'].includes(requestUrl.hostname);
      const isSameOriginHttp = requestUrl?.protocol === 'http:' && requestUrl.origin === window.location.origin;
      const localNetworkAllowed = this.props.location.state !== null &&
         typeof this.props.location.state === 'object' &&
         (this.props.location.state as { allowLocalNetwork?: unknown }).allowLocalNetwork === true;
      if (!requestUrl || !['https:', 'http:'].includes(requestUrl.protocol) || requestUrl.username || requestUrl.password ||
         (requestUrl.protocol === 'http:' && (!isLoopback || (!localNetworkAllowed && !isSameOriginHttp)))) {
         this.setState({ result: { currentUrl: url, error: { message: 'Use an HTTPS URL. To load localhost over HTTP, enable the localhost option on the start page.' } } });
         return;
      }
      const controller = new AbortController();
      this.request = controller;
      this.timeout = setTimeout(() => controller.abort(), 15_000);
      this.setState({ result: undefined });
      fetch(requestUrl.href, { signal: controller.signal, credentials: 'omit', redirect: 'follow' })
         .then(async response => {
            const finalUrl = new URL(response.url || requestUrl.href);
            if (!['https:', 'http:'].includes(finalUrl.protocol) || finalUrl.username || finalUrl.password ||
               (finalUrl.protocol === 'http:' && (!['localhost', '127.0.0.1', '[::1]'].includes(finalUrl.hostname) ||
                  (!localNetworkAllowed && finalUrl.origin !== window.location.origin)))) {
               throw new Error('The schema URL redirected to a disallowed address.');
            }
            const input = validateSchemaInput(await readLimitedJson(response));
            if (!input.ok) throw new Error(input.message);
            if (this.request === controller) {
               const title = typeof input.schema === 'boolean' ? requestUrl.href :
                  typeof input.schema.title === 'string' ? input.schema.title.slice(0, 200) : requestUrl.href;
               if (shouldPersistSchemaUrl(requestUrl.href)) addRecentlyViewedLink({ title, url: requestUrl.href });
               this.setState({ result: { schema: input.schema, currentUrl: requestUrl.href } });
            }
         })
         .catch(error => {
            if (this.request === controller && !controller.signal.aborted) {
               this.setState({ result: { currentUrl: url, error: { message: error instanceof Error ? error.message : 'Schema request failed.' } } });
            } else if (this.request === controller && controller.signal.aborted) {
               this.setState({ result: { currentUrl: url, error: { message: 'The schema request timed out.' } } });
            }
         })
         .finally(() => {
            if (this.request === controller) {
               if (this.timeout !== undefined) clearTimeout(this.timeout);
               this.request = undefined;
            }
         });
   }

   render() {
      const { result } = this.state;
      if (result === undefined) {
         return (
            <EmptyState
               header="Loading schema..."
               description="Attempting to pull the JSON Schema down from the public internet."
               primaryAction={(
                  <Spinner size="xlarge" />
               )}
            />
         );
      }

      if (result.error) {
         return (
            <EmptyState
               header="Schema load failed"
               description="Attempted to pull the JSON Schema down from the public internet."
               primaryAction={(
               <p>Error: {result.error.message}</p>
               )}
            />
         );
      }

      const { children } = this.props;
      if (typeof children !== 'function') {
         throw new Error('The children of the LoadSchema must be a function to accept the schema.')
      }
      if (result.schema === undefined) return null;
      return <>{children(result.schema)}</>;
   }
}

export const LoadSchema: React.FC<Omit<LoadSchemaProps, 'location'>> = props => {
   const location = useLocation();
   return <LoadSchemaWR {...props} location={location} />;
};
