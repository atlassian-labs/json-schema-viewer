# json-schema-viewer

[![Atlassian license](https://img.shields.io/badge/license-Apache%202.0-blue.svg?style=flat-square)](LICENSE) [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](CONTRIBUTING.md)

Welcome to JSON Schema Viewer!

Try it out today at: https://json-schema.app

JSON Schema is awesome. It lets you define and validate the schema for your JSON object and is used to define many many JSON structures. 
For example schemas, please see: https://www.schemastore.org/json/ 

However, as great as the format is, without familiarity, it is often very difficult to read JSON Schema and understand exactly what JSON 
is allowed by the schema. Well, fear not! JSON Schema Viewer to the rescue: just paste a link to your JSON Schema and it will be 
rendered beautifully, comprehensively and with examples describing the JSON you should expect at evely level of the hierarchy.

## Usage

To run this project locally:

1. Run `bun install` to install the dependencies.
1. (Optional, automatically runs on install) Run `bun run gen-schema` to generate source from schema.
1. Run `bun run start` to start Webpack Dev server

Now open: http://localhost:8080 to see the site and develop it live.

### Viewer URL routing

The viewer uses fragment routing by default. Its view path is stored after `#`, so CloudFront receives the shared site path for different selections within a schema. For ordinary schema URLs, the outer `?url=...` remains before the fragment, for example `/?url=<schema-source>#/view/<tree-path>`.

Routing mode is selected when the bundle is built:

``` shell
# Default fragment routing
bun run start

# Use pathname routing for compatibility checks
VIEW_PATH_ROUTING_MODE=path bun run start
```

The same setting applies to `bun run build-prod` and deployment builds. If unset, it defaults to `fragment`. Either build accepts links from both modes and rewrites the address to its selected mode without reloading the page.

## Deployment

To publish new SPA website resources to this AWS stack (this is the most common operation you will perform):

``` shell
nix-shell -p awscli2
bun run build-and-upload
```

To deploy this project in a way that updates the AWS Configuration via Cloud Formation:

``` shell
nix-shell -p awscli2
bun run build-and-deploy
```

## Documentation

This project is a React SPA that is designed to be deployed to AWS CloudFront. It implements a Schema Explorer for JSON Schema and does not build an abstraction
layer between JSON Schema and the UI layer. We currently support JSON Schema Draft 07 in the code.

## Tests

There are currently no tests for this project. Instead, we use and browse the react storybooks to ensure that the schema is being rendered correctly.

## Contributions

Contributions to json-schema-viewer are welcome! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for details. 

## License

Copyright (c) 2021 Atlassian and others.
Apache 2.0 licensed, see [LICENSE](LICENSE) file.

<br/> 

[![With ❤️ from Atlassian](https://raw.githubusercontent.com/atlassian-internal/oss-assets/master/banner-cheers.png)](https://www.atlassian.com)
